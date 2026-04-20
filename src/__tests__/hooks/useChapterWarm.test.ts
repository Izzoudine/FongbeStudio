import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChapterWarm } from "@/hooks/useChapterWarm";
import { api } from "@/lib/api";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useChapterWarm", () => {
  it("stays idle when book or chapter is null", () => {
    const { result } = renderHook(() => useChapterWarm(null, null));
    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
  });

  it("resolves to ready after a successful warm", async () => {
    vi.spyOn(api, "getChapter").mockResolvedValue({ status: "warming", book: "GEN", chapter: 1 });
    vi.spyOn(api, "getChapterStatus").mockResolvedValue({
      status: "ready", error: null, title: "Bǐbɛ́mɛ 1",
    });

    const { result } = renderHook(() => useChapterWarm("GEN", 1));

    await vi.waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
  });

  it("propagates failed status + error from the backend", async () => {
    vi.spyOn(api, "getChapter").mockResolvedValue({ status: "warming", book: "GEN", chapter: 1 });
    vi.spyOn(api, "getChapterStatus").mockResolvedValue({
      status: "failed", error: "scrape broke", title: null,
    });

    const { result } = renderHook(() => useChapterWarm("GEN", 1));

    await vi.waitFor(() => {
      expect(result.current.status).toBe("failed");
      expect(result.current.error).toBe("scrape broke");
    });
  });

  it("reports error when the fetch itself throws", async () => {
    vi.spyOn(api, "getChapter").mockRejectedValue(new Error("offline"));

    const { result } = renderHook(() => useChapterWarm("GEN", 1));

    await vi.waitFor(() => {
      expect(result.current.status).toBe("failed");
      expect(result.current.error).toBe("offline");
    });
  });

  it("aborts gracefully when unmounted mid-poll", async () => {
    vi.spyOn(api, "getChapter").mockResolvedValue({ status: "warming", book: "GEN", chapter: 1 });
    const status = vi.spyOn(api, "getChapterStatus").mockResolvedValue({
      status: "warming", error: null, title: null,
    });

    const { unmount } = renderHook(() => useChapterWarm("GEN", 1));
    await act(async () => { await Promise.resolve(); });

    unmount();
    const callsAtUnmount = status.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(5000);
      await Promise.resolve();
    });
    // After unmount, further polls should not pile up indefinitely.
    expect(status.mock.calls.length).toBeLessThanOrEqual(callsAtUnmount + 1);
  });
});
