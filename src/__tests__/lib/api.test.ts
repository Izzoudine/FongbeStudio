import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { api } from "@/lib/api";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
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
});
