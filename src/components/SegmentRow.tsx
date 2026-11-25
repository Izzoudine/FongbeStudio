"use client";
import { fmtDurationMs, fmtMs } from "@/lib/format";
import type { Segment } from "@/lib/types";

type Props = {
  segment: Segment;
  onPlay: (seg: Segment) => void;
  /** Play from the segment's end onward (what comes right after it). */
  onPlayFromEnd?: (seg: Segment) => void;
  onTextChange: (text: string) => void;
  onDelete: () => void;
  /** Move the start or end edge by `deltaMs` (negative = earlier). */
  onNudge?: (edge: "start" | "end", deltaMs: number) => void;
  /** Put the end on the current playhead. */
  onEndAtCursor?: () => void;
  nudgeMs?: number;
};

const nudgeBtn =
  "inline-flex h-8 min-w-8 items-center justify-center rounded border border-border px-1.5 font-mono text-[11px] text-muted hover:bg-panel2 hover:text-white";

export function SegmentRow({ segment, onPlay, onPlayFromEnd, onTextChange, onDelete, onNudge, onEndAtCursor, nudgeMs = 200 }: Props) {
  const step = (nudgeMs / 1000).toFixed(1).replace(".", ",");
  return (
    <div
      data-testid="segment-row"
      data-idx={segment.idx}
      className="flex flex-wrap items-start gap-2 rounded-md border border-border bg-panel p-2.5 mb-2 sm:grid sm:grid-cols-[40px_190px_1fr_44px] sm:gap-3"
    >
      <div className="font-mono text-xs text-muted pt-2 sm:text-sm" data-testid="segment-index">
        #{String(segment.idx).padStart(3, "0")}
      </div>

      <div className="flex flex-col">
        {onPlayFromEnd ? (
          <div className="flex min-h-11 items-center gap-1 font-mono text-xs">
            <button
              type="button"
              onClick={() => onPlay(segment)}
              className="text-accent hover:text-accent2 underline-offset-2 hover:underline"
              title="Lire depuis le début du segment (s'arrête à sa fin)"
              aria-label="lire depuis le début"
            >
              {fmtMs(segment.start_ms)}
            </button>
            <span className="text-muted">→</span>
            <button
              type="button"
              onClick={() => onPlayFromEnd(segment)}
              className="text-accent hover:text-accent2 underline-offset-2 hover:underline"
              title="Lire à partir de la fin du segment"
              aria-label="lire depuis la fin"
            >
              {fmtMs(segment.end_ms)}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onPlay(segment)}
            className="inline-flex min-h-11 items-center font-mono text-xs text-accent hover:text-accent2 text-left"
            title="Lire ce segment (s'arrête à la fin)"
          >
            {fmtMs(segment.start_ms)} → {fmtMs(segment.end_ms)}
          </button>
        )}
        <span className="font-mono text-[11px] text-muted" data-testid="segment-duration">
          durée {fmtDurationMs(segment.end_ms - segment.start_ms)}
        </span>
        {onNudge && (
          <div className="mt-1 flex flex-wrap items-center gap-1" data-testid="segment-adjust">
            <span className="text-[10px] text-muted">début</span>
            <button type="button" className={nudgeBtn} onClick={() => onNudge("start", -nudgeMs)} title={`Début plus tôt de ${step} s`} aria-label="début plus tôt">−</button>
            <button type="button" className={nudgeBtn} onClick={() => onNudge("start", nudgeMs)} title={`Début plus tard de ${step} s`} aria-label="début plus tard">+</button>
            <span className="ml-1 text-[10px] text-muted">fin</span>
            <button type="button" className={nudgeBtn} onClick={() => onNudge("end", -nudgeMs)} title={`Fin plus tôt de ${step} s`} aria-label="fin plus tôt">−</button>
            <button type="button" className={nudgeBtn} onClick={() => onNudge("end", nudgeMs)} title={`Fin plus tard de ${step} s`} aria-label="fin plus tard">+</button>
            {onEndAtCursor && (
              <button type="button" className={nudgeBtn} onClick={onEndAtCursor} title="Placer la fin du segment sur le curseur de lecture" aria-label="fin au curseur">
                fin ici
              </button>
            )}
          </div>
        )}
      </div>

      <textarea
        aria-label={`Texte du segment ${segment.idx}`}
        placeholder="Coller le texte correspondant…"
        value={segment.text}
        onChange={(e) => onTextChange(e.target.value)}
        className="order-last w-full min-h-[48px] resize-y rounded border border-control bg-panel2 px-2 py-1.5 text-base leading-snug font-sans outline-none focus:border-accent sm:order-none sm:text-sm"
      />

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Supprimer le segment ${segment.idx}`}
        className="ml-auto flex h-11 w-11 items-center justify-center rounded text-muted text-xl hover:bg-panel2 hover:text-err sm:ml-0"
      >
        ×
      </button>
    </div>
  );
}
