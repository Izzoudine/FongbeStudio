import { createClient } from "./supabase/client";
import type {
  AnalysisResponse,
  CatalogEntry,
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

async function authHeaders(): Promise<Record<string, string>> {
  // Browser-only: grab the current Supabase session and forward its JWT to
  // the FastAPI backend. Server components don't call api.ts.
  if (typeof window === "undefined") return {};
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const auth = await authHeaders();
  return fetch(input, {
    ...init,
    headers: { ...(init.headers as Record<string, string> | undefined), ...auth },
  });
}

async function handle<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`${r.status} ${r.statusText}: ${body}`);
  }
  return r.json() as Promise<T>;
}

const jsonHeaders = { "Content-Type": "application/json" };

export const api = {
  async getCatalog(): Promise<CatalogEntry[]> {
    return handle(await authedFetch("/api/catalog"));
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
};
