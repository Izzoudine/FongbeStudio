"use client";
import { fmtDurationMs, fmtMs } from "@/lib/format";
import type { Segment } from "@/lib/types";

type Props = {
  segment: Segment;
  onPlay: (seg: Segment) => void;
  onTextChange: (text: string) => void;
  onDelete: () => void;
};

export function SegmentRow({ segment, onPlay, onTextChange, onDelete }: Props) {
  return (
    <div
      data-testid="segment-row"
      data-idx={segment.idx}
      className="flex flex-wrap items-start gap-2 rounded-md border border-border bg-panel p-2.5 mb-2 sm:grid sm:grid-cols-[40px_150px_1fr_44px] sm:gap-3"
    >
      <div className="font-mono text-xs text-muted pt-2 sm:text-sm" aria-label="segment-index">
        #{String(segment.idx).padStart(3, "0")}
      </div>

      <div className="flex flex-col">
        <button
          type="button"
          onClick={() => onPlay(segment)}
          className="inline-flex min-h-11 items-center font-mono text-xs text-accent hover:text-accent2 text-left"
          title="Lire ce segment (s'arrête à la fin)"
        >
          {fmtMs(segment.start_ms)} → {fmtMs(segment.end_ms)}
        </button>
        <span className="font-mono text-[11px] text-muted" aria-label="segment-duration">
          durée {fmtDurationMs(segment.end_ms - segment.start_ms)}
        </span>
      </div>

      <textarea
        aria-label={`segment-${segment.idx}-text`}
        placeholder="Coller le texte correspondant…"
        value={segment.text}
        onChange={(e) => onTextChange(e.target.value)}
        className="order-last w-full min-h-[48px] resize-y rounded border border-border bg-panel2 px-2 py-1.5 text-base leading-snug font-sans outline-none focus:border-accent sm:order-none sm:text-sm"
      />

      <button
        type="button"
        onClick={onDelete}
        aria-label="delete-segment"
        className="ml-auto flex h-11 w-11 items-center justify-center rounded text-muted text-xl hover:bg-panel2 hover:text-err sm:ml-0"
      >
        ×
      </button>
    </div>
  );
}
