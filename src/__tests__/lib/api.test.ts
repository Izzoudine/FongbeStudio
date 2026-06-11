import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { api, ApiError } from "@/lib/api";

// Controllable fake Supabase auth so we can drive token refresh on 401.
const { authMock } = vi.hoisted(() => ({
  authMock: {
    getSession: vi.fn(),
    refreshSession: vi.fn(),
  },
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: authMock }),
}));

const fetchMock = vi.fn();

function unauthorized() {
  return Promise.resolve(new Response("nope", { status: 401, statusText: "Unauthorized" }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  // Default: a logged-in user with a token; no 401, so refresh never fires.
  authMock.getSession.mockReset().mockResolvedValue({ data: { session: { access_token: "tok" } } });
  authMock.refreshSession.mockReset().mockResolvedValue({ data: { session: null }, error: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function ok(body: unknown, init: Partial<ResponseInit> = {}) {
  return Promise.resolve(new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  }));
}

describe("api client", () => {
  it("getCatalog hits /api/catalog and returns the parsed body", async () => {
    fetchMock.mockReturnValue(ok([{ code: "GEN", name: "Bǐbɛ́mɛ", chapters: 50 }]));
    const out = await api.getCatalog();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/catalog");
    expect(out[0].code).toBe("GEN");
  });

  it("createSession POSTs JSON and normalizes missing email to null", async () => {
    fetchMock.mockReturnValue(ok({
      id: "abc", book: "GEN", chapter: 18, status: "active",
      created_at: "x", updated_at: "x", user_email: null,
    }));
    await api.createSession("GEN", 18);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/session");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      book: "GEN", chapter: 18, user_email: null,
    });
  });

  it("saveSegments PUTs the segments array", async () => {
    fetchMock.mockReturnValue(ok({ ok: true, count: 1, updated_at: "x" }));
    await api.saveSegments("sess-1", [{ idx: 1, start_ms: 0, end_ms: 1000, text: "hi" }]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/session/sess-1/segments");
    expect(init.method).toBe("PUT");
    const body = JSON.parse(init.body);
    expect(body.segments).toHaveLength(1);
    expect(body.segments[0].text).toBe("hi");
  });

  it("throws on non-2xx with body in the message", async () => {
    fetchMock.mockReturnValue(Promise.resolve(
      new Response("boom", { status: 500, statusText: "Internal Server Error" })
    ));
    await expect(api.getCatalog()).rejects.toThrow(/500.*boom/);
  });

  it("exportUrls returns the bundle + three legacy download paths", () => {
    expect(api.exportUrls("sess-1")).toEqual({
      bundle: "/api/session/sess-1/export/bundle.zip",
      audio: "/api/session/sess-1/export/audio.zip",
      text: "/api/session/sess-1/export/text.zip",
      manifest: "/api/session/sess-1/export/manifest.json",
    });
  });

  it("getChapter URL-encodes the book and chapter", async () => {
    fetchMock.mockReturnValue(ok({ status: "warming", book: "GEN", chapter: 18 }));
    await api.getChapter("GEN", 18);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/chapter/GEN/18");
  });

  it("getChapterStatus calls /status", async () => {
    fetchMock.mockReturnValue(ok({ status: "ready", error: null, title: "x" }));
    await api.getChapterStatus("GEN", 18);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/chapter/GEN/18/status");
  });

  it("getSession fetches the detail endpoint", async () => {
    fetchMock.mockReturnValue(ok({ session: { id: "s" }, segments: [] }));
    await api.getSession("s");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session/s");
  });

  it("triggerExport POSTs with no body", async () => {
    fetchMock.mockReturnValue(ok({ export_id: 1, status: "pending" }));
    await api.triggerExport("sess-1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/session/sess-1/export");
    expect(init.method).toBe("POST");
  });

  it("exportStatus GETs the status endpoint", async () => {
    fetchMock.mockReturnValue(ok({ id: 1, session_id: "s", status: "ready" }));
    await api.exportStatus("sess-1");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session/sess-1/export/status");
  });

  it("listSessions GETs /api/session and parses the array", async () => {
    fetchMock.mockReturnValue(
      ok([
        {
          id: "sess-a",
          book: "GEN",
          chapter: 1,
          status: "active",
          created_at: "2026-05-01T10:00:00Z",
          updated_at: "2026-05-01T10:30:00Z",
          segment_count: 5,
        },
      ])
    );
    const out = await api.listSessions();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/session");
    expect(out).toHaveLength(1);
    expect(out[0].segment_count).toBe(5);
  });

  it("getAdminActivity GETs /api/admin/activity", async () => {
    fetchMock.mockReturnValue(ok({ transcribers: [], days: [] }));
    const out = await api.getAdminActivity();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/activity");
    expect(out.days).toEqual([]);
  });

  it("getCompetition GETs /api/admin/competition", async () => {
    fetchMock.mockReturnValue(ok({ kickoff: null, baseline: [], current: [], days: [] }));
    const out = await api.getCompetition();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/competition");
    expect(out.baseline).toEqual([]);
  });

  it("getAlignedChapters GETs /api/align/chapters", async () => {
    fetchMock.mockReturnValue(ok([{ book: "EXO", chapter: 11, n_segments: 16, mean_score: 0.87, duration_ms: 210000 }]));
    const out = await api.getAlignedChapters();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/align/chapters");
    expect(out[0].book).toBe("EXO");
  });

  it("getAlignment GETs /api/align/{book}/{chapter}", async () => {
    fetchMock.mockReturnValue(ok({ book: "EXO", chapter: 11, duration_ms: 210000, mean_score: 0.87, segments: [] }));
    await api.getAlignment("EXO", 11);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/align/EXO/11");
  });

  it("getVersions GETs /api/admin/versions", async () => {
    fetchMock.mockReturnValue(ok([]));
    await api.getVersions();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/versions");
  });

  it("deleteSession DELETEs /api/admin/session/{id}", async () => {
    fetchMock.mockReturnValue(ok({ ok: true, deleted: "s1" }));
    await api.deleteSession("s1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/session/s1");
    expect(init.method).toBe("DELETE");
  });

  it("getBookStatus GETs /api/book/{book}/status", async () => {
    fetchMock.mockReturnValue(ok({
      book: "GEN", total_chapters: 50, complete_chapters: 50,
      downloadable: true, chapters: [], last_export: null,
    }));
    const out = await api.getBookStatus("GEN");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/book/GEN/status");
    expect(out.downloadable).toBe(true);
  });

  it("triggerBookExport POSTs with the clean flag (default true)", async () => {
    fetchMock.mockReturnValue(ok({ id: 7, status: "pending" }));
    await api.triggerBookExport("GEN");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/book/GEN/export?clean=true");
    expect(init.method).toBe("POST");
  });

  it("triggerBookExport passes clean=false when asked", async () => {
    fetchMock.mockReturnValue(ok({ id: 7, status: "pending" }));
    await api.triggerBookExport("GEN", false);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/book/GEN/export?clean=false");
  });

  it("bookExportStatus GETs the book export status endpoint", async () => {
    fetchMock.mockReturnValue(ok({ id: 7, status: "ready", chapters: 50, error: null, updated_at: "x" }));
    const out = await api.bookExportStatus("GEN");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/book/GEN/export/status");
    expect(out.chapters).toBe(50);
  });

  it("forwards the Supabase access token as a Bearer header", async () => {
    fetchMock.mockReturnValue(ok({ ok: true, count: 0, updated_at: "x" }));
    await api.saveSegments("s", []);
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer tok");
  });

  it("refreshes the token and retries once on a 401 (expired access token)", async () => {
    // refreshSession succeeds and rotates the stored token to "fresh".
    authMock.refreshSession.mockImplementation(async () => {
      authMock.getSession.mockResolvedValue({ data: { session: { access_token: "fresh" } } });
      return { data: { session: { access_token: "fresh" } }, error: null };
    });
    fetchMock
      .mockReturnValueOnce(unauthorized())
      .mockReturnValueOnce(ok({ ok: true, count: 0, updated_at: "x" }));

    await api.saveSegments("s", []);

    expect(authMock.refreshSession).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryHeaders = fetchMock.mock.calls[1][1].headers as Record<string, string>;
    expect(retryHeaders.Authorization).toBe("Bearer fresh"); // retry used the refreshed token
  });

  it("throws ApiError(401) without retrying when the refresh also fails (dead session)", async () => {
    authMock.refreshSession.mockResolvedValue({ data: { session: null }, error: { message: "dead" } });
    fetchMock.mockImplementation(() => unauthorized()); // fresh Response per call

    await expect(api.saveSegments("s", [])).rejects.toBeInstanceOf(ApiError);
    await expect(api.saveSegments("s", [])).rejects.toMatchObject({ status: 401 });
    // One initial attempt per call, no retry (refresh failed) — 2 calls total.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
