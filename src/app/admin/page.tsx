"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtDateTimeWAT, fmtDayLabel } from "@/lib/format";
import type { AdminActivity } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

function shortEmail(e: string): string {
  return e.split("@")[0] || e;
}

export default function AdminPage() {
  const isAdmin = useIsAdmin();
  const [data, setData] = useState<AdminActivity | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAdmin !== true) return;
    api.getAdminActivity().then(setData).catch((e) => setError(e.message));
  }, [isAdmin]);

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
          <span aria-hidden="true">🛠️</span> Espace admin
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
            aria-label="Retour au tableau de bord"
          >
            <span aria-hidden>🏠</span>
            <span>Accueil</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-4 space-y-5 md:py-6">
        {/* Competition shortcut */}
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold"><span aria-hidden="true">🏆</span> Compétition</h2>
            <p className="mt-1 text-sm text-muted">Classement des transcripteurs depuis le point de départ + suivi par jour.</p>
          </div>
          <Link
            href="/admin/competition"
            className="inline-flex min-h-11 items-center rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white"
          >
            Ouvrir →
          </Link>
        </section>

        {/* Progress shortcut */}
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold"><span aria-hidden="true">⏱️</span> Avancement</h2>
            <p className="mt-1 text-sm text-muted">Heures transcrites des chapitres finis, tous comptes, depuis une date.</p>
          </div>
          <Link
            href="/admin/avancement"
            className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2.5 text-sm font-semibold hover:bg-panel2"
          >
            Ouvrir →
          </Link>
        </section>

        {/* Alignment prototype shortcut */}
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold"><span aria-hidden="true">🧪</span> Alignement auto <span className="text-muted text-xs font-normal">(prototype)</span></h2>
            <p className="mt-1 text-sm text-muted">Segments proposés automatiquement (alignement forcé) à vérifier — n&apos;affecte pas l&apos;éditeur.</p>
          </div>
          <Link
            href="/admin/alignement"
            className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2.5 text-sm font-semibold hover:bg-panel2"
          >
            Ouvrir →
          </Link>
        </section>

        {/* Download shortcut */}
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold"><span aria-hidden="true">📥</span> Téléchargement par livre</h2>
            <p className="mt-1 text-sm text-muted">Exporter un livre complet (tous les transcripteurs agrégés).</p>
          </div>
          <Link
            href="/telechargement"
            className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2.5 text-sm font-semibold hover:bg-panel2"
          >
            Ouvrir →
          </Link>
        </section>

        {/* Versions management shortcut */}
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold"><span aria-hidden="true">🗂️</span> Versions de chapitres</h2>
            <p className="mt-1 text-sm text-muted">Voir et supprimer les chapitres ayant plusieurs versions.</p>
          </div>
          <Link
            href="/admin/versions"
            className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2.5 text-sm font-semibold hover:bg-panel2"
          >
            Ouvrir →
          </Link>
        </section>

        {error && <p className="text-sm text-err">{error}</p>}
        {!data && !error && <p className="text-sm text-muted">Chargement de l&apos;activité…</p>}

        {data && (
          <>
            {/* Per-transcriber totals */}
            <section className="rounded-xl border border-border bg-panel p-4" data-testid="totals">
              <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">
                Total par transcripteur
              </h2>
              {data.transcribers.length === 0 ? (
                <p className="text-sm text-muted">Aucune activité.</p>
              ) : (
                <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                  <table className="w-full text-sm min-w-[420px]">
                    <thead>
                      <tr className="text-muted text-xs uppercase">
                        <th className="text-left font-normal py-1.5 pr-3">Transcripteur</th>
                        <th className="text-right font-normal py-1.5 pr-3">Segments</th>
                        <th className="text-right font-normal py-1.5 pr-3">Chapitres</th>
                        <th className="text-right font-normal py-1.5 pr-3">Livres</th>
                        <th className="text-right font-normal py-1.5">Dernière activité (WAT)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.transcribers.map((t) => (
                        <tr key={t.user_email} className="border-t border-border">
                          <td className="py-1.5 pr-3 font-mono">{shortEmail(t.user_email)}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums font-semibold">{t.total_segments}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{t.chapters}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{t.books}</td>
                          <td className="py-1.5 text-right text-muted text-xs tabular-nums">
                            {t.last_active ? fmtDateTimeWAT(t.last_active) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Daily breakdown */}
            <section className="rounded-xl border border-border bg-panel p-4" data-testid="daily">
              <h2 className="mb-1 text-xs uppercase tracking-wider text-muted">Par jour</h2>
              <p className="mb-3 text-xs text-muted">
                Jours en heure du Bénin (WAT). Suivi démarré au déploiement — pas d&apos;historique antérieur.
              </p>
              {data.days.length === 0 ? (
                <p className="text-sm text-muted">Pas encore d&apos;activité enregistrée.</p>
              ) : (
                <div className="space-y-4">
                  {data.days.map((d) => (
                    <div key={d.day}>
                      <h3 className="mb-1.5 font-mono text-sm font-semibold">{fmtDayLabel(d.day)}</h3>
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
                              <tr key={t.user_email} className="border-t border-border">
                                <td className="py-1 pr-3 font-mono">{shortEmail(t.user_email)}</td>
                                <td className="py-1 pr-3 text-right tabular-nums">{t.segments}</td>
                                <td className="py-1 pr-3 text-right tabular-nums">{t.chapters}</td>
                                <td className="py-1 text-right tabular-nums">{t.books}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
