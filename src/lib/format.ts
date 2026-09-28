/**
 * Strip bible verse numbers from a chapter text.
 *
 * Bible.com returns verses concatenated with the verse number glued to the
 * next word: "1Mawu ɖɔ ... 2É zé ta ...". We only strip digits that are
 * immediately followed by a letter (\p{L} with the u flag) — that matches
 * verse markers like "1Đ" / "12M" but leaves isolated numbers alone (e.g.
 * the chapter number in the title "Bǐbɛ́mɛ 1", or any standalone figure).
 */
export function stripVerseNumbers(text: string): string {
  return text.replace(/\d+(?=\p{L})/gu, "").replace(/[ \t]{2,}/g, " ");
}

/**
 * Split `text` around the LAST occurrence of `needle` so a caller can render
 * the match highlighted. Used to show a returning transcriber where they left
 * off in the chapter text. Returns null if `needle` is blank or not found
 * (e.g. the segment text was edited and no longer matches verbatim).
 */
export function splitForHighlight(
  text: string,
  needle: string
): { before: string; match: string; after: string } | null {
  const n = needle.trim();
  if (!n) return null;
  const idx = text.lastIndexOf(n);
  if (idx < 0) return null;
  return { before: text.slice(0, idx), match: text.slice(idx, idx + n.length), after: text.slice(idx + n.length) };
}

/**
 * Walk the segment texts IN ORDER through the chapter text: each one is looked
 * up from where the previous one ended (first occurrence after it). So a
 * sentence repeated further down the chapter can't be mistaken for the one
 * just transcribed. Texts that no longer match verbatim (edited) are skipped.
 *
 * Returns where the last located text sits ([lastStart, lastEnd)) — the text
 * before lastStart is "done" — or null if none is found.
 */
export function locateProgress(
  text: string,
  segmentTexts: string[]
): { lastStart: number; lastEnd: number } | null {
  let from = 0;
  let found: { lastStart: number; lastEnd: number } | null = null;
  for (const raw of segmentTexts) {
    const needle = raw.trim();
    if (!needle) continue;
    const idx = text.indexOf(needle, from);
    if (idx < 0) continue;
    found = { lastStart: idx, lastEnd: idx + needle.length };
    from = idx + needle.length;
  }
  return found;
}

/**
 * Convert milliseconds to "M:SS.mmm" (minute + zero-padded seconds + milliseconds).
 */
export function fmtMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0:00.000";
  const total_s = ms / 1000;
  const m = Math.floor(total_s / 60);
  const s = total_s - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}

/**
 * Format a millisecond span as a human-readable duration, e.g. 3500 → "3.500 s".
 * Shown next to a segment's start/end timestamps so the user sees how long it
 * lasts without doing the subtraction in their head.
 */
export function fmtDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0.000 s";
  return `${(ms / 1000).toFixed(3)} s`;
}

/**
 * Parse a backend timestamp as UTC. Backend rows are always stored in UTC,
 * but SQLite can hand back a string with no timezone offset — and a browser
 * parsing a no-offset ISO string treats it as *local* time, skewing every
 * relative-time label by the user's UTC offset. If the string carries no
 * offset, force UTC by appending "Z".
 */
export function parseUtcMs(iso: string): number {
  const hasTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso.trim());
  return new Date(hasTz ? iso : `${iso}Z`).getTime();
}

/**
 * Human "il y a …" label for a backend timestamp. `now` is injectable for
 * tests. Returns "" if the timestamp is unparseable.
 */
export function relativeTimeFrom(iso: string, now: number = Date.now()): string {
  const t = parseUtcMs(iso);
  if (!Number.isFinite(t)) return "";
  const diffMin = Math.round((now - t) / 60_000);
  if (diffMin < 1) return "à l'instant";
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const hr = Math.round(diffMin / 60);
  if (hr < 24) return `il y a ${hr} h`;
  const d = Math.round(hr / 24);
  return `il y a ${d} j`;
}

