import { beforeEach, describe, expect, it } from "vitest";
import { clearDraft, draftKey, readDraft, sameSegments, writeDraft } from "@/lib/draft";
import type { Segment } from "@/lib/types";

const seg = (idx: number, text = ""): Segment => ({
  idx,
  start_ms: idx * 1000,
  end_ms: (idx + 1) * 1000,
  text,
});

beforeEach(() => {
  localStorage.clear();
});

describe("draft persistence", () => {
  it("round-trips segments through localStorage", () => {
    const segs = [seg(1, "a"), seg(2, "b")];
    writeDraft("s1", segs);
    expect(readDraft("s1")).toEqual(segs);
  });

  it("scopes drafts by session id", () => {
    writeDraft("s1", [seg(1)]);
    expect(readDraft("s2")).toBeNull();
    expect(localStorage.getItem(draftKey("s1"))).not.toBeNull();
  });

  it("returns null when there is no draft", () => {
    expect(readDraft("nope")).toBeNull();
  });

  it("clearDraft removes the entry", () => {
    writeDraft("s1", [seg(1)]);
    clearDraft("s1");
    expect(readDraft("s1")).toBeNull();
  });

  it("returns null on corrupt JSON instead of throwing", () => {
    localStorage.setItem(draftKey("s1"), "{not json");
    expect(readDraft("s1")).toBeNull();
  });

  it("tolerates a wrapped {segments} shape", () => {
    localStorage.setItem(draftKey("s1"), JSON.stringify({ segments: [seg(3, "x")] }));
    expect(readDraft("s1")).toEqual([seg(3, "x")]);
  });
});

describe("sameSegments", () => {
  it("is true for identical lists", () => {
    expect(sameSegments([seg(1, "a")], [seg(1, "a")])).toBe(true);
  });

  it("is false on different length", () => {
    expect(sameSegments([seg(1)], [seg(1), seg(2)])).toBe(false);
  });

  it("is false when any field differs", () => {
    expect(sameSegments([seg(1, "a")], [seg(1, "b")])).toBe(false);
    expect(sameSegments([{ ...seg(1), end_ms: 999 }], [seg(1)])).toBe(false);
  });

  it("treats the empty lists as equal", () => {
    expect(sameSegments([], [])).toBe(true);
  });
});
