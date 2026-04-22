import type {
  AnalysisResponse,
  CatalogEntry,
  ChapterResponse,
  ChapterStatusResponse,
  ExportStatus,
  Segment,
  SessionDetail,
  SessionRow,
  TestamentAnalysis,
  WarmStatus,
} from "./types";

const headers = { "Content-Type": "application/json" };

async function handle<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`${r.status} ${r.statusText}: ${body}`);
  }
  return r.json() as Promise<T>;
}

export const api = {
  async getCatalog(): Promise<CatalogEntry[]> {
    return handle(await fetch("/api/catalog"));
  },

  async getChapter(book: string, chapter: number): Promise<ChapterResponse> {
    return handle(await fetch(`/api/chapter/${book}/${chapter}`));
  },

  async getChapterStatus(book: string, chapter: number): Promise<ChapterStatusResponse> {
    return handle(await fetch(`/api/chapter/${book}/${chapter}/status`));
  },

  async createSession(book: string, chapter: number, user_email?: string): Promise<SessionRow> {
    return handle(await fetch("/api/session", {
      method: "POST", headers,
      body: JSON.stringify({ book, chapter, user_email: user_email ?? null }),
    }));
  },

  async getSession(id: string): Promise<SessionDetail> {
    return handle(await fetch(`/api/session/${id}`));
  },

  async saveSegments(id: string, segments: Segment[]): Promise<{ ok: true; count: number; updated_at: string }> {
    return handle(await fetch(`/api/session/${id}/segments`, {
      method: "PUT", headers, body: JSON.stringify({ segments }),
    }));
  },

  async triggerExport(id: string): Promise<{ export_id: number; status: string }> {
    return handle(await fetch(`/api/session/${id}/export`, { method: "POST" }));
  },

  async exportStatus(id: string): Promise<ExportStatus> {
    return handle(await fetch(`/api/session/${id}/export/status`));
  },

  async getAnalysis(): Promise<AnalysisResponse> {
    return handle(await fetch("/api/analysis"));
  },

  async getAnalysisByTestament(testament: "OT" | "NT"): Promise<TestamentAnalysis> {
    return handle(await fetch(`/api/analysis/${testament}`));
  },

  async warmAll(): Promise<{ running: boolean; message: string }> {
    return handle(await fetch("/api/analysis/warm-all", { method: "POST" }));
  },

  async warmAllStatus(): Promise<WarmStatus> {
    return handle(await fetch("/api/analysis/warm-all/status"));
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
