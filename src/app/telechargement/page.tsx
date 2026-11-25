"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { relativeTimeFrom } from "@/lib/format";
import type { BookStatus, CatalogEntry, Testament } from "@/lib/types";
import { UserMenu } from "@/components/UserMenu";
import { useIsAdmin } from "@/hooks/useRole";

export default function DownloadPage() {
  const isAdmin = useIsAdmin();

  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [testament, setTestament] = useState<Testament>("OT");
  const [book, setBook] = useState<string>("");
  const [status, setStatus] = useState<BookStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [clean, setClean] = useState(true);
  const [msg, setMsg] = useState<{ text: string; level: "info" | "ok" | "err" } | null>(null);

  useEffect(() => {
    api.getCatalog().then(setCatalog).catch((e) =>
      setMsg({ text: `Catalogue indisponible: ${e.message}`, level: "err" })
    );
  }, []);

  const books = useMemo(
    () => catalog.filter((b) => b.testament === testament),
    [catalog, testament]
  );

  // Default-select the first book of the testament.
  useEffect(() => {
    if (books.length && !books.some((b) => b.code === book)) {
      setBook(books[0].code);
    }
  }, [books, book]);

  // Fetch the book's segmentation status whenever the selection changes.
  useEffect(() => {
    if (!book) return;
    let alive = true;
    setLoadingStatus(true);
    setStatus(null);
    setMsg(null);
    api.getBookStatus(book)
      .then((s) => { if (alive) setStatus(s); })
      .catch((e) => { if (alive) setMsg({ text: e.message, level: "err" }); })
      .finally(() => { if (alive) setLoadingStatus(false); });
    return () => { alive = false; };
  }, [book]);

  async function runDownload() {
    if (!book) return;
    setDownloading(true);
    setMsg({ text: "Préparation de l'export du livre…", level: "info" });
    try {
      await api.triggerBookExport(book, clean);
      for (let i = 0; i < 600; i++) {
        const s = await api.bookExportStatus(book);
        if (s.status === "ready") {
          setMsg({ text: "Export prêt — téléchargement…", level: "ok" });
          const { url, filename } = await api.downloadBookBundle(book);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          // Refresh the "last export" line.
          api.getBookStatus(book).then(setStatus).catch(() => {});
          return;
        }
        if (s.status === "failed") {
          setMsg({ text: `Export échoué: ${s.error ?? ""}`, level: "err" });
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      setMsg({ text: "Timeout export", level: "err" });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "échec", level: "err" });
    } finally {
      setDownloading(false);
    }
  }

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

  const currentBook = books.find((b) => b.code === book);
  const last = status?.last_export;

  return (
    <main className="min-h-[100dvh]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base">
          <span aria-hidden="true">📥</span> Téléchargement par livre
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

      <div className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-4 md:mt-10 md:p-6">
        <h2 className="mt-0 mb-1 text-lg font-semibold md:text-xl">Exporter un livre complet</h2>
        <p className="text-muted text-sm mb-4">
          Un livre est téléchargeable uniquement quand <strong>tous ses chapitres</strong>
          sont segmentés (chaque chapitre : au moins un segment, aucun texte vide). On prend,
          par chapitre, ta session ayant le plus de segments.
        </p>

        <div role="tablist" className="inline-flex rounded-md border border-border overflow-hidden mb-3">
          {(["OT", "NT"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={testament === t}
              onClick={() => setTestament(t)}
              className={`min-h-11 px-3 py-2 text-sm sm:px-4 ${
                testament === t
                  ? "bg-accent text-black font-semibold"
                  : "bg-transparent text-muted hover:bg-panel2"
              }`}
            >
              {t === "OT" ? (
                <>
                  <span className="sm:hidden">A.T.</span>
                  <span className="hidden sm:inline">Ancien Testament</span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">N.T.</span>
                  <span className="hidden sm:inline">Nouveau Testament</span>
                </>
              )}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm">Livre ({books.length})</span>
          <select
            value={book}
            onChange={(e) => setBook(e.target.value)}
            className="min-h-11 rounded border border-control bg-panel2 px-2.5 py-2.5 text-base sm:text-sm"
          >
            {books.map((b) => (
              <option key={b.code} value={b.code}>{b.code} — {b.name}</option>
            ))}
          </select>
        </label>

        {/* Status block */}
        <div className="mt-4 rounded-md border border-border bg-panel2 p-3" data-testid="book-status">
          {loadingStatus || !status ? (
            <span className="text-sm text-muted">Vérification des chapitres…</span>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">
                  {currentBook?.name ?? status.book}
                </span>
                <span
                  className={`font-mono text-sm ${status.downloadable ? "text-ok" : "text-warn"}`}
                  data-testid="seg-progress"
                >
                  {status.complete_chapters}/{status.total_chapters} chapitres segmentés
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel">
                <div
                  className={`h-full ${status.downloadable ? "bg-ok" : "bg-accent"}`}
                  style={{
                    width: `${status.total_chapters
                      ? (status.complete_chapters / status.total_chapters) * 100
                      : 0}%`,
                  }}
                />
              </div>

              {/* Per-chapter grid: which chapters are done vs missing. */}
              <div className="mt-3">
                <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-ok" /> complet</span>
                  <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-warn" /> incomplet</span>
                  <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm border border-border bg-panel" /> non segmenté</span>
                </div>
                <div className="flex flex-wrap gap-1.5" data-testid="chapter-grid">
                  {status.chapters.map((c) => {
                    const cls = c.complete
                      ? "border-ok/40 bg-ok/10 text-ok"
                      : c.segment_count > 0
                      ? "border-warn/40 bg-warn/10 text-warn"
                      : "border-border bg-panel text-muted";
                    const state = c.complete
                      ? "complet"
                      : c.segment_count > 0
                      ? `${c.segment_count} segment(s), incomplet`
                      : "non segmenté";
                    return (
                      <span
                        key={c.chapter}
                        title={`Chapitre ${c.chapter} — ${state}`}
                        className={`inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded border px-1.5 font-mono text-xs ${cls}`}
                      >
                        {c.chapter}
                      </span>
                    );
                  })}
                </div>
                {(() => {
                  const missing = status.chapters.filter((c) => c.segment_count === 0).map((c) => c.chapter);
                  const partial = status.chapters.filter((c) => c.segment_count > 0 && !c.complete).map((c) => c.chapter);
                  return (
                    <>
                      {missing.length > 0 && (
                        <p className="mt-2 text-xs text-muted" data-testid="missing-chapters">
                          <span className="text-warn">Non segmentés ({missing.length})</span> : {missing.join(", ")}
                        </p>
                      )}
                      {partial.length > 0 && (
                        <p className="mt-1 text-xs text-muted">
                          <span className="text-warn">Incomplets — textes vides ({partial.length})</span> : {partial.join(", ")}
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              {!status.downloadable && (
                <p className="mt-3 text-xs text-warn">
                  Livre incomplet — tous les chapitres doivent être segmentés pour télécharger.
                </p>
              )}
              {last && last.status === "ready" && (
                <p className="mt-2 text-xs text-muted" data-testid="last-export">
                  Dernier téléchargement : {relativeTimeFrom(last.updated_at ?? "")} ·{" "}
                  {last.chapters} chapitre{last.chapters > 1 ? "s" : ""}
                </p>
              )}
            </>
          )}
        </div>

        <label className="mt-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={clean}
            onChange={(e) => setClean(e.target.checked)}
            className="mt-1"
            data-testid="clean-toggle"
          />
          <span>
            Nettoyer le texte
            <span className="block text-xs text-muted">
              Enlève les numéros de versets collés, les nombres entre parenthèses (gloses non
              lues, ex. « (70) ») et les guillemets « “ ” ». L&apos;apostrophe fongbe et les
              numéros de titres sont conservés. N&apos;altère pas les segments — seulement le ZIP.
            </span>
          </span>
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!status?.downloadable || downloading}
            onClick={runDownload}
            className="inline-flex min-h-11 items-center rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white disabled:opacity-50"
          >
            {downloading ? "…" : "⬇ Télécharger le livre (ZIP)"}
          </button>
          {msg && (
            <span
              className={
                msg.level === "err" ? "text-err text-sm" :
                msg.level === "ok" ? "text-ok text-sm" : "text-muted text-sm"
              }
            >
              {msg.text}
            </span>
          )}
        </div>
      </div>
    </main>
  );
}
