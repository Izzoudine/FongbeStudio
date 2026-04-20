import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutosave } from "@/hooks/useAutosave";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("useAutosave", () => {
  it("is idle by default and transitions to dirty on markDirty", () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ a: 1 }, save, 3000));
    expect(result.current.state).toBe("idle");

    act(() => { result.current.markDirty(); });
    expect(result.current.state).toBe("dirty");
  });

  it("debounces: one save fires after the delay even with multiple dirty calls", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ v: 1 }, save, 3000));

    act(() => {
      result.current.markDirty();
      result.current.markDirty();
      result.current.markDirty();
    });
    expect(save).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(3000); });
    await act(async () => { await Promise.resolve(); });

    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe("saved");
  });

  it("sets error state when save rejects", async () => {
    const save = vi.fn().mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useAutosave({ v: 1 }, save, 1000));

    act(() => { result.current.markDirty(); });
    await act(async () => { vi.advanceTimersByTime(1000); });
    await act(async () => { await Promise.resolve(); });

    expect(result.current.state).toBe("error");
  });

  it("flush() cancels the pending timer and saves immediately", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave({ v: 1 }, save, 5000));

    act(() => { result.current.markDirty(); });
    await act(async () => { await result.current.flush(); });

    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe("saved");
  });
});
