"use client";
import { useEffect, useRef } from "react";
import { splitForHighlight } from "@/lib/format";

/**
 * Renders the chapter text, highlighting the last segment the transcriber
 * worked on (`resume`) and scrolling to it once on mount — so coming back to a
 * chapter after a break, you immediately see where you left off. Falls back to
 * plain text when there's nothing to resume or the text no longer matches.
 */
export function ChapterText({ text, resume }: { text: string; resume: string | null }) {
  const markRef = useRef<HTMLElement>(null);
  const scrolledRef = useRef(false);

  useEffect(() => {
    if (resume && markRef.current && !scrolledRef.current) {
      markRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
      scrolledRef.current = true;
    }
  }, [resume]);

  const parts = resume ? splitForHighlight(text, resume) : null;
  if (!parts) return <>{text}</>;

  return (
    <>
      {parts.before}
      <mark
        ref={markRef}
        className="rounded bg-accent/30 px-0.5 text-inherit"
        title="Tu en étais ici"
        data-testid="resume-mark"
      >
        {parts.match}
      </mark>
      {parts.after}
    </>
  );
}
