"use client";
import { useEffect, useRef } from "react";
import { locateProgress } from "@/lib/format";

/**
 * Renders the chapter text. The part already given to segments (everything up
 * to the last segment's text) is dimmed and that last passage is highlighted,
 * so the transcriber sees at a glance what is done and where to continue; the
 * view scrolls to it once on mount. Falls back to plain text when there's
 * nothing yet or the last segment's text no longer matches verbatim.
 */
export function ChapterText({ text, segmentTexts }: { text: string; segmentTexts: string[] }) {
  const markRef = useRef<HTMLElement>(null);
  const scrolledRef = useRef(false);

  const loc = locateProgress(text, segmentTexts);

  useEffect(() => {
    if (loc && markRef.current && !scrolledRef.current) {
      markRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
      scrolledRef.current = true;
    }
  }, [loc]);

  if (!loc) return <>{text}</>;
  const parts = {
    before: text.slice(0, loc.lastStart),
    match: text.slice(loc.lastStart, loc.lastEnd),
    after: text.slice(loc.lastEnd),
  };

  return (
    <>
      <span className="text-muted" data-testid="done-text">{parts.before}</span>
      <mark
        ref={markRef}
        className="rounded bg-accent/30 px-0.5 text-inherit"
        title="Dernier texte attribué à un segment"
        data-testid="resume-mark"
      >
        {parts.match}
      </mark>
      {parts.after}
    </>
  );
}

/**
 * Offset in `text` right after the last located segment text (0 if none):
 * where the next segment's text starts.
 */
export function nextTextStart(text: string, segmentTexts: string[]): number {
  return locateProgress(text, segmentTexts)?.lastEnd ?? 0;
}

/** Character offset of (node, offset) counted from the start of `root`. */
export function offsetIn(root: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.selectNodeContents(root);
  r.setEnd(node, offset);
  return r.toString().length;
}

/** Select characters [start, end) of `root`'s text content. */
export function selectRange(root: Node, start: number, end: number): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let startNode: Node | null = null, startOff = 0, endNode: Node | null = null, endOff = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const len = n.textContent?.length ?? 0;
    if (!startNode && start <= pos + len) { startNode = n; startOff = start - pos; }
    if (end <= pos + len) { endNode = n; endOff = end - pos; break; }
    pos += len;
  }
  if (!startNode || !endNode) return;
  const r = document.createRange();
  r.setStart(startNode, startOff);
  r.setEnd(endNode, endOff);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(r);
}
