"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtDateTimeWAT, fmtDayLabel } from "@/lib/format";
import type { Competition } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { CompetitionChart, type ChartPlayer } from "@/components/CompetitionChart";
import { useIsAdmin } from "@/hooks/useRole";

function shortEmail(e: string): string {
  return e.split("@")[0] || e;
}

const MEDALS = ["🥇", "🥈", "🥉"];
// Stable colour per competitor (assigned by sorted email, not by rank, so a
// player keeps the same colour even after overtaking the other).
const PLAYER_COLORS = ["#f59e0b", "#3b82f6", "#10b981", "#ef4444"];

export default function CompetitionPage() {
  const isAdmin = useIsAdmin();
  const [data, setData] = useState<Competition | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAdmin !== true) return;
    api.getCompetition().then(setData).catch((e) => setError(e.message));
  }, [isAdmin]);

  // Merge frozen baseline + live totals into a ranked scoreboard by progress.
  const ranking = useMemo(() => {
    if (!data) return [];
    const base = new Map(data.baseline.map((b) => [b.user_email, b.segments]));
    const cur = new Map(data.current.map((c) => [c.user_email, c.total_segments]));
    const emails = new Set<string>([...base.keys(), ...cur.keys()]);
    return [...emails]
      .map((email) => {
        const start = base.get(email) ?? 0;
        const now = cur.get(email) ?? 0;
        return { email, start, now, progress: now - start };
      })
      .sort((a, b) => b.progress - a.progress || b.now - a.now);
  }, [data]);

  // Competitors with a stable colour, for the chart legend + bars.
  const players = useMemo<ChartPlayer[]>(() => {
    if (!data) return [];
    const emails = [
      ...new Set([
        ...data.baseline.map((b) => b.user_email),
        ...data.current.map((c) => c.user_email),
      ]),
    ].sort();
    return emails.map((email, i) => ({
      email,
      label: shortEmail(email),
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
    }));
  }, [data]);

  // Backend sends days newest-first; the chart reads left→right chronological.
  const chartDays = useMemo(() => (data ? [...data.days].reverse() : []), [data]);

  // Leader of the RACE = most progress since kickoff; gap = progress lead.
  // (`ranking` is already sorted by progress desc.)
  const leader = useMemo(() => {
    if (ranking.length === 0) return null;
    const gap = ranking.length > 1 ? ranking[0].progress - ranking[1].progress : ranking[0].progress;
    return { ...ranking[0], gap };
  }, [ranking]);

  if (isAdmin === null) {
    return (
      <main className="min-h-[100dvh] flex items-center justify-center p-4 text-muted">
        Chargement…
      </main>
    );
  }
  if (!isAdmin) {
    return (
      <main className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-sm text-muted">Page réservée aux administrateurs.</p>
        <Link href="/" className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 text-sm hover:bg-panel2">
          ← Accueil
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base">
          <span aria-hidden="true">🏆</span> Compétition
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
            aria-label="Retour à l'espace admin"
          >
            <span aria-hidden>←</span>
            <span>Admin</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-4 space-y-5 md:py-6">
        {error && <p className="text-sm text-err">{error}</p>}
        {!data && !error && <p className="text-sm text-muted">Chargement du classement…</p>}

        {data && (
          <>
            {/* Not started yet — countdown banner */}
            {!data.started && (
              <section
                className="rounded-xl border border-border bg-panel2 p-4"
                data-testid="not-started-banner"
              >
                <p className="m-0 text-sm">
                  <span className="text-lg" aria-hidden>🏁</span>{" "}
                  La compétition démarre le{" "}
                  <strong>{fmtDayLabel(data.start_day)}</strong> à 00:00 (WAT). Le classement
                  ci-dessous est l&apos;état actuel — le point de départ sera figé à ce moment-là.
                </p>
              </section>
            )}

            {/* Who's on top — headline banner (once started) */}
            {data.started && leader && (
              <section
                className="rounded-xl border border-accent/40 bg-accent/10 p-4"
                data-testid="leader-banner"
              >
                <p className="m-0 text-sm">
                  <span className="text-lg" aria-hidden>🥇</span>{" "}
                  <strong className="font-mono">{shortEmail(leader.email)}</strong> est en tête avec{" "}
                  <strong className="tabular-nums">{leader.now}</strong> segments
                  {leader.progress > 0 && (
                    <> <span className="text-ok">(+{leader.progress} depuis le départ)</span></>
                  )}
                  {leader.gap > 0 && (
                    <span className="text-muted"> · {leader.gap} segment{leader.gap > 1 ? "s" : ""} d&apos;avance</span>
                  )}
                  .
                </p>
              </section>
            )}

            {/* Comparison chart: segments per day, side by side */}
            <section className="rounded-xl border border-border bg-panel p-4" data-testid="chart-section">
              <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">
                Segments par jour (WAT)
              </h2>
              <CompetitionChart days={chartDays} players={players} />
            </section>

            {/* Live scoreboard: progress since kickoff */}
            <section className="rounded-xl border border-border bg-panel p-4" data-testid="scoreboard">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-xs uppercase tracking-wider text-muted">Classement</h2>
                {data.kickoff && (
                  <span className="text-xs text-muted" data-testid="kickoff">
                    Point de départ : {fmtDateTimeWAT(data.kickoff)} (WAT)
                  </span>
                )}
              </div>
              <p className="mb-3 text-xs text-muted">
                {data.started
                  ? "Progrès = segments actuels − segments au point de départ."
                  : `Aperçu des totaux actuels. La course commence le ${fmtDayLabel(data.start_day)}.`}
              </p>
              {ranking.length === 0 ? (
                <p className="text-sm text-muted">Aucun transcripteur.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                  <table className="w-full text-sm min-w-[420px]">
                    <thead>
                      <tr className="text-muted text-xs uppercase">
                        <th className="text-left font-normal py-1.5 pr-3">Transcripteur</th>
                        <th className="text-right font-normal py-1.5 pr-3">Départ</th>
                        <th className="text-right font-normal py-1.5 pr-3">Actuel</th>
                        <th className="text-right font-normal py-1.5">Progrès</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranking.map((r, i) => {
                        const isLeader = data.started && i === 0 && r.progress > 0;
                        return (
                          <tr
                            key={r.email}
                            className={`border-t border-border ${isLeader ? "bg-accent/10" : ""}`}
                          >
                            <td className="py-2 pr-3 font-mono">
                              <span className="mr-1.5" aria-hidden>{data.started ? (MEDALS[i] ?? "•") : "•"}</span>
                              {shortEmail(r.email)}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums text-muted">
                              {data.started ? r.start : "—"}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums font-semibold">{r.now}</td>
                            <td className={`py-2 text-right tabular-nums font-semibold ${data.started && r.progress > 0 ? "text-ok" : "text-muted"}`}>
                              {data.started ? (r.progress > 0 ? `+${r.progress}` : r.progress) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Per-day breakdown (WAT calendar days) */}
            <section className="rounded-xl border border-border bg-panel p-4" data-testid="daily">
              <h2 className="mb-1 text-xs uppercase tracking-wider text-muted">Par jour (WAT)</h2>
              <p className="mb-3 text-xs text-muted">
                Chaque journée court de 00:00 à 24:00 heure du Bénin. Le meneur du jour est surligné.
              </p>
              {data.days.length === 0 ? (
                <p className="text-sm text-muted">Pas encore d&apos;activité enregistrée.</p>
              ) : (
                <div className="space-y-4">
                  {data.days.map((d) => {
                    const top = d.transcribers.find((t) => t.segments > 0)?.user_email;
                    return (
                      <div key={d.day}>
                        <h3 className="mb-1.5 text-sm font-semibold">{fmtDayLabel(d.day)}</h3>
                        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                          <table className="w-full text-sm min-w-[360px]">
                            <thead>
                              <tr className="text-muted text-xs uppercase">
                                <th className="text-left font-normal py-1 pr-3">Transcripteur</th>
                                <th className="text-right font-normal py-1 pr-3">Segments</th>
                                <th className="text-right font-normal py-1 pr-3">Chapitres</th>
                                <th className="text-right font-normal py-1">Livres</th>
                              </tr>
                            </thead>
                            <tbody>
                              {d.transcribers.map((t) => (
                                <tr
                                  key={t.user_email}
                                  className={`border-t border-border ${t.user_email === top ? "bg-accent/10" : ""}`}
                                >
                                  <td className="py-1 pr-3 font-mono">
                                    {t.user_email === top && <span className="mr-1" aria-hidden>👑</span>}
                                    {shortEmail(t.user_email)}
                                  </td>
                                  <td className="py-1 pr-3 text-right tabular-nums font-semibold">{t.segments}</td>
                                  <td className="py-1 pr-3 text-right tabular-nums">{t.chapters}</td>
                                  <td className="py-1 text-right tabular-nums">{t.books}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
