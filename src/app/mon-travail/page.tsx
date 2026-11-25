"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtDayLabel } from "@/lib/format";
import type { MyFinished } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

function fmtHours(h: number): string {
  const total = Math.round(h * 60);
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}`;
}

function shortEmail(e: string): string {
  return e.split("@")[0] || e;
}

export default function MyWorkPage() {
  const isAdmin = useIsAdmin();
  const [since, setSince] = useState("");
  const [account, setAccount] = useState("");
  const [data, setData] = useState<MyFinished | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAdmin === null) return;
    setError(null);
    api
      .getMyFinished(since || undefined, isAdmin && account ? account : undefined)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [isAdmin, since, account]);

  return (
    <main className="min-h-[100dvh]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base"><span aria-hidden="true">📋</span> Mon travail</h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
          >
            <span aria-hidden>🏠</span>
            <span>Accueil</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-4 space-y-5 md:py-6">
        <section className="rounded-xl border border-border bg-panel p-4 flex flex-wrap items-end gap-3">
          {isAdmin && data && data.accounts.length > 0 && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs uppercase tracking-wider text-muted">Compte</span>
              <select
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                className="min-h-11 rounded border border-control bg-panel2 px-3 py-2 text-sm"
              >
                <option value="">Moi</option>
                {data.accounts.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-xs uppercase tracking-wider text-muted">Finis depuis le</span>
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
            Chapitres cochés « Fini » dans l&apos;éditeur, classés par jour de cochage (heure du Bénin). Les heures
            ne comptent que les segments qui ont du texte.
          </p>
        </section>

        {error && <p className="text-sm text-err">{error}</p>}
        {!data && !error && <p className="text-sm text-muted">Chargement…</p>}

        {data && (
          <>
            <section className="grid grid-cols-2 gap-3" data-testid="my-totals">
              <div className="rounded-xl border border-accent/40 bg-accent/10 p-4">
                <p className="m-0 text-xs uppercase tracking-wider text-muted">
                  Heures transcrites{data.email && isAdmin && account ? ` · ${shortEmail(data.email)}` : ""}
                </p>
                <p className="m-0 mt-1 text-2xl font-semibold tabular-nums">{fmtHours(data.total_hours)}</p>
              </div>
              <div className="rounded-xl border border-border bg-panel p-4">
                <p className="m-0 text-xs uppercase tracking-wider text-muted">Chapitres finis</p>
                <p className="m-0 mt-1 text-2xl font-semibold tabular-nums">{data.total_chapters}</p>
              </div>
            </section>

            {data.days.length === 0 ? (
              <p className="text-sm text-muted">
                Aucun chapitre coché « Fini » sur cette période. Coche le bouton « Marquer fini » dans l&apos;éditeur
                quand un chapitre est terminé.
              </p>
            ) : (
              data.days.map((d) => (
                <section key={d.day} className="rounded-xl border border-border bg-panel p-4">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <h2 className="m-0 text-sm font-semibold">{fmtDayLabel(d.day)}</h2>
                    <span className="text-sm tabular-nums">
                      <strong>{fmtHours(d.hours)}</strong>
                      <span className="text-muted"> · {d.chapters.length} chapitre{d.chapters.length > 1 ? "s" : ""}</span>
                    </span>
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {d.chapters.map((c) => (
                        <tr key={`${c.book}-${c.chapter}`} className="border-t border-border">
                          <td className="py-1.5 pr-3 font-mono">
                            <Link href={`/editor/${c.session_id}`} className="text-accent hover:underline">
                              {c.book} {c.chapter}
                            </Link>
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-muted">{c.segments} segments</td>
                          <td className="py-1.5 text-right tabular-nums">{fmtHours(c.hours)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ))
            )}
          </>
        )}
      </div>
    </main>
  );
}
