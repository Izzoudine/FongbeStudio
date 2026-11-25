"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type {
  AnalysisResponse,
  Testament,
  TestamentAnalysis,
  TranslationDiffReport,
  VocabularyReport,
  WarmStatus,
} from "@/lib/types";

function TranslationDiffPanel({ testament }: { testament: Testament }) {
  const [data, setData] = useState<TranslationDiffReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api.getTranslationDiff(testament)
      .then((d) => { if (alive) { setData(d); setLoading(false); } })
      .catch((e) => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [testament]);

  if (loading && !data) return <p className="text-sm text-muted">Calcul du diff…</p>;
  if (error) return <p className="text-sm text-err">{error}</p>;
  if (!data) return null;

  if (data.hint) {
    return (
      <p className="text-sm text-warn">{data.hint}</p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="text-xs text-muted">
        Comparé sur {data.books_compared.length} livre(s), {" "}
        {data.books_compared.reduce((s, b) => s + b.compared_chapters, 0)} chapitre(s)
        présent(s) dans les deux sources.
      </div>

      <section>
        <h3 className="text-xs uppercase text-muted mb-2">
          Conflits de lemme — même mot, orthographes différentes entre les 2 sources
        </h3>
        <p className="text-xs text-muted mb-3">
          Le signal le plus fiable. Si deux équipes de traducteurs indépendantes écrivent
          un mot différemment, il y a ambiguïté réelle. Souvent une variation tonale légitime,
          parfois une faute systématique.
          Affichés {data.lemma_conflicts.length}/{data.lemma_conflicts_total}.
        </p>
        {data.lemma_conflicts.length === 0 ? (
          <p className="text-sm text-muted">Aucun conflit détecté.</p>
        ) : (
          <div className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="text-muted text-xs uppercase">
                  <th className="text-left font-normal py-1.5 pr-3">Lemme</th>
                  <th className="text-left font-normal py-1.5 pr-3">bible.com</th>
                  <th className="text-left font-normal py-1.5">JW.org</th>
                </tr>
              </thead>
              <tbody>
                {data.lemma_conflicts.map((c) => (
                  <tr key={c.lemma} className="border-t border-border align-top">
                    <td className="py-1.5 pr-3 font-mono text-muted">{c.lemma}</td>
                    <td className="py-1.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {c.bible_variants.map((w) => (
                          <span key={w} className="rounded border border-border bg-panel2 px-1.5 py-0.5 font-mono text-xs">
                            {w}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-1.5">
                      <div className="flex flex-wrap gap-1">
                        {c.jw_variants.map((w) => (
                          <span key={w} className="rounded border border-accent/40 bg-accent/5 px-1.5 py-0.5 font-mono text-xs">
                            {w}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-xs uppercase text-muted mb-2">
            Dans bible.com, absent de JW.org — {data.bible_only_total.toLocaleString("fr-FR")}
          </h3>
          <p className="text-xs text-muted mb-2">Top 200 par fréquence.</p>
          <div className="flex flex-wrap gap-1 font-mono text-xs">
            {data.bible_only.map(([w, n]) => (
              <span key={w} className="rounded border border-border bg-panel2 px-1.5 py-0.5">
                {w} <span className="text-muted">× {n}</span>
              </span>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-xs uppercase text-muted mb-2">
            Dans JW.org, absent de bible.com — {data.jw_only_total.toLocaleString("fr-FR")}
          </h3>
          <p className="text-xs text-muted mb-2">Top 200 par fréquence.</p>
          <div className="flex flex-wrap gap-1 font-mono text-xs">
            {data.jw_only.map(([w, n]) => (
              <span key={w} className="rounded border border-accent/40 bg-accent/5 px-1.5 py-0.5">
                {w} <span className="text-muted">× {n}</span>
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}


function VocabularyPanel({ testament }: { testament: Testament }) {
  const [data, setData] = useState<VocabularyReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api.getVocabulary(testament)
      .then((d) => { if (alive) { setData(d); setLoading(false); } })
      .catch((e) => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [testament]);

  if (loading && !data) return <p className="text-sm text-muted">Extraction du vocabulaire…</p>;
  if (error) return <p className="text-sm text-err">{error}</p>;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Types (mots uniques)" value={data.total_types.toLocaleString("fr-FR")} />
        <Stat label="Tokens (occurrences)" value={data.total_tokens.toLocaleString("fr-FR")} />
        <Stat label="Groupes de variantes" value={data.total_variant_groups.toLocaleString("fr-FR")} />
        <Stat label="Hapax (1 occurrence)" value={data.total_hapaxes.toLocaleString("fr-FR")} />
      </div>

      <section>
        <h3 className="text-xs uppercase text-muted mb-2">Top 200 mots par fréquence</h3>
        <div className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0">
          <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3 md:grid-cols-4 font-mono">
            {data.top_words.slice(0, 200).map(([word, n]) => (
              <div
                key={word}
                className="flex items-center justify-between gap-2 rounded border border-border bg-panel2 px-2 py-1"
              >
                <span className="truncate" title={word}>{word}</span>
                <span className="shrink-0 text-muted">{n.toLocaleString("fr-FR")}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-xs uppercase text-muted mb-2">
          Incohérences orthographiques — même mot, plusieurs variantes
        </h3>
        <p className="text-xs text-muted mb-3">
          Groupes de formes partageant le même squelette une fois les tons enlevés.
          Souvent une variante tonale légitime, parfois une faute de frappe.
          Vérifie le dictionnaire pour trancher.
        </p>
        {data.variant_groups.length === 0 ? (
          <p className="text-sm text-muted">Aucune incohérence détectée.</p>
        ) : (
          <div className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0">
            <table className="w-full text-sm min-w-[420px]">
              <thead>
                <tr className="text-muted text-xs uppercase">
                  <th className="text-left font-normal py-1.5 pr-3">Lemme</th>
                  <th className="text-left font-normal py-1.5">Variantes (fréquence)</th>
                </tr>
              </thead>
              <tbody>
                {data.variant_groups.map((g) => (
                  <tr key={g.lemma} className="border-t border-border align-top">
                    <td className="py-1.5 pr-3 font-mono text-muted">{g.lemma}</td>
                    <td className="py-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        {g.variants.map(([w, n]) => (
                          <span
                            key={w}
                            className="flex items-center gap-1 rounded border border-border bg-panel2 px-2 py-0.5 font-mono text-xs"
                          >
                            <span>{w}</span>
                            <span className="text-muted">× {n}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-xs uppercase text-muted mb-2">
            Mots rares (hapax, 1 seule occurrence) — {data.total_hapaxes.toLocaleString("fr-FR")}
          </h3>
          <p className="text-xs text-muted mb-2">
            Premiers 200 affichés. Un hapax dans un corpus de cette taille est suspect
            (typo potentielle) — ou un terme très spécifique (nom propre, emprunt).
          </p>
          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {data.hapaxes_sample.map((w) => (
              <span
                key={w}
                className="rounded border border-border bg-panel2 px-2 py-0.5"
              >
                {w}
              </span>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs uppercase text-muted mb-2">
            Mots contenant des lettres hors alphabet FON13
          </h3>
          <p className="text-xs text-muted mb-2">
            Q, R, ou autre caractère étranger. Soit un emprunt, soit une faute.
          </p>
          {data.non_fongbe_words.length === 0 ? (
            <p className="text-sm text-muted">Aucun.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 font-mono text-xs">
              {data.non_fongbe_words.map((w) => (
                <span
                  key={w}
                  className="rounded border border-err/40 bg-err/10 px-2 py-0.5 text-err"
                >
                  {w}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

const NASAL_RULES = [
  { vowel: "an", example: "san" },
  { vowel: "ɛn", example: "gbɛn" },
  { vowel: "in", example: "min" },
  { vowel: "ɔn", example: "tɔn" },
  { vowel: "un", example: "tun" },
];

const SYLLABLE_PATTERNS = [
  { shape: "V",   example: "ɔ",     label: "voyelle orale seule" },
  { shape: "Ṽ",   example: "an",    label: "voyelle nasale seule (écrite V+n)" },
  { shape: "CV",  example: "ma",    label: "consonne + voyelle — forme majoritaire" },
  { shape: "CṼ",  example: "gbɛn",  label: "consonne + voyelle nasale" },
  { shape: "CCV", example: "kwa",   label: "cluster (C + glide/liquide w, y, l, r) + voyelle" },
  { shape: "CCṼ", example: "kwan",  label: "cluster + voyelle nasale" },
];

function fmtDuration(ms: number): string {
  if (ms <= 0) return "0s";
  const total_s = Math.round(ms / 1000);
  const h = Math.floor(total_s / 3600);
  const m = Math.floor((total_s % 3600) / 60);
  const s = total_s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

function Card({
  title,
  children,
  className = "",
  testId,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-border bg-panel p-3 md:p-4 ${className}`}
      data-testid={testId}
    >
      <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-muted text-xs">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function Analysis() {
  const [testament, setTestament] = useState<Testament>("OT");
  const [both, setBoth] = useState<AnalysisResponse | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warm, setWarm] = useState<WarmStatus | null>(null);
  const [starting, setStarting] = useState(false);

  const data: TestamentAnalysis | null = useMemo(
    () => (both ? both[testament] : null),
    [both, testament]
  );

  const reloadAnalysis = useCallback(() => {
    setUpdating(true);
    setError(null);
    api.getAnalysis()
      .then((d) => { setBoth(d); setUpdating(false); })
      .catch((e) => { setError(e.message); setUpdating(false); });
  }, []);

  useEffect(() => {
    reloadAnalysis();
  }, [reloadAnalysis]);

  // Poll warmer status every 3s; refresh analysis when it finishes.
  useEffect(() => {
    let alive = true;
    let wasRunning = false;
    const tick = async () => {
      try {
        const s = await api.warmAllStatus();
        if (!alive) return;
        setWarm(s);
        if (wasRunning && !s.running) reloadAnalysis();
        wasRunning = s.running;
      } catch {
        /* noop */
      }
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(id); };
  }, [reloadAnalysis]);

  async function startWarm() {
    setStarting(true);
    try { await api.warmAll(); }
    finally { setStarting(false); }
  }

  const charsSorted = useMemo(
    () => data?.top_chars.slice(0, 40) ?? [],
    [data]
  );

  const shapePercent = useMemo(() => {
    if (!data) return [];
    const total = data.syllable_shapes.reduce((sum, [, n]) => sum + n, 0) || 1;
    return data.syllable_shapes.map(([k, v]) => ({ k, v, pct: (v / total) * 100 }));
  }, [data]);

  const warmPct =
    warm && warm.total > 0
      ? Math.min(100, ((warm.done + warm.failed) / warm.total) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 space-y-5 md:px-6 md:py-6 md:space-y-6">
      {warm && (
        <section
          data-testid="warm-banner"
          className={`rounded-lg border p-3 md:p-4 ${
            warm.running
              ? "border-accent bg-accent/5"
              : (warm.remaining_if_started_now ?? 0) > 0
              ? "border-warn bg-warn/5"
              : "border-ok bg-ok/5"
          }`}
        >
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-1 text-sm font-semibold">
                {warm.running
                  ? "Scan complet en cours"
                  : (warm.remaining_if_started_now ?? 0) > 0
                  ? `Corpus incomplet — ${warm.remaining_if_started_now} chapitre(s) manquant(s)`
                  : "Corpus complet — tous les chapitres sont en cache"}
              </div>
              {warm.running ? (
                <>
                  <div className="text-xs text-muted mb-2">
                    {warm.done + warm.failed}/{warm.total} traités — en cours :{" "}
                    <span className="font-mono">{warm.current ?? "…"}</span>
                    {warm.failed > 0 && (
                      <span className="ml-2 text-err">· {warm.failed} échec(s)</span>
                    )}
                  </div>
                  <div className="h-2 rounded-full bg-panel2 overflow-hidden">
                    <div
                      className="h-full bg-accent transition-[width] duration-700 ease-out"
                      style={{ width: `${warmPct}%` }}
                    />
                  </div>
                </>
              ) : (warm.remaining_if_started_now ?? 0) > 0 ? (
                <div className="text-xs text-muted">
                  Lance le scan pour télécharger et analyser les chapitres manquants
                  (≈{Math.round(((warm.remaining_if_started_now ?? 0) * 12) / 60)} min estimées).
                </div>
              ) : (
                <div className="text-xs text-muted">
                  Dernier scan terminé{warm.finished_at ? ` le ${new Date(warm.finished_at).toLocaleString("fr-FR")}` : ""}.
                </div>
              )}
            </div>
            {!warm.running && (warm.remaining_if_started_now ?? 0) > 0 && (
              <button
                type="button"
                onClick={startWarm}
                disabled={starting}
                className="inline-flex min-h-11 shrink-0 items-center rounded bg-accent px-4 py-2 text-sm font-semibold text-black hover:bg-accent2 hover:text-white disabled:opacity-50"
              >
                {starting ? "Démarrage…" : "Lancer le scan"}
              </button>
            )}
          </div>

          {warm.recent_errors.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-muted hover:text-white">
                Erreurs récentes ({warm.recent_errors.length})
              </summary>
              <ul className="mt-2 max-h-32 overflow-auto text-xs font-mono text-err space-y-0.5">
                {warm.recent_errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </details>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="inline-flex rounded-md border border-border overflow-hidden">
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
        {!both && updating && <span className="text-xs text-muted">Chargement…</span>}
        {both && updating && <span className="text-xs text-muted">Mise à jour…</span>}
        {error && <span className="text-xs text-err">{error}</span>}
      </div>

      {data && (
        <>
          <Card title="Corpus disponible (chapitres déjà téléchargés)">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Stat label="Chapitres" value={data.total_chapters} />
              <Stat label="Durée audio totale" value={fmtDuration(data.total_audio_ms)} />
              <Stat label="Caractères de texte" value={data.total_text_chars.toLocaleString("fr-FR")} />
              <Stat label="Lettres uniques" value={data.unique_letter_count} />
            </div>
          </Card>

          <Card title="Livres couverts">
            {data.books.length === 0 ? (
              <p className="text-muted text-sm">
                Aucun chapitre de ce testament n'a encore été mis en cache. Ouvre-en un depuis la page d'accueil.
              </p>
            ) : (
              <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                <table className="w-full text-sm min-w-[480px]">
                  <thead>
                    <tr className="text-muted text-xs uppercase">
                      <th className="text-left font-normal py-1.5 pr-3">Code</th>
                      <th className="text-left font-normal py-1.5 pr-3">Nom</th>
                      <th className="text-right font-normal py-1.5 pr-3">Chapitres</th>
                      <th className="text-right font-normal py-1.5 pr-3">Audio</th>
                      <th className="text-right font-normal py-1.5">Caractères</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.books.map((b) => (
                      <tr key={b.code} className="border-t border-border">
                        <td className="py-1.5 pr-3 font-mono">{b.code}</td>
                        <td className="py-1.5 pr-3">{b.name}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{b.chapters_cached}/{b.chapters_total}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{fmtDuration(b.audio_ms)}</td>
                        <td className="py-1.5 text-right tabular-nums">{b.text_chars.toLocaleString("fr-FR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title={`Caractères utilisés (${data.unique_letter_count} lettres uniques)`}>
              <div className="mb-3 flex flex-wrap gap-1.5 font-mono text-sm">
                {data.unique_letters.map((l) => (
                  <span key={l} className="rounded border border-border bg-panel2 px-2 py-0.5">
                    {l}
                  </span>
                ))}
              </div>
              <h3 className="text-xs uppercase text-muted mb-2">Top 40 par fréquence</h3>
              <div className="grid grid-cols-3 gap-1.5 text-xs sm:grid-cols-4 md:grid-cols-5">
                {charsSorted.map(([ch, n]) => (
                  <div key={ch} className="flex items-center justify-between rounded border border-border bg-panel2 px-2 py-1 font-mono">
                    <span>{ch}</span>
                    <span className="text-muted tabular-nums">{n.toLocaleString("fr-FR")}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Syllabes — structure et fréquence">
              <h3 className="text-xs uppercase text-muted mb-2">Répartition par forme</h3>
              <div className="space-y-1.5 mb-4">
                {shapePercent.map(({ k, v, pct }) => (
                  <div key={k} className="flex items-center gap-2 text-sm">
                    <span className="w-14 font-mono">{k}</span>
                    <div className="flex-1 h-2 rounded-full bg-panel2 overflow-hidden">
                      <div
                        className="h-full bg-accent"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <span className="w-20 text-right tabular-nums text-muted text-xs">
                      {v.toLocaleString("fr-FR")} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
              <h3 className="text-xs uppercase text-muted mb-2">Syllabes les plus fréquentes</h3>
              <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                {data.top_syllables.slice(0, 20).map(([s, n]) => (
                  <span key={s} className="rounded border border-border bg-panel2 px-2 py-0.5">
                    {s} <span className="text-muted">× {n}</span>
                  </span>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Règles de nasalisation">
              <p className="text-sm text-muted mb-3">
                En fongbe, une voyelle suivie de <span className="font-mono">n</span> en fin de syllabe se réalise nasalisée.
                Les cinq combinaisons valides sont :
              </p>
              <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                <table className="w-full text-sm min-w-[320px]">
                  <thead>
                    <tr className="text-muted text-xs uppercase">
                      <th className="text-left font-normal py-1 pr-3">Nasale</th>
                      <th className="text-left font-normal py-1 pr-3">Exemple</th>
                      <th className="text-right font-normal py-1">Occurrences</th>
                    </tr>
                  </thead>
                  <tbody>
                    {NASAL_RULES.map((r) => {
                      const found = data.nasal_vowels.find(([v]) => v === r.vowel);
                      return (
                        <tr key={r.vowel} className="border-t border-border">
                          <td className="py-1 pr-3 font-mono">{r.vowel}</td>
                          <td className="py-1 pr-3 font-mono text-muted">{r.example}</td>
                          <td className="py-1 text-right tabular-nums">
                            {found ? found[1].toLocaleString("fr-FR") : <span className="text-muted">0</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="Patrons syllabiques attendus">
              <p className="text-sm text-muted mb-3">
                Les syllabes fongbe se limitent à ces six formes. <span className="font-mono">C</span> =
                consonne (y compris les digraphes <span className="font-mono">kp</span>, <span className="font-mono">gb</span>, <span className="font-mono">ny</span>) ; <span className="font-mono">V</span> = voyelle orale ; <span className="font-mono">Ṽ</span> = voyelle nasale (écrite V+n).
              </p>
              <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                <table className="w-full text-sm min-w-[360px]">
                  <thead>
                    <tr className="text-muted text-xs uppercase">
                      <th className="text-left font-normal py-1 pr-3">Forme</th>
                      <th className="text-left font-normal py-1 pr-3">Exemple</th>
                      <th className="text-left font-normal py-1">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SYLLABLE_PATTERNS.map((p) => (
                      <tr key={p.shape} className="border-t border-border">
                        <td className="py-1 pr-3 font-mono">{p.shape}</td>
                        <td className="py-1 pr-3 font-mono text-muted">{p.example}</td>
                        <td className="py-1 text-xs">{p.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <Card title="Longueur des phrases (mots par phrase)" testId="sentence-length-card">
            <p className="text-sm text-muted mb-3">
              Phrases délimitées par <span className="font-mono">. ! ? …</span> ou un retour à
              la ligne. Les numéros de versets (collés au mot suivant dans bible.com) sont
              retirés avant le comptage.
            </p>
            {data.sentence_length.sentence_count === 0 ? (
              <p className="text-sm text-muted">
                Aucune phrase analysée — le corpus est vide pour ce testament.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 mb-4 sm:grid-cols-4">
                  <Stat
                    label="Moyenne"
                    value={`${data.sentence_length.mean.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} mots`}
                  />
                  <Stat
                    label="Médiane"
                    value={`${data.sentence_length.median.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} mots`}
                  />
                  <Stat
                    label="Phrase la plus longue"
                    value={`${data.sentence_length.max.toLocaleString("fr-FR")} mots`}
                  />
                  <Stat
                    label="Phrase la plus courte"
                    value={`${data.sentence_length.min.toLocaleString("fr-FR")} mots`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 mb-4 text-sm">
                  <div className="rounded border border-border bg-panel2 p-2.5">
                    <div className="text-xs uppercase text-muted mb-0.5">Phrases analysées</div>
                    <div className="font-semibold tabular-nums">
                      {data.sentence_length.sentence_count.toLocaleString("fr-FR")}
                    </div>
                  </div>
                  <div className="rounded border border-border bg-panel2 p-2.5">
                    <div className="text-xs uppercase text-muted mb-0.5">90ᵉ percentile</div>
                    <div className="font-semibold tabular-nums">
                      {data.sentence_length.p90.toLocaleString("fr-FR")} mots
                    </div>
                  </div>
                  <div className="rounded border border-border bg-panel2 p-2.5">
                    <div className="text-xs uppercase text-muted mb-0.5">99ᵉ percentile</div>
                    <div className="font-semibold tabular-nums">
                      {data.sentence_length.p99.toLocaleString("fr-FR")} mots
                    </div>
                  </div>
                </div>

                {data.sentence_length.histogram.length > 0 && (
                  <>
                    <h3 className="text-xs uppercase text-muted mb-2">Répartition par taille</h3>
                    <div className="space-y-1.5">
                      {(() => {
                        const histMax = data.sentence_length.histogram.reduce(
                          (m, h) => Math.max(m, h.count),
                          0,
                        );
                        return data.sentence_length.histogram.map((h) => {
                          const pct = histMax > 0 ? (h.count / histMax) * 100 : 0;
                          const share =
                            data.sentence_length.sentence_count > 0
                              ? (h.count / data.sentence_length.sentence_count) * 100
                              : 0;
                          return (
                            <div key={h.bucket} className="flex items-center gap-2 text-sm">
                              <span className="w-14 font-mono tabular-nums">{h.bucket}</span>
                              <div className="flex-1 h-2 rounded-full bg-panel2 overflow-hidden">
                                <div
                                  className="h-full bg-accent"
                                  style={{ width: `${Math.min(100, pct)}%` }}
                                />
                              </div>
                              <span className="w-28 text-right tabular-nums text-muted text-xs">
                                {h.count.toLocaleString("fr-FR")} ({share.toFixed(1)}%)
                              </span>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </>
                )}
              </>
            )}
          </Card>

          <Card title="Normalisation du texte pour l'ASR">
            <div className="grid gap-4 md:grid-cols-3 mb-4">
              <div className="rounded border border-border bg-panel2 p-3">
                <div className="text-xs uppercase text-muted mb-1">Déjà NFC</div>
                <div className={`text-lg font-semibold ${data.normalization.already_nfc ? "text-ok" : "text-warn"}`}>
                  {data.normalization.already_nfc ? "Oui" : "Non"}
                </div>
              </div>
              <div className="rounded border border-border bg-panel2 p-3">
                <div className="text-xs uppercase text-muted mb-1">Marques tonales</div>
                <div className={`text-lg font-semibold ${data.normalization.has_tonal_marks ? "text-accent" : "text-muted"}`}>
                  {data.normalization.has_tonal_marks ? "Présentes" : "Absentes"}
                </div>
              </div>
              <div className="rounded border border-border bg-panel2 p-3">
                <div className="text-xs uppercase text-muted mb-1">Utilisable tel quel</div>
                <div className={`text-lg font-semibold ${data.normalization.usable_directly ? "text-ok" : "text-warn"}`}>
                  {data.normalization.usable_directly ? "Oui" : "Normalisation requise"}
                </div>
              </div>
            </div>

            {data.normalization.lookalikes.length > 0 && (
              <div className="mb-4">
                <div className="text-xs uppercase text-muted mb-1.5">
                  Caractères sosies à normaliser (présents dans le texte sous une forme Unicode non-FON13)
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-sm">
                  {data.normalization.lookalikes.map((l) => (
                    <span key={l} className="rounded border border-warn/40 bg-warn/10 px-2 py-0.5 text-warn">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {data.normalization.non_fongbe_letters.length > 0 && (
              <div className="mb-4">
                <div className="text-xs uppercase text-muted mb-1.5">Lettres hors inventaire fongbe</div>
                <div className="flex flex-wrap gap-1.5 font-mono text-sm">
                  {data.normalization.non_fongbe_letters.map((l) => (
                    <span key={l} className="rounded border border-err/40 bg-err/10 px-2 py-0.5 text-err">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs uppercase text-muted mb-1.5">Recommandations</div>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {data.normalization.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </Card>

          <Card title="Comparaison entre les 2 traductions (bible.com ↔ JW.org)">
            <p className="text-sm text-muted mb-3">
              JW.org traduit les livres 20–66 en fongbe (Proverbes → Apocalypse).
              Le diff met en lumière les mots qui apparaissent dans une traduction mais
              pas l'autre, et les cas où le même lemme (tons enlevés) s'écrit différemment
              dans les deux sources — signal fort pour détecter les fautes systématiques.
            </p>
            <details>
              <summary className="cursor-pointer text-sm hover:text-accent">
                Charger le diff (~10-15s)
              </summary>
              <div className="mt-4">
                <TranslationDiffPanel testament={testament} />
              </div>
            </details>
          </Card>

          <Card title="Vocabulaire">
            <p className="text-sm text-muted mb-3">
              Extraction des mots du corpus avec détection des variantes orthographiques,
              des hapax (mots à 1 occurrence) et des mots hors alphabet FON13.
            </p>
            <details>
              <summary className="cursor-pointer text-sm hover:text-accent">
                Charger le vocabulaire (~5-10s)
              </summary>
              <div className="mt-4">
                <VocabularyPanel testament={testament} />
              </div>
            </details>
          </Card>
        </>
      )}
    </div>
  );
}
