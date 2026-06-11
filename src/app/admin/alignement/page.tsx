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

export default function AlignementPage() {
  const isAdmin = useIsAdmin();
  const [chapters, setChapters] = useState<AlignedChapter[]>([]);
  const [sel, setSel] = useState<string>(""); // "BOOK/CHAP"
  const [chapter, setChapter] = useState<ChapterResponse | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [meanScore, setMeanScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wsControl = useRef<WaveformControl | null>(null);

  useEffect(() => {
    if (isAdmin !== true) return;
    api.getAlignedChapters()
      .then((cs) => {
        setChapters(cs);
        if (cs.length && !sel) setSel(`${cs[0].book}/${cs[0].chapter}`);
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    if (!sel) return;
    const [book, chap] = sel.split("/");
    let alive = true;
    setLoading(true);
    setError(null);
    setChapter(null);
    setSegments([]);
    Promise.all([api.getChapter(book, Number(chap)), api.getAlignment(book, Number(chap))])
      .then(([ch, al]) => {
        if (!alive) return;
        setChapter(ch);
        setSegments(al.segments.map((s) => ({
          idx: s.idx, start_ms: s.start_ms, end_ms: s.end_ms, text: s.text,
        })));
        setScores(Object.fromEntries(al.segments.map((s) => [s.idx, s.score])));
        setMeanScore(al.mean_score);
      })
      .catch((e) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [sel]);

  const onRegionUpdate = useCallback((idx: number, start_ms: number, end_ms: number) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, start_ms, end_ms } : s)));
  }, []);
  const onText = useCallback((idx: number, text: string) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, text } : s)));
  }, []);
  const playSeg = useCallback((s: Segment) => {
    wsControl.current?.playSegment(s.start_ms / 1000, s.end_ms / 1000);
  }, []);

  const inRange = useMemo(
    () => segments.filter((s) => {
      const d = s.end_ms - s.start_ms;
      return d >= 5000 && d <= 15000;
    }).length,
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
          🧪 Alignement automatique <span className="text-muted font-normal">(prototype)</span>
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link href="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3">
            <span aria-hidden>←</span><span>Admin</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-3 py-4 space-y-4 md:px-4 md:py-6">
        <section className="rounded-xl border border-border bg-panel2 p-3 text-sm">
          <p className="m-0">
            <span aria-hidden>🧪</span> Segments <strong>proposés automatiquement</strong> par
            alignement forcé (MMS‑FA) — l&apos;audio et le texte du chapitre sont alignés mot à mot,
            puis regroupés en tranches 5–15 s. <strong>Vérifie et corrige.</strong> Cette page
            n&apos;affecte ni l&apos;éditeur ni les sessions (les retouches ne sont pas sauvegardées).
          </p>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span>Chapitre&nbsp;:</span>
            <select
              aria-label="chapitre"
              value={sel}
              onChange={(e) => setSel(e.target.value)}
              className="min-h-11 rounded border border-border bg-panel2 px-2.5 py-2 text-base sm:text-sm"
            >
              {chapters.map((c) => (
                <option key={`${c.book}/${c.chapter}`} value={`${c.book}/${c.chapter}`}>
                  {c.book} {c.chapter} — {c.n_segments} segments · score {c.mean_score}
                </option>
              ))}
            </select>
          </label>
          {meanScore != null && (
            <span className={`rounded border px-2 py-1 text-xs font-mono ${scoreClass(meanScore)}`}>
              confiance moyenne {meanScore}
            </span>
          )}
          {segments.length > 0 && (
            <span className="text-xs text-muted">
              {segments.length} segments · {inRange}/{segments.length} dans 5–15 s
            </span>
          )}
        </div>

        {error && <p className="text-sm text-err">{error}</p>}
        {loading && <p className="text-sm text-muted">Chargement de l&apos;alignement…</p>}

        {ready && (
          <Waveform
            audioUrl={ready.audio_url}
            segments={segments}
            onReady={() => {}}
            onTime={() => {}}
            onRegionUpdate={onRegionUpdate}
            onPlayState={() => {}}
            controlRef={wsControl}
          />
        )}

        <div className="space-y-2">
          {segments.map((s) => {
            const sc = scores[s.idx] ?? 0;
            return (
              <div
                key={s.idx}
                className="flex flex-wrap items-start gap-2 rounded-md border border-border bg-panel p-2.5 sm:grid sm:grid-cols-[40px_150px_70px_1fr] sm:gap-3"
              >
                <div className="font-mono text-xs text-muted pt-2">#{String(s.idx).padStart(3, "0")}</div>
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => playSeg(s)}
                    className="inline-flex min-h-11 items-center font-mono text-xs text-accent hover:text-accent2 text-left"
                    title="Lire ce segment"
                  >
                    ▶ {fmtMs(s.start_ms)} → {fmtMs(s.end_ms)}
                  </button>
                  <span className="font-mono text-[11px] text-muted">durée {fmtDurationMs(s.end_ms - s.start_ms)}</span>
                </div>
                <div className="pt-1.5">
                  <span className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${scoreClass(sc)}`} title="Confiance d'alignement">
                    {sc.toFixed(2)}
                  </span>
                </div>
                <textarea
                  aria-label={`segment-${s.idx}-text`}
                  value={s.text}
                  onChange={(e) => onText(s.idx, e.target.value)}
                  className="order-last w-full min-h-[48px] resize-y rounded border border-border bg-panel2 px-2 py-1.5 text-base leading-snug font-sans outline-none focus:border-accent sm:order-none sm:text-sm"
                />
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
