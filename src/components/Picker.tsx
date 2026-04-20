"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { CatalogEntry } from "@/lib/types";

export function Picker() {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [book, setBook] = useState<string>("");
  const [chapter, setChapter] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; level: "info" | "err" } | null>(null);
  const router = useRouter();

  useEffect(() => {
    api.getCatalog().then((c) => {
      setCatalog(c);
      if (c.length) setBook(c[0].code);
    }).catch((e) => setMsg({ text: `Catalogue indisponible: ${e.message}`, level: "err" }));
  }, []);

  const currentBook = catalog.find((b) => b.code === book);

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
    <div className="mx-auto mt-10 max-w-2xl rounded-xl border border-border bg-panel p-6">
      <h2 className="mt-0 mb-1 text-xl font-semibold">Choisir un sous-chapitre</h2>
      <p className="text-muted text-sm mb-4">
        Sélectionne un livre et un chapitre. Si le chapitre n'a jamais été ouvert, le serveur le
        téléchargera en arrière-plan (3–10 s).
      </p>

      <div className="flex gap-3 my-4">
        <label className="flex-1 flex flex-col gap-1.5">
          <span className="text-sm">Livre</span>
          <select
            aria-label="book"
            value={book}
            onChange={(e) => { setBook(e.target.value); setChapter(1); }}
            className="rounded border border-border bg-panel2 px-2.5 py-2 text-sm"
          >
            {catalog.map((b) => (
              <option key={b.code} value={b.code}>{b.code} — {b.name}</option>
            ))}
          </select>
        </label>
        <label className="flex-1 flex flex-col gap-1.5">
          <span className="text-sm">Chapitre</span>
          <select
            aria-label="chapter"
            value={chapter}
            onChange={(e) => setChapter(parseInt(e.target.value, 10))}
            className="rounded border border-border bg-panel2 px-2.5 py-2 text-sm"
          >
            {Array.from({ length: currentBook?.chapters ?? 0 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!book || loading}
          onClick={openEditor}
          className="rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white disabled:opacity-50"
        >
          {loading ? "…" : "Ouvrir l'éditeur"}
        </button>
        {msg && (
          <span className={msg.level === "err" ? "text-err text-sm" : "text-muted text-sm"}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
