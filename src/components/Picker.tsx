"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { relativeTimeFrom } from "@/lib/format";
import type { CatalogEntry, FinishedChapter, Testament } from "@/lib/types";

export function Picker() {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [testament, setTestament] = useState<Testament>("OT");
  const [book, setBook] = useState<string>("");
  const [chapter, setChapter] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; level: "info" | "err" } | null>(null);
  const router = useRouter();
  // Chapters already marked finished by any account (key "BOOK_N").
  const [finished, setFinished] = useState<Map<string, FinishedChapter>>(new Map());
  useEffect(() => {
    api
      .getFinishedChapters()
      .then((list) => setFinished(new Map(list.map((f) => [`${f.book}_${f.chapter}`, f]))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    api.getCatalog().then((c) => {
      setCatalog(c);
    }).catch((e) => setMsg({ text: `Catalogue indisponible: ${e.message}`, level: "err" }));
  }, []);

  const filteredBooks = useMemo(
    () => catalog.filter((b) => b.testament === testament),
    [catalog, testament],
  );

  useEffect(() => {
    if (filteredBooks.length === 0) return;
    if (!filteredBooks.some((b) => b.code === book)) {
      setBook(filteredBooks[0].code);
      setChapter(1);
    }
  }, [filteredBooks, book]);

  const currentBook = filteredBooks.find((b) => b.code === book);
  const done = book ? finished.get(`${book}_${chapter}`) : undefined;
  // Finished by someone else → no duplicate work, for every account.
  // In progress elsewhere → shown as a warning only (an abandoned chapter
  // must not stay locked forever).
  const blocked = Boolean(done && done.state === "finished" && !done.mine);

  async function openEditor() {
    if (!book || !chapter) return;
    setLoading(true);
    setMsg({ text: "Préparation du chapitre…", level: "info" });

    try {
      await api.getChapter(book, chapter);
      for (let i = 0; i < 60; i++) {
        const s = await api.getChapterStatus(book, chapter);
        if (s.status === "ready") break;
        if (s.status === "failed") {
          setMsg({ text: `Erreur: ${s.error ?? "inconnue"}`, level: "err" });
          setLoading(false);
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      const sess = await api.createSession(book, chapter);
      router.push(`/editor/${sess.id}`);
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "échec", level: "err" });
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-4 md:mt-10 md:p-6">
      <h2 className="mt-0 mb-1 text-lg font-semibold md:text-xl">Choisir un sous-chapitre</h2>
      <p className="text-muted text-sm mb-4">
        Sélectionne un livre et un chapitre. Si le chapitre n'a jamais été ouvert, le serveur le
        téléchargera en arrière-plan (3–10 s).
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

      <div className="flex flex-col gap-3 my-4 sm:flex-row">
        <label className="flex-1 flex flex-col gap-1.5 min-w-0">
          <span className="text-sm">Livre ({filteredBooks.length})</span>
          <select
            aria-label="book"
            value={book}
            onChange={(e) => { setBook(e.target.value); setChapter(1); }}
            className="min-h-11 rounded border border-border bg-panel2 px-2.5 py-2.5 text-base sm:text-sm"
          >
            {filteredBooks.map((b) => (
              <option key={b.code} value={b.code}>{b.code} — {b.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 sm:w-32">
          <span className="text-sm">Chapitre</span>
          <select
            aria-label="chapter"
            value={chapter}
            onChange={(e) => setChapter(parseInt(e.target.value, 10))}
            className="min-h-11 rounded border border-border bg-panel2 px-2.5 py-2.5 text-base sm:text-sm"
          >
            {Array.from({ length: currentBook?.chapters ?? 0 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {(() => {
                  const f = finished.get(`${book}_${n}`);
                  if (!f) return n;
                  return f.state === "finished" ? `${n} ✅` : `${n} 🟡`;
                })()}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!book || loading || blocked}
          onClick={openEditor}
          className="inline-flex min-h-11 items-center rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white disabled:opacity-50"
        >
          {loading ? "…" : "Ouvrir l'éditeur"}
        </button>
        {done && !msg && (
          <span className={blocked || done.state === "in_progress" ? "text-warn text-sm" : "text-muted text-sm"} data-testid="finished-note">
            {done.state === "in_progress"
              ? `🟡 En cours chez ${done.by} (activité ${relativeTimeFrom(done.updated_at)}) — mieux vaut en choisir un autre.`
              : `✅ ${done.mine ? "Tu as déjà fini ce chapitre." : `Déjà fini par ${done.by} — choisis un autre chapitre.`}`}
          </span>
        )}
        {msg && (
          <span className={msg.level === "err" ? "text-err text-sm" : "text-muted text-sm"}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
