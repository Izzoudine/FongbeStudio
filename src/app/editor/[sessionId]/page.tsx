"use client";
import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtMs, reindex, splitAt, stripVerseNumbers } from "@/lib/format";
import type { ChapterReady, Segment } from "@/lib/types";
import { Waveform, type WaveformControl } from "@/components/Waveform";
import { SegmentRow } from "@/components/SegmentRow";
import { useAutosave } from "@/hooks/useAutosave";
import { useToast } from "@/components/Toast";
import { UserMenu } from "@/components/UserMenu";

type Params = Promise<{ sessionId: string }>;

function LoadingStep({ label, state }: { label: string; state: "pending" | "active" | "done" }) {
  return (
    <li className="flex items-center gap-3 text-sm">
      <span
        aria-hidden
        className={
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] " +
          (state === "done"
            ? "border-accent bg-accent text-black"
            : state === "active"
            ? "border-accent text-accent"
            : "border-border text-muted")
        }
      >
        {state === "done" ? (
          "✓"
        ) : state === "active" ? (
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-accent" />
        ) : (
          "•"
        )}
      </span>
      <span
        className={
          state === "done"
            ? "text-muted line-through"
            : state === "active"
            ? "font-medium"
            : "text-muted"
        }
      >
        {label}
      </span>
    </li>
  );
}

