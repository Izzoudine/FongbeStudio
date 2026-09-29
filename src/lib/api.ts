import { createClient } from "./supabase/client";
import type {
  FinishedChapter,
  MyFinished,
  Progress,
  AdminActivity,
  AnalysisResponse,
  ChapterVersions,
  BookExportStatus,
  AlignedChapter,
  Alignment,
  BookStatus,
  CatalogEntry,
  Competition,
  ChapterResponse,
  ChapterStatusResponse,
  ExportStatus,
  Segment,
  SessionDetail,
  SessionRow,
  SessionSummary,
  TestamentAnalysis,
  TranslationDiffReport,
  VocabularyReport,
  WarmStatus,
} from "./types";

type SupabaseClient = ReturnType<typeof createClient>;

function browserClient(): SupabaseClient | null {
  // Browser-only: server components don't call api.ts. createClient can throw
  // if the public env vars are missing (e.g. in tests) — treat that as "no
  // auth" rather than crashing the request.
  if (typeof window === "undefined") return null;
  try {
    return createClient();
  } catch {
    return null;
  }
}

async function tokenHeader(supabase: SupabaseClient | null): Promise<Record<string, string>> {
  if (!supabase) return {};
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const supabase = browserClient();
  const send = async () => {
    const auth = await tokenHeader(supabase);
    return fetch(input, {
      ...init,
      headers: { ...(init.headers as Record<string, string> | undefined), ...auth },
    });
  };

  let res = await send();
  if (res.status === 401 && supabase) {
    // The access token has almost certainly just expired (Supabase tokens
    // last ~1h). getSession() doesn't always refresh a backgrounded tab, so
    // autosave would loop on 401 forever. Force a refresh and retry once. If
    // the refresh token is also dead, refreshSession errors and we surface
    // the 401 — the caller can send the user back to login.
    const { data, error } = await supabase.auth.refreshSession();
    if (!error && data.session) {
      res = await send();
    }
  }
  return res;
}

