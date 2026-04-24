import { describe, expect, it } from "vitest";
import { fmtMs, reindex, splitAt, stripVerseNumbers } from "@/lib/format";

describe("stripVerseNumbers", () => {
  it("removes concatenated verse numbers from bible.com text", () => {
    expect(stripVerseNumbers("1Mawu ɖɔ 2É zé ta")).toBe("Mawu ɖɔ É zé ta");
  });
  it("keeps tone marks and punctuation intact", () => {
    expect(stripVerseNumbers("5Bǐbɛ́mɛ, wá! 6Mawú.")).toBe("Bǐbɛ́mɛ, wá! Mawú.");
  });
  it("keeps standalone numbers (chapter titles, isolated counts)", () => {
    expect(stripVerseNumbers("Bǐbɛ́mɛ 1")).toBe("Bǐbɛ́mɛ 1");
    expect(stripVerseNumbers("ma 12 wu")).toBe("ma 12 wu");
  });
  it("strips multi-digit verse markers too", () => {
    expect(stripVerseNumbers("12Mawu 123bǐbɛ́mɛ")).toBe("Mawu bǐbɛ́mɛ");
  });
});

describe("fmtMs", () => {
  it("formats zero", () => {
    expect(fmtMs(0)).toBe("0:00.000");
  });
  it("pads seconds", () => {
    expect(fmtMs(3000)).toBe("0:03.000");
    expect(fmtMs(3456)).toBe("0:03.456");
  });
  it("handles minutes", () => {
    expect(fmtMs(65_000)).toBe("1:05.000");
    expect(fmtMs(125_500)).toBe("2:05.500");
  });
  it("clamps negative and NaN", () => {
    expect(fmtMs(-1)).toBe("0:00.000");
    expect(fmtMs(NaN)).toBe("0:00.000");
  });
});

describe("reindex", () => {
  it("sorts by start_ms and renumbers from 1", () => {
    const out = reindex([
      { idx: 99, start_ms: 2000 },
      { idx: 1, start_ms: 0 },
      { idx: 5, start_ms: 1000 },
    ]);
    expect(out.map((s) => [s.idx, s.start_ms])).toEqual([
      [1, 0],
      [2, 1000],
      [3, 2000],
    ]);
  });
});

describe("splitAt", () => {
  const make = (start_ms: number, end_ms: number, text: string) => ({
    idx: 0, start_ms, end_ms, text,
  });

  it("rejects t <= 0 and t >= duration", () => {
    expect(splitAt([], 0, 10000, make).changed).toBe(false);
    expect(splitAt([], 10000, 10000, make).changed).toBe(false);
    expect(splitAt([], -5, 10000, make).changed).toBe(false);
  });

  it("creates first segment from 0 to t when list is empty", () => {
    const res = splitAt([], 3000, 10000, make);
    expect(res.changed).toBe(true);
    expect(res.segments).toHaveLength(1);
    expect(res.segments[0]).toMatchObject({ idx: 1, start_ms: 0, end_ms: 3000, text: "" });
  });

  it("appends segment from last end to t when cursor is beyond", () => {
    const initial = [make(0, 2000, "first")];
    initial[0].idx = 1;
    const res = splitAt(initial, 5000, 10000, make);
    expect(res.changed).toBe(true);
    expect(res.segments).toHaveLength(2);
    expect(res.segments[1]).toMatchObject({ idx: 2, start_ms: 2000, end_ms: 5000 });
  });

  it("splits an existing segment; text stays with the left half", () => {
    const initial = [make(0, 5000, "hello")];
    initial[0].idx = 1;
    const res = splitAt(initial, 2000, 10000, make);
    expect(res.changed).toBe(true);
    expect(res.segments).toHaveLength(2);
    expect(res.segments[0]).toMatchObject({ idx: 1, start_ms: 0, end_ms: 2000, text: "hello" });
    expect(res.segments[1]).toMatchObject({ idx: 2, start_ms: 2000, end_ms: 5000, text: "" });
  });

  it("chained splits keep segments contiguous and correctly indexed", () => {
    const initial = [make(0, 5000, "a")];
    initial[0].idx = 1;
    const res = splitAt(initial, 3000, 10000, make); // split inside at 3000
    expect(res.changed).toBe(true);

    const res2 = splitAt(res.segments, 1000, 10000, make); // split the left half at 1000
    expect(res2.changed).toBe(true);
    expect(res2.segments.map((s) => [s.idx, s.start_ms, s.end_ms])).toEqual([
      [1, 0, 1000],
      [2, 1000, 3000],
      [3, 3000, 5000],
    ]);
  });

  it("refuses to append before the last segment's end", () => {
    const initial = [make(0, 5000, "a")];
    initial[0].idx = 1;
    // Cursor at 5000 is at the boundary (not inside, not after last_end=5000)
    const res = splitAt(initial, 5000, 10000, make);
    expect(res.changed).toBe(false);
  });
});