export default function EditorPage({ params }: { params: Params }) {
  const { sessionId } = use(params);
  const { push } = useToast();

  const [chapter, setChapter] = useState<ChapterReady | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [duration, setDuration] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);

  const wsControl = useRef<WaveformControl | null>(null);

  // Hydrate session + chapter on mount
  useEffect(() => {
    (async () => {
      const detail = await api.getSession(sessionId);
      const chap = (await api.getChapter(detail.session.book, detail.session.chapter)) as ChapterReady;
      if (chap.status !== "ready") {
        push("Chapitre pas prêt — retour au picker", "err");
        return;
      }
      setChapter(chap);
      setSegments(detail.segments.map((s) => ({ ...s })));
    })().catch((e) => push(e.message, "err"));
  }, [sessionId, push]);

  // Autosave
  const save = useCallback(async (segs: Segment[]) => {
    await api.saveSegments(sessionId, segs);
  }, [sessionId]);
  const autosave = useAutosave(segments, save, 3000);

  const markDirty = useCallback(() => autosave.markDirty(), [autosave]);

  // Split at current cursor
  const handleSplit = useCallback(() => {
    if (!duration) return;
    const res = splitAt(
      segments,
      cursor,
      duration,
      (start_ms, end_ms, text) => ({ idx: 0, start_ms, end_ms, text })
    );
    if (!res.changed) {
      push(res.reason ?? "split refusé", "err");
      return;
    }
    setSegments(res.segments);
    markDirty();
    push("Segment créé", "ok");
  }, [segments, cursor, duration, push, markDirty]);

  // Mark [0, cursor] as a skip region (empty-text segment).
  // The slicer drops these from the export so the silent intro is excluded.
  const handleSkipIntro = useCallback(() => {
    if (!duration || cursor <= 0) {
      push("Place le curseur après le silence initial", "err");
      return;
    }
    if (segments.some((s) => s.start_ms < cursor)) {
      push("Un segment existe déjà avant le curseur", "err");
      return;
    }
    const skip = { idx: 0, start_ms: 0, end_ms: cursor, text: "" };
    setSegments(reindex([skip, ...segments]));
    markDirty();
    push("Silence initial marqué (ignoré à l'export)", "ok");
  }, [segments, cursor, duration, push, markDirty]);

  // Region drag → update segment bounds
  const handleRegionUpdate = useCallback((idx: number, start_ms: number, end_ms: number) => {
    setSegments((prev) => reindex(prev.map((s) =>
      s.idx === idx ? { ...s, start_ms, end_ms } : s
    )));
    markDirty();
  }, [markDirty]);

  const handleDelete = useCallback((idx: number) => {
    setSegments((prev) => reindex(prev.filter((s) => s.idx !== idx)));
    markDirty();
  }, [markDirty]);

  const handleTextChange = useCallback((idx: number, text: string) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, text } : s)));
    markDirty();
  }, [markDirty]);

  const handlePlaySegment = useCallback((seg: Segment) => {
    wsControl.current?.setTime(seg.start_ms / 1000);
    wsControl.current?.play();
  }, []);

  const handleClearAll = useCallback(() => {
    if (!confirm("Effacer tous les segments ?")) return;
    setSegments([]);
    markDirty();
  }, [markDirty]);

  const skipBy = useCallback((deltaSec: number) => {
    const ctl = wsControl.current;
    if (!ctl || !duration) return;
    const next = Math.max(0, Math.min(duration / 1000, ctl.currentTime() + deltaSec));
    ctl.setTime(next);
  }, [duration]);

  // Keyboard shortcuts (Space / S / ← →)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (e.key === " ") { e.preventDefault(); wsControl.current?.playPause(); }
      else if (e.key === "s" || e.key === "S") { handleSplit(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); skipBy(e.shiftKey ? -1 : -5); }
      else if (e.key === "ArrowRight") { e.preventDefault(); skipBy(e.shiftKey ? 1 : 5); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSplit, skipBy]);

  // Beforeunload save
  useEffect(() => {
    const onUnload = () => {
      if (autosave.state === "dirty" || autosave.state === "saving") {
        const payload = JSON.stringify({ segments });
        navigator.sendBeacon(`/api/session/${sessionId}/segments`,
          new Blob([payload], { type: "application/json" }));
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [segments, autosave.state, sessionId]);

  async function runExport() {
    setExporting(true);
    try {
      await autosave.flush();
      await api.triggerExport(sessionId);
      for (let i = 0; i < 120; i++) {
        const s = await api.exportStatus(sessionId);
        if (s.status === "ready") {
          const urls = api.exportUrls(sessionId);
          push("Export prêt — téléchargement…", "ok");
          const res = await fetch(urls.bundle);
          if (!res.ok) {
            push(`Téléchargement échoué: ${res.status}`, "err");
            return;
          }
          const blob = await res.blob();
          const href = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = href;
          a.download = `${chapter?.book ?? "dataset"}_${chapter?.chapter ?? ""}_dataset.zip`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(href), 1000);
          return;
        }
        if (s.status === "failed") {
          push(`Export échoué: ${s.error ?? ""}`, "err");
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      push("Timeout export", "err");
    } finally {
      setExporting(false);
    }
  }

  const saveLabel: Record<typeof autosave.state, string> = {
    idle: "—",
    dirty: "● modifié",
    saving: "⟳ sauvegarde…",
    saved: "✓ sauvegardé",
    error: "✗ erreur",
  };
  const saveClass =
    autosave.state === "saved" ? "text-ok" :
    autosave.state === "error" ? "text-err" :
    autosave.state === "saving" || autosave.state === "dirty" ? "text-warn" :
    "text-muted";

  const isReady = chapter !== null && duration > 0;

  return (
    <main className="h-screen flex flex-col relative">
      {!isReady && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-50 flex items-center justify-center bg-bg/80 backdrop-blur-md"
        >
          <div className="w-[min(420px,90vw)] rounded-2xl border border-border bg-panel/95 p-7 shadow-2xl">
            <div className="mb-5 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>📖</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">
                  {chapter?.title ?? "Préparation du chapitre"}
                </div>
                <div className="text-xs text-muted">Studio Fongbe</div>
              </div>
            </div>

            <ol className="space-y-3">
              <LoadingStep
                label="Téléchargement du texte & de l'audio"
                state={chapter === null ? "active" : "done"}
              />
              <LoadingStep
                label="Préparation de la forme d'onde"
                state={chapter === null ? "pending" : duration > 0 ? "done" : "active"}
              />
            </ol>

            <div className="mt-5 h-1 overflow-hidden rounded-full bg-panel2">
              <div
                className="h-full bg-accent transition-[width] duration-500 ease-out"
                style={{
                  width: chapter === null ? "35%" : duration > 0 ? "100%" : "75%",
                }}
              />
            </div>
          </div>
        </div>
      )}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-4 py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base">
          📖 {chapter?.title ?? "Chargement…"}
        </h1>
        <div className="flex items-center gap-2 md:gap-4">
          <span className={`font-mono text-xs ${saveClass}`} data-testid="autosave-status">
            {saveLabel[autosave.state]}
          </span>
          <button
            type="button"
            onClick={runExport}
            disabled={exporting}
            className="rounded border border-border bg-transparent px-3 py-2 text-sm hover:bg-panel2 disabled:opacity-50"
          >
            {exporting ? (
              <span>Export…</span>
            ) : (
              <>
                <span className="sm:hidden">⬇ ZIP</span>
                <span className="hidden sm:inline">Exporter (ZIP)</span>
              </>
            )}
          </button>
          <Link
            href="/"
            className="rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
            aria-label="Retour au picker"
          >
            <span className="sm:hidden">←</span>
            <span className="hidden sm:inline">← Picker</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="flex flex-col flex-1 min-h-0 lg:grid lg:grid-cols-[1fr_420px] lg:grid-rows-[auto_1fr]">
        <section className="lg:col-start-1 lg:row-start-1 border-b border-border bg-panel p-3 md:p-4">
          {chapter && (
            <>
              <Waveform
                audioUrl={chapter.audio_url}
                segments={segments}
                onReady={setDuration}
                onTime={setCursor}
                onRegionUpdate={handleRegionUpdate}
                onPlayState={setPlaying}
                controlRef={wsControl}
              />
              <div className="flex flex-wrap gap-2 mt-2.5 items-center">
                <button
                  type="button"
                  onClick={() => skipBy(-5)}
                  title="Reculer 5s (← ou Shift+← pour 1s)"
                  className="rounded border border-border bg-transparent px-3 py-2 hover:bg-panel2"
                >
                  ⏪ -5s
                </button>
                <button
                  type="button"
                  onClick={() => wsControl.current?.playPause()}
                  className="rounded bg-accent px-4 py-2 font-semibold text-black hover:bg-accent2 hover:text-white"
                >
                  {playing ? "⏸ Pause" : "▶ Play"}
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(5)}
                  title="Avancer 5s (→ ou Shift+→ pour 1s)"
                  className="rounded border border-border bg-transparent px-3 py-2 hover:bg-panel2"
                >
                  +5s ⏩
                </button>
                <button
                  type="button"
                  onClick={handleSplit}
                  title="Raccourci: S"
                  className="rounded border border-border bg-transparent px-3 py-2 hover:bg-panel2"
                >
                  ✂ Split ici
                </button>
                <button
                  type="button"
                  onClick={handleSkipIntro}
                  title="Marque [0 → curseur] comme silence à ignorer à l'export"
                  className="rounded border border-border bg-transparent px-3 py-2 hover:bg-panel2"
                >
                  ⤴ Ignorer silence
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="rounded border border-border bg-transparent px-3 py-2 hover:bg-panel2"
                >
                  🗑 Effacer tout
                </button>
                <span className="ml-auto font-mono text-xs text-muted">
                  <span data-testid="current-time">{fmtMs(cursor)}</span>
                  {" / "}
                  <span data-testid="total-time">{fmtMs(duration)}</span>
                </span>
              </div>
            </>
          )}
        </section>

        <section className="lg:col-start-1 lg:row-start-2 flex-1 overflow-y-auto px-3 py-3 md:px-4 min-h-[240px]">
          <h3 className="text-xs uppercase tracking-wider text-muted mb-2.5">
            Segments (<span data-testid="seg-count">{segments.length}</span>)
          </h3>
          {segments.map((seg) => (
            <SegmentRow
              key={seg.idx}
              segment={seg}
              onPlay={handlePlaySegment}
              onTextChange={(t) => handleTextChange(seg.idx, t)}
              onDelete={() => handleDelete(seg.idx)}
            />
          ))}
        </section>

        <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 overflow-y-auto border-t border-border bg-panel p-4 lg:border-t-0 lg:border-l">
          <details open className="lg:block">
            <summary className="cursor-pointer list-none text-xs uppercase tracking-wider text-muted mb-2.5 lg:cursor-default">
              <span className="lg:hidden">▸ </span>Texte complet
            </summary>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed select-text">
              {chapter ? stripVerseNumbers(chapter.text) : "…"}
            </pre>
          </details>
        </aside>
      </div>
    </main>
  );
}
