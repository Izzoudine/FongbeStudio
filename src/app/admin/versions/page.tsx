"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { relativeTimeFrom } from "@/lib/format";
import type { ChapterVersions } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

function shortEmail(e: string | null): string {
  return e ? e.split("@")[0] : "—";
}

export default function VersionsPage() {
  const isAdmin = useIsAdmin();
  const [groups, setGroups] = useState<ChapterVersions[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // session id being deleted

  const load = useCallback(() => {
    api.getVersions().then(setGroups).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (isAdmin === true) load();
  }, [isAdmin, load]);

  async function remove(book: string, chapter: number, id: string) {
    if (!confirm(`Supprimer définitivement cette version de ${book} ${chapter} ?`)) return;
    setBusy(id);
    setError(null);
    try {
      await api.deleteSession(id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "échec de la suppression");
    } finally {
      setBusy(null);
    }
  }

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
          <span aria-hidden="true">🗂️</span> Versions de chapitres
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
          >
            <span aria-hidden>←</span><span>Admin</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-4 space-y-4 md:py-6">
        <p className="text-sm text-muted">
          Chapitres ayant <strong>plusieurs versions</strong> en mémoire. La version avec le
          plus de segments est en tête (en général celle à garder). La suppression est
          <strong className="text-err"> définitive</strong>.
        </p>

        {error && <p className="text-sm text-err">{error}</p>}
        {!groups && !error && <p className="text-sm text-muted">Chargement…</p>}
        {groups && groups.length === 0 && (
          <p className="text-sm text-muted">Aucun chapitre avec plusieurs versions. 🎉</p>
        )}

        {groups?.map((g) => (
          <section key={`${g.book}-${g.chapter}`} className="rounded-xl border border-border bg-panel p-4">
            <h2 className="mb-2 text-sm font-semibold">
              {g.book} · chapitre {g.chapter}
              <span className="ml-2 text-xs font-normal text-muted">{g.versions.length} versions</span>
            </h2>
            <ul className="flex flex-col gap-2">
              {g.versions.map((v, i) => (
                <li
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-panel2 px-3 py-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono">{shortEmail(v.user_email)}</span>
                      <span className="rounded border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">
                        {v.status}
                      </span>
                      {i === 0 && (
                        <span className="rounded-full border border-ok/40 bg-ok/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ok">
                          + de segments
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-muted">
                      {v.segment_count} segment{v.segment_count > 1 ? "s" : ""}
                      {" · "}
                      {relativeTimeFrom(v.updated_at ?? "")}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={busy === v.id}
                    onClick={() => remove(g.book, g.chapter, v.id)}
                    className="inline-flex min-h-11 items-center rounded border border-err/40 px-3 py-2 text-sm text-err hover:bg-err/10 disabled:opacity-50"
                  >
                    {busy === v.id ? "…" : "Supprimer"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
