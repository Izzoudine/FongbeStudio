"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtDurationMs, fmtMs } from "@/lib/format";
import type { AlignedChapter, ChapterResponse, Segment } from "@/lib/types";
import { Waveform, type WaveformControl } from "@/components/Waveform";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

function scoreClass(score: number): string {
  if (score >= 0.8) return "text-ok border-ok/40 bg-ok/10";
  if (score >= 0.6) return "text-warn border-warn/40 bg-warn/10";
  return "text-err border-err/40 bg-err/10";
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const NUDGE_MS = 200; // ±0.2s per click

export default function AlignementPage() {
  const isAdmin = useIsAdmin();
  const [chapters, setChapters] = useState<AlignedChapter[]>([]);
  const [sel, setSel] = useState<string>("");
  const [chapter, setChapter] = useState<ChapterResponse | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [meanScore, setMeanScore] = useState<number | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wsControl = useRef<WaveformControl | null>(null);

  useEffect(() => {
    if (isAdmin !== true) return;
    api.getAlignedChapters()
      .then((cs) => { setChapters(cs); if (cs.length && !sel) setSel(`${cs[0].book}/${cs[0].chapter}`); })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    if (!sel) return;
    const [book, chap] = sel.split("/");
    let alive = true;
    setLoading(true); setError(null); setChapter(null); setSegments([]); setActiveIdx(null);
    Promise.all([api.getChapter(book, Number(chap)), api.getAlignment(book, Number(chap))])
      .then(([ch, al]) => {
        if (!alive) return;
        setChapter(ch);
        setSegments(al.segments.map((s) => ({ idx: s.idx, start_ms: s.start_ms, end_ms: s.end_ms, text: s.text })));
        setScores(Object.fromEntries(al.segments.map((s) => [s.idx, s.score])));
        setMeanScore(al.mean_score);
      })
      .catch((e) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [sel]);

  const onRegionUpdate = useCallback((idx: number, start_ms: number, end_ms: number) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, start_ms, end_ms } : s)));
    setActiveIdx(idx);
  }, []);

  const onText = useCallback((idx: number, text: string) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, text } : s)));
  }, []);

  const select = useCallback((idx: number) => {
    setActiveIdx(idx);
    setSegments((prev) => {
      const s = prev.find((x) => x.idx === idx);
      if (s) wsControl.current?.setTime(s.start_ms / 1000);
      return prev;
    });
  }, []);

  const playSeg = useCallback((s: Segment) => {
    setActiveIdx(s.idx);
    wsControl.current?.playSegment(s.start_ms / 1000, s.end_ms / 1000);
  }, []);

  // Resize a segment's audio window by nudging one edge (clamped, min 1s).
  const nudge = useCallback((idx: number, edge: "start" | "end", delta: number) => {
    setSegments((prev) => prev.map((s) => {
      if (s.idx !== idx) return s;
      const hi = durationMs > 0 ? durationMs : s.end_ms + Math.max(delta, 0);
      if (edge === "start") return { ...s, start_ms: clamp(s.start_ms + delta, 0, s.end_ms - 1000) };
      return { ...s, end_ms: clamp(s.end_ms + delta, s.start_ms + 1000, hi) };
    }));
    setActiveIdx(idx);
  }, [durationMs]);

  const inRange = useMemo(
    () => segments.filter((s) => { const d = s.end_ms - s.start_ms; return d >= 5000 && d <= 15000; }).length,
    [segments]
  );
  const ready = chapter && chapter.status === "ready" ? chapter : null;

  if (isAdmin === null) {
    return <main className="min-h-[100dvh] flex items-center justify-center p-4 text-muted">Chargement…</main>;
  }
  if (!isAdmin) {
    return (
      <main className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-sm text-muted">Page réservée aux administrateurs.</p>
        <Link href="/" className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 text-sm hover:bg-panel2">← Accueil</Link>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base">
          <span aria-hidden="true">🧪</span> Alignement automatique <span className="text-muted font-normal">(prototype)</span>
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link href="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3">
            <span aria-hidden>←</span><span>Admin</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="px-3 py-3 md:px-4">
        <section className="mb-3 rounded-xl border border-border bg-panel2 p-3 text-sm">
          <p className="m-0">
            <span aria-hidden>🧪</span> Segments <strong>proposés automatiquement</strong> (alignement forcé).
            Clique un segment pour voir sa portion <strong>surlignée dans le texte à droite</strong>, corrige le
            texte si besoin, et <strong>redimensionne l&apos;audio</strong> (glisse les bords sur la forme d&apos;onde
            ou les boutons ±0,2 s). Les retouches ne sont pas sauvegardées — c&apos;est un prototype.
          </p>
        </section>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span>Chapitre&nbsp;:</span>
            <select aria-label="chapitre" value={sel} onChange={(e) => setSel(e.target.value)}
              className="min-h-11 rounded border border-control bg-panel2 px-2.5 py-2 text-base sm:text-sm">
              {chapters.map((c) => (
                <option key={`${c.book}/${c.chapter}`} value={`${c.book}/${c.chapter}`}>
                  {c.book} {c.chapter} — {c.n_segments} segments · score {c.mean_score}
                </option>
              ))}
            </select>
          </label>
          {meanScore != null && (
            <span className={`rounded border px-2 py-1 text-xs font-mono ${scoreClass(meanScore)}`}>confiance moyenne {meanScore}</span>
          )}
          {segments.length > 0 && (
            <span className="text-xs text-muted">{segments.length} segments · {inRange}/{segments.length} dans 5–15 s</span>
          )}
        </div>

        {error && <p className="text-sm text-err">{error}</p>}
        {loading && <p className="text-sm text-muted">Chargement de l&apos;alignement…</p>}

        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_360px] lg:items-start">
          <div className="min-w-0 space-y-3">
            {ready && (
              <Waveform
                audioUrl={ready.audio_url}
                segments={segments}
                onReady={setDurationMs}
                onTime={() => {}}
                onRegionUpdate={onRegionUpdate}
                onPlayState={() => {}}
                controlRef={wsControl}
              />
            )}

            <div className="space-y-2">
              {segments.map((s) => {
                const sc = scores[s.idx] ?? 0;
                const dur = s.end_ms - s.start_ms;
                const outOfRange = dur < 5000 || dur > 15000;
                const active = s.idx === activeIdx;
                return (
                  <div
                    key={s.idx}
                    onClick={() => select(s.idx)}
                    className={`rounded-md border bg-panel p-2.5 cursor-pointer ${active ? "border-accent ring-1 ring-accent/40" : "border-border"}`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">#{String(s.idx).padStart(3, "0")}</span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); playSeg(s); }}
                        className="inline-flex min-h-9 items-center font-mono text-xs text-accent hover:text-accent2"
                        title="Lire ce segment">
                        ▶ {fmtMs(s.start_ms)} → {fmtMs(s.end_ms)}
                      </button>
                      <span className={`font-mono text-[11px] ${outOfRange ? "text-warn" : "text-muted"}`} title={outOfRange ? "Hors 5–15 s" : undefined}>
                        durée {fmtDurationMs(dur)}{outOfRange ? " ⚠" : ""}
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${scoreClass(sc)}`} title="Confiance">{sc.toFixed(2)}</span>
                    </div>

                    {/* Resize controls */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]" onClick={(e) => e.stopPropagation()}>
                      <span className="text-muted">début</span>
                      <button type="button" onClick={() => nudge(s.idx, "start", -NUDGE_MS)} className="h-7 w-7 rounded border border-border hover:bg-panel2" title="Début −0,2 s (étend)">−</button>
                      <button type="button" onClick={() => nudge(s.idx, "start", NUDGE_MS)} className="h-7 w-7 rounded border border-border hover:bg-panel2" title="Début +0,2 s (rogne)">+</button>
                      <span className="ml-2 text-muted">fin</span>
                      <button type="button" onClick={() => nudge(s.idx, "end", -NUDGE_MS)} className="h-7 w-7 rounded border border-border hover:bg-panel2" title="Fin −0,2 s (rogne)">−</button>
                      <button type="button" onClick={() => nudge(s.idx, "end", NUDGE_MS)} className="h-7 w-7 rounded border border-border hover:bg-panel2" title="Fin +0,2 s (étend)">+</button>
                    </div>

                    <textarea
                      aria-label={`Texte du segment ${s.idx}`}
                      value={s.text}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onText(s.idx, e.target.value)}
                      className="mt-1.5 w-full min-h-[44px] resize-y rounded border border-control bg-panel2 px-2 py-1.5 text-base leading-snug font-sans outline-none focus:border-accent sm:text-sm"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: chapter text, active segment highlighted */}
          <aside className="rounded-xl border border-border bg-panel p-3 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            <h2 className="mb-2 text-xs uppercase tracking-wider text-muted">Texte du chapitre</h2>
            <p className="leading-relaxed text-sm">
              {segments.map((s) => {
                const active = s.idx === activeIdx;
                return (
                  <span
                    key={s.idx}
                    onClick={() => select(s.idx)}
                    className={`cursor-pointer rounded px-0.5 ${active ? "bg-accent/30 text-white" : "hover:bg-panel2"}`}
                    title={`Segment #${s.idx}`}
                  >
                    {s.text}{" "}
                  </span>
                );
              })}
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