// Application timezone offset: WAT (UTC+1, no DST). Dates are rendered in this
// zone regardless of the viewer's locale, so the competition reads the same in
// Benin and anywhere else.
const WAT_OFFSET_MIN = 60;
const FR_WEEKDAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

/** Absolute "JJ/MM/AAAA HH:MM" (WAT) for a backend timestamp. "" if unparseable. */
export function fmtDateTimeWAT(iso: string): string {
  const t = parseUtcMs(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t + WAT_OFFSET_MIN * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ` +
    `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** "YYYY-MM-DD" (already a WAT calendar day) → "jeu. 11/06/2026". */
export function fmtDayLabel(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!m) return day;
  const [, y, mo, d] = m;
  const wd = new Date(`${day}T12:00:00Z`).getUTCDay();
  return `${FR_WEEKDAYS[wd]} ${d}/${mo}/${y}`;
}

/**
 * Rebuild contiguous 1-based indices after sorting segments by start_ms.
 */
export function reindex<T extends { idx: number; start_ms: number }>(segments: T[]): T[] {
  const sorted = [...segments].sort((a, b) => a.start_ms - b.start_ms);
  sorted.forEach((s, i) => (s.idx = i + 1));
  return sorted;
}

/** Why a split was refused — lets the caller pick toast vs. popup. */
export type SplitRefusal = "out_of_range" | "before_last" | "too_short" | "too_long";

/** Optional min/max duration (ms) each resulting segment must respect. */
export type SplitLimits = { minMs: number; maxMs: number };

/**
 * Split a segment list at the given timestamp (ms). Contract:
 * - If a segment contains `t`, it is split into [start,t] and [t,end]; the
 *   original text stays on the first half, the second half starts empty.
 * - Otherwise a new segment [lastEnd, t] is appended (or [0, t] if empty).
 * - Refuses to split at t <= 0 or t >= duration, or at a boundary that would
 *   create a zero-length segment.
 * - When `limits` is given, refuses any split that would produce a piece
 *   shorter than `minMs` or longer than `maxMs` (bounds inclusive). For an
 *   in-segment split BOTH halves must fit. Validation happens before any
 *   mutation, so a refused split leaves the input untouched.
 * Returns the *same* array reference on refuse.
 */
export function splitAt<T extends { idx: number; start_ms: number; end_ms: number; text: string }>(
  segments: T[],
  t_ms: number,
  duration_ms: number,
  make: (start_ms: number, end_ms: number, text: string) => T,
  limits?: SplitLimits
): { segments: T[]; changed: boolean; reason?: string; code?: SplitRefusal } {
  if (t_ms <= 0 || t_ms >= duration_ms) {
    return { segments, changed: false, reason: "cursor out of range", code: "out_of_range" };
  }

  // Returns a refusal code if `durMs` breaks the configured limits, else null.
  const offLimits = (durMs: number): SplitRefusal | null => {
    if (!limits) return null;
    if (durMs < limits.minMs) return "too_short";
    if (durMs > limits.maxMs) return "too_long";
    return null;
  };

  const inside = segments.find((s) => s.start_ms < t_ms && t_ms < s.end_ms);
  if (inside) {
    const bad = offLimits(t_ms - inside.start_ms) ?? offLimits(inside.end_ms - t_ms);
    if (bad) return { segments, changed: false, reason: bad, code: bad };

    const originalEnd = inside.end_ms;
    inside.end_ms = t_ms;
    const tail = make(t_ms, originalEnd, "");
    const next = reindex([...segments, tail]);
    return { segments: next, changed: true };
  }

  const lastEnd = segments.reduce((m, s) => Math.max(m, s.end_ms), 0);
  if (t_ms <= lastEnd) {
    return { segments, changed: false, reason: "cursor must be after the last segment", code: "before_last" };
  }
  const bad = offLimits(t_ms - lastEnd);
  if (bad) return { segments, changed: false, reason: bad, code: bad };

  const tail = make(lastEnd, t_ms, "");
  const next = reindex([...segments, tail]);
  return { segments: next, changed: true };
}
