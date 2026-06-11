import { describe, expect, it } from "vitest";
import {
  fmtDateTimeWAT,
  fmtDayLabel,
  fmtDurationMs,
  fmtMs,
  parseUtcMs,
  splitForHighlight,
  reindex,
  relativeTimeFrom,
  splitAt,
  stripVerseNumbers,
} from "@/lib/format";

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

describe("splitForHighlight", () => {
  it("splits around the needle", () => {
    expect(splitForHighlight("abc DEF ghi", "DEF")).toEqual({
      before: "abc ", match: "DEF", after: " ghi",
    });
  });
  it("returns null for a blank or missing needle", () => {
    expect(splitForHighlight("abc", "   ")).toBeNull();
    expect(splitForHighlight("abc", "xyz")).toBeNull();
  });
  it("matches the LAST occurrence (closest to where they stopped)", () => {
    const r = splitForHighlight("Mawu ... Mawu ... Mawu", "Mawu");
    expect(r?.before).toBe("Mawu ... Mawu ... ");
    expect(r?.after).toBe("");
  });
});

describe("fmtDurationMs", () => {
  it("formats a span in seconds with millisecond precision", () => {
    expect(fmtDurationMs(3500)).toBe("3.500 s");
    expect(fmtDurationMs(0)).toBe("0.000 s");
    expect(fmtDurationMs(65_250)).toBe("65.250 s");
  });
  it("clamps negative and NaN", () => {
    expect(fmtDurationMs(-1)).toBe("0.000 s");
    expect(fmtDurationMs(NaN)).toBe("0.000 s");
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

describe("splitAt with 3–12s duration limits", () => {
  const make = (start_ms: number, end_ms: number, text: string) => ({
    idx: 0, start_ms, end_ms, text,
  });
  const limits = { minMs: 3000, maxMs: 12000 };

  it("refuses an appended segment shorter than 3s (too_short)", () => {
    const initial = [make(0, 3000, "a")];
    initial[0].idx = 1;
    const res = splitAt(initial, 4500, 60000, make, limits); // [3000,4500] = 1.5s
    expect(res.changed).toBe(false);
    expect(res.code).toBe("too_short");
  });

  it("refuses an appended segment longer than 12s (too_long)", () => {
    const res = splitAt([], 15000, 60000, make, limits); // [0,15000] = 15s
    expect(res.changed).toBe(false);
    expect(res.code).toBe("too_long");
  });

  it("accepts an appended segment exactly at the bounds (inclusive)", () => {
    expect(splitAt([], 3000, 60000, make, limits).changed).toBe(true);  // 3s
    expect(splitAt([], 12000, 60000, make, limits).changed).toBe(true); // 12s
  });

  it("refuses an in-segment split when either half breaks the rule", () => {
    const initial = [make(0, 10000, "hello")];
    initial[0].idx = 1;
    // Split at 2000 → left 2s (too short), right 8s. Refused, input untouched.
    const res = splitAt(initial, 2000, 60000, make, limits);
    expect(res.changed).toBe(false);
    expect(res.code).toBe("too_short");
    expect(initial[0].end_ms).toBe(10000); // not mutated
  });

  it("refuses an in-segment split whose right half is too long", () => {
    const initial = [make(0, 20000, "hello")];
    initial[0].idx = 1;
    // Split at 4000 → left 4s ok, right 16s too long.
    const res = splitAt(initial, 4000, 60000, make, limits);
    expect(res.changed).toBe(false);
    expect(res.code).toBe("too_long");
  });

  it("accepts an in-segment split when both halves are within range", () => {
    const initial = [make(0, 10000, "hello")];
    initial[0].idx = 1;
    const res = splitAt(initial, 5000, 60000, make, limits); // 5s + 5s
    expect(res.changed).toBe(true);
    expect(res.segments).toHaveLength(2);
  });

  it("still reports out_of_range / before_last codes", () => {
    expect(splitAt([], 0, 60000, make, limits).code).toBe("out_of_range");
    const initial = [make(0, 5000, "a")];
    initial[0].idx = 1;
    expect(splitAt(initial, 5000, 60000, make, limits).code).toBe("before_last");
  });
});

describe("parseUtcMs", () => {
  const NOON_UTC = Date.UTC(2026, 4, 11, 12, 0, 0);

  it("parses a Z-suffixed timestamp as UTC", () => {
    expect(parseUtcMs("2026-05-11T12:00:00Z")).toBe(NOON_UTC);
  });

  it("parses an explicit +00:00 offset as UTC", () => {
    expect(parseUtcMs("2026-05-11T12:00:00+00:00")).toBe(NOON_UTC);
  });

  it("treats a no-offset timestamp as UTC (not local) — the SQLite case", () => {
    // This is the bug: the backend's naive datetime arrives without an
    // offset; a plain `new Date()` would read it as local time. parseUtcMs
    // forces UTC, so the value matches the Z-suffixed one regardless of the
    // machine's timezone.
    expect(parseUtcMs("2026-05-11T12:00:00")).toBe(NOON_UTC);
    expect(parseUtcMs("2026-05-11T12:00:00.123456")).toBe(NOON_UTC + 123);
  });

  it("handles a non-zero offset correctly", () => {
    // 14:00 at +02:00 == 12:00 UTC
    expect(parseUtcMs("2026-05-11T14:00:00+02:00")).toBe(NOON_UTC);
  });
});

describe("relativeTimeFrom", () => {
  const now = Date.UTC(2026, 4, 11, 12, 0, 0);

  it("says 'à l'instant' for something just saved", () => {
    expect(relativeTimeFrom("2026-05-11T11:59:40Z", now)).toBe("à l'instant");
  });

  it("counts in minutes under an hour", () => {
    expect(relativeTimeFrom("2026-05-11T11:55:00Z", now)).toBe("il y a 5 min");
    expect(relativeTimeFrom("2026-05-11T11:18:00Z", now)).toBe("il y a 42 min");
  });

  it("counts in hours between 1h and a day", () => {
    expect(relativeTimeFrom("2026-05-11T09:00:00Z", now)).toBe("il y a 3 h");
  });

  it("counts in days beyond 24h", () => {
    expect(relativeTimeFrom("2026-05-09T12:00:00Z", now)).toBe("il y a 2 j");
  });

  it("a no-offset timestamp 5 min ago still reads 'il y a 5 min', not hours", () => {
    // The reported bug: "je viens de finir et ça met il y a 1 heure".
    // With the naive-string treated as UTC, this is fixed.
    expect(relativeTimeFrom("2026-05-11T11:55:00", now)).toBe("il y a 5 min");
  });

  it("returns '' for an unparseable timestamp", () => {
    expect(relativeTimeFrom("not-a-date", now)).toBe("");
  });
});

describe("fmtDateTimeWAT", () => {
  it("renders a UTC timestamp in WAT (UTC+1) as JJ/MM/AAAA HH:MM", () => {
    // 17:00 UTC = 18:00 WAT
    expect(fmtDateTimeWAT("2026-06-11T17:00:00Z")).toBe("11/06/2026 18:00");
  });

  it("rolls the date forward when WAT crosses midnight", () => {
    // 23:30 UTC on 11 June = 00:30 WAT on 12 June
    expect(fmtDateTimeWAT("2026-06-11T23:30:00Z")).toBe("12/06/2026 00:30");
  });

  it("treats a no-offset timestamp as UTC", () => {
    expect(fmtDateTimeWAT("2026-06-11T17:00:00")).toBe("11/06/2026 18:00");
  });

  it("returns '' for an unparseable timestamp", () => {
    expect(fmtDateTimeWAT("nope")).toBe("");
  });
});

describe("fmtDayLabel", () => {
  it("formats a YYYY-MM-DD day with a French weekday", () => {
    expect(fmtDayLabel("2026-06-11")).toBe("jeu. 11/06/2026"); // 11 June 2026 is a Thursday
  });

  it("returns the input unchanged when it isn't a date", () => {
    expect(fmtDayLabel("whatever")).toBe("whatever");
  });
});