/** Error thrown by `handle` on a non-2xx response; carries the HTTP status so
 *  callers can react to auth failures (401) specifically. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function handle<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const body = await r.text();
    throw new ApiError(r.status, `${r.status} ${r.statusText}: ${body}`);
  }
  return r.json() as Promise<T>;
}

const jsonHeaders = { "Content-Type": "application/json" };

export const api = {
  async getCatalog(): Promise<CatalogEntry[]> {
    return handle(await authedFetch("/api/catalog"));
  },

  async getFinishedChapters(): Promise<FinishedChapter[]> {
    return handle(await authedFetch("/api/finished-chapters"));
  },

  async getChapter(book: string, chapter: number): Promise<ChapterResponse> {
    return handle(await authedFetch(`/api/chapter/${book}/${chapter}`));
  },

  async getChapterStatus(book: string, chapter: number): Promise<ChapterStatusResponse> {
    return handle(await authedFetch(`/api/chapter/${book}/${chapter}/status`));
  },

  async createSession(book: string, chapter: number, user_email?: string): Promise<SessionRow> {
    // Idempotent server-side: returns the user's existing active session
    // for (book, chapter) if any, else creates a new one. Lets users
    // resume their work from a different device.
    return handle(await authedFetch("/api/session", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ book, chapter, user_email: user_email ?? null }),
    }));
  },

  async listSessions(): Promise<SessionSummary[]> {
    return handle(await authedFetch("/api/session"));
  },

  async getSession(id: string): Promise<SessionDetail> {
    return handle(await authedFetch(`/api/session/${id}`));
  },

  async saveSegments(id: string, segments: Segment[]): Promise<{ ok: true; count: number; updated_at: string }> {
    return handle(await authedFetch(`/api/session/${id}/segments`, {
      method: "PUT", headers: jsonHeaders, body: JSON.stringify({ segments }),
    }));
  },

  async getMyFinished(since?: string, email?: string): Promise<MyFinished> {
    const q = new URLSearchParams();
    if (since) q.set("since", since);
    if (email) q.set("email", email);
    const qs = q.toString();
    return handle(await authedFetch(`/api/me/finished${qs ? `?${qs}` : ""}`));
  },

  async setFinished(id: string, finished: boolean): Promise<{ ok: true; finished_at: string | null }> {
    return handle(await authedFetch(`/api/session/${id}/finished`, {
      method: "PUT", headers: jsonHeaders, body: JSON.stringify({ finished }),
    }));
  },

  async triggerExport(id: string): Promise<{ export_id: number; status: string }> {
    return handle(await authedFetch(`/api/session/${id}/export`, { method: "POST" }));
  },

  async exportStatus(id: string): Promise<ExportStatus> {
    return handle(await authedFetch(`/api/session/${id}/export/status`));
  },

  async getAnalysis(): Promise<AnalysisResponse> {
    return handle(await authedFetch("/api/analysis"));
  },

  async getAnalysisByTestament(testament: "OT" | "NT"): Promise<TestamentAnalysis> {
    return handle(await authedFetch(`/api/analysis/${testament}`));
  },

  async getVocabulary(testament: "OT" | "NT"): Promise<VocabularyReport> {
    return handle(await authedFetch(`/api/analysis/vocabulary/${testament}`));
  },

  async getTranslationDiff(testament: "OT" | "NT"): Promise<TranslationDiffReport> {
    return handle(await authedFetch(`/api/analysis/translation-diff/${testament}`));
  },

  async warmJw(): Promise<{ running: boolean; message: string }> {
    return handle(await authedFetch("/api/analysis/warm-jw", { method: "POST" }));
  },

  async warmJwStatus(): Promise<WarmStatus> {
    return handle(await authedFetch("/api/analysis/warm-jw/status"));
  },

  async warmAll(): Promise<{ running: boolean; message: string }> {
    return handle(await authedFetch("/api/analysis/warm-all", { method: "POST" }));
  },

  async warmAllStatus(): Promise<WarmStatus> {
    return handle(await authedFetch("/api/analysis/warm-all/status"));
  },

  /**
   * Fetch the bundle ZIP as a Blob with the auth header attached. Returns a
   * blob URL the UI can assign to an <a download>. Don't forget to call
   * URL.revokeObjectURL(url) once the download has started.
   */
  async downloadBundle(id: string): Promise<{ url: string; filename: string }> {
    const r = await authedFetch(`/api/session/${id}/export/bundle.zip`);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const blob = await r.blob();
    return { url: URL.createObjectURL(blob), filename: `${id}_dataset.zip` };
  },

  exportUrls(id: string) {
    return {
      bundle: `/api/session/${id}/export/bundle.zip`,
      audio: `/api/session/${id}/export/audio.zip`,
      text: `/api/session/${id}/export/text.zip`,
      manifest: `/api/session/${id}/export/manifest.json`,
    };
  },

  // ── Admin ─────────────────────────────────────────────────────────────────
  async getAdminActivity(): Promise<AdminActivity> {
    return handle(await authedFetch("/api/admin/activity"));
  },

  async getCompetition(): Promise<Competition> {
    return handle(await authedFetch("/api/admin/competition"));
  },

  async getProgress(since?: string): Promise<Progress> {
    const q = since ? `?since=${encodeURIComponent(since)}` : "";
    return handle(await authedFetch(`/api/admin/progress${q}`));
  },

  // ── Forced-alignment prototype (experimental, admin) ──────────────────────
  async getAlignedChapters(): Promise<AlignedChapter[]> {
    return handle(await authedFetch("/api/align/chapters"));
  },

  async getAlignment(book: string, chapter: number): Promise<Alignment> {
    return handle(await authedFetch(`/api/align/${book}/${chapter}`));
  },

  async getVersions(): Promise<ChapterVersions[]> {
    return handle(await authedFetch("/api/admin/versions"));
  },

  async deleteSession(id: string): Promise<{ ok: true; deleted: string }> {
    return handle(await authedFetch(`/api/admin/session/${id}`, { method: "DELETE" }));
  },

  // ── Whole-book export (admin) ─────────────────────────────────────────────
  async getBookStatus(book: string): Promise<BookStatus> {
    return handle(await authedFetch(`/api/book/${book}/status`));
  },

  async triggerBookExport(book: string, clean = true): Promise<{ id: number; status: string }> {
    return handle(await authedFetch(
      `/api/book/${book}/export?clean=${clean ? "true" : "false"}`,
      { method: "POST" }
    ));
  },

  async bookExportStatus(book: string): Promise<BookExportStatus> {
    return handle(await authedFetch(`/api/book/${book}/export/status`));
  },

  /** Fetch the book bundle as a blob URL (auth header attached). Revoke after use. */
  async downloadBookBundle(book: string): Promise<{ url: string; filename: string }> {
    const r = await authedFetch(`/api/book/${book}/export/bundle.zip`);
    if (!r.ok) throw new ApiError(r.status, `${r.status} ${r.statusText}`);
    const blob = await r.blob();
    return { url: URL.createObjectURL(blob), filename: `${book}_dataset.zip` };
  },
};
