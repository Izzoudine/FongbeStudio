"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtDayLabel } from "@/lib/format";
import type { Progress } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

function shortEmail(e: string): string {
  return e.split("@")[0] || e;
}

function fmtHours(h: number): string {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${hh} h ${String(mm).padStart(2, "0")}`;
}

export default function ProgressPage() {
  const isAdmin = useIsAdmin();
  const [since, setSince] = useState("");
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAdmin !== true) return;
    setLoading(true);
    setError(null);
    api
      .getProgress(since || undefined)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [isAdmin, since]);

  if (isAdmin === null) {
    return (
      <main className="min-h-[100dvh] flex items-center justify-center p-4 text-muted">Chargement…</main>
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
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base"><span aria-hidden="true">⏱️</span> Avancement</h1>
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
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-xs uppercase tracking-wider text-muted">Chapitres finis depuis le</span>
            <input
              type="date"
              value={since}
              onChange={(e) => setSince(e.target.value)}
              className="min-h-11 rounded border border-control bg-panel2 px-3 py-2 text-sm"
            />
          </label>
          {since && (
            <button
              type="button"
              onClick={() => setSince("")}
              className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
            >
              Depuis le début
            </button>
          )}
          <p className="m-0 w-full text-xs text-muted">
            Seuls les chapitres cochés « Fini » dans l&apos;éditeur comptent, à la date où ils ont été cochés
            (heure du Bénin). Les heures ne comptent que les segments qui ont du texte.
          </p>
        </section>

        {error && <p className="text-sm text-err">{error}</p>}
        {loading && !data && <p className="text-sm text-muted">Chargement…</p>}

        {data && (
          <>
            <section className="grid grid-cols-2 gap-3" data-testid="totals">
              <div className="rounded-xl border border-accent/40 bg-accent/10 p-4">
                <p className="m-0 text-xs uppercase tracking-wider text-muted">Heures transcrites</p>
                <p className="m-0 mt-1 text-2xl font-semibold tabular-nums">{fmtHours(data.total_hours)}</p>
              </div>
              <div className="rounded-xl border border-border bg-panel p-4">
                <p className="m-0 text-xs uppercase tracking-wider text-muted">Chapitres finis</p>
                <p className="m-0 mt-1 text-2xl font-semibold tabular-nums">{data.total_chapters}</p>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-panel p-4">
              <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">Par transcripteur</h2>
              {data.users.length === 0 ? (
                <p className="text-sm text-muted">Aucun chapitre fini sur cette période.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                  <table className="w-full text-sm min-w-[360px]">
                    <thead>
                      <tr className="text-muted text-xs uppercase">
                        <th className="text-left font-normal py-1.5 pr-3">Transcripteur</th>
                        <th className="text-right font-normal py-1.5 pr-3">Heures</th>
                        <th className="text-right font-normal py-1.5 pr-3">Chapitres</th>
                        <th className="text-right font-normal py-1.5">Segments</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.users.map((u) => (
                        <tr key={u.user_email} className="border-t border-border">
                          <td className="py-2 pr-3 font-mono">{shortEmail(u.user_email)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums font-semibold">{fmtHours(u.hours)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{u.chapters}</td>
                          <td className="py-2 text-right tabular-nums">{u.segments}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-panel p-4">
              <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">Par jour (heure du Bénin)</h2>
              {data.days.length === 0 ? (
                <p className="text-sm text-muted">Rien sur cette période.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-muted text-xs uppercase">
                      <th className="text-left font-normal py-1.5 pr-3">Jour</th>
                      <th className="text-right font-normal py-1.5 pr-3">Heures</th>
                      <th className="text-right font-normal py-1.5">Chapitres</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.days.map((d) => (
                      <tr key={d.day} className="border-t border-border">
                        <td className="py-1.5 pr-3">{fmtDayLabel(d.day)}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums font-semibold">{fmtHours(d.hours)}</td>
                        <td className="py-1.5 text-right tabular-nums">{d.chapters}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <details className="rounded-xl border border-border bg-panel p-4">
              <summary className="cursor-pointer text-xs uppercase tracking-wider text-muted">
                Détail des {data.total_chapters} chapitres
              </summary>
              <div className="-mx-4 mt-3 overflow-x-auto px-4 md:mx-0 md:px-0">
                <table className="w-full text-sm min-w-[420px]">
                  <thead>
                    <tr className="text-muted text-xs uppercase">
                      <th className="text-left font-normal py-1 pr-3">Chapitre</th>
                      <th className="text-left font-normal py-1 pr-3">Transcripteur</th>
                      <th className="text-left font-normal py-1 pr-3">Fini le</th>
                      <th className="text-right font-normal py-1">Durée</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.chapters.map((c) => (
                      <tr key={`${c.book}-${c.chapter}`} className="border-t border-border">
                        <td className="py-1 pr-3 font-mono">{c.book} {c.chapter}</td>
                        <td className="py-1 pr-3 font-mono">{shortEmail(c.user_email)}</td>
                        <td className="py-1 pr-3">{c.day}</td>
                        <td className="py-1 text-right tabular-nums">{fmtHours(c.hours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </div>
    </main>
  );
}
