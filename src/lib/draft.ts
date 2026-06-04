"use client";
import type { Segment } from "./types";

/**
 * Local (offline) draft persistence for the editor.
 *
 * Segments normally live only in React state and are pushed to the server by
 * autosave. If the network drops, those saves fail and a page reload would
 * lose everything done offline. We mirror segments to localStorage on every
 * change so they survive a reload/crash, and restore them on mount when the
 * server is behind. The draft is cleared once a save is confirmed.
 *
 * All functions are no-ops/safe when localStorage is unavailable (SSR, private
 * mode quota) — never throw into the editor.
 */

const PREFIX = "fongbe:draft:";

export function draftKey(sessionId: string): string {
  return PREFIX + sessionId;
}

export function readDraft(sessionId: string): Segment[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftKey(sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Stored as a bare array; tolerate a wrapped {segments} shape too.
    const segs = Array.isArray(parsed) ? parsed : parsed?.segments;
    return Array.isArray(segs) ? (segs as Segment[]) : null;
  } catch {
    return null;
  }
}

export function writeDraft(sessionId: string, segments: Segment[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(draftKey(sessionId), JSON.stringify(segments));
  } catch {
    /* quota / disabled storage — best effort */
  }
}

export function clearDraft(sessionId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftKey(sessionId));
  } catch {
    /* ignore */
  }
}

/** Deep-equal two segment lists on the fields that matter for persistence. */
export function sameSegments(a: Segment[], b: Segment[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.idx !== y.idx ||
      x.start_ms !== y.start_ms ||
      x.end_ms !== y.end_ms ||
      x.text !== y.text
    ) {
      return false;
    }
  }
  return true;
}
