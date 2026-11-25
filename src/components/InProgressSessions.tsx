"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { relativeTimeFrom } from "@/lib/format";
import type { SessionSummary } from "@/lib/types";

function SessionItem({ s, done }: { s: SessionSummary; done: boolean }) {
  return (
    <li>
      <Link
        href={`/editor/${s.id}`}
        className="flex items-center justify-between gap-3 rounded-md border border-border bg-panel2 px-3 py-2.5 hover:border-accent hover:bg-panel min-h-11"
        data-testid="resume-session"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">
              {s.book} · chapitre {s.chapter}
            </span>
            {done && (
              <span className="shrink-0 rounded-full border border-ok/40 bg-ok/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ok">
                exporté
              </span>
            )}
          </span>
          <span className="block truncate text-xs text-muted">
            {s.segment_count} segment{s.segment_count > 1 ? "s" : ""}
            {" · "}
            {relativeTimeFrom(s.updated_at)}
          </span>
        </span>
        <span aria-hidden className="text-muted">{done ? "↻" : "→"}</span>
      </Link>
    </li>
  );
}

export function InProgressSessions() {
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listSessions()
      .then((s) => setSessions(s))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Hidden state — don't render anything while loading or if there's nothing
  // to show, so the home page stays clean for first-time users.
  if (sessions === null && !error) return null;
  if (error)
    return (
      <section
        aria-label="Mes chapitres"
        className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-3 text-sm text-err md:mt-6"
      >
        Impossible de charger l&apos;historique: {error}
      </section>
    );
  if (!sessions || sessions.length === 0) return null;

  // active = work in progress; exported = already downloaded but kept in the
  // history so the user can re-open or re-download. The backend returns both,
  // newest first; we just split them into two clearly-labelled groups.
  const active = sessions.filter((s) => s.status === "active");
  const exported = sessions.filter((s) => s.status === "exported");

  return (
    <section
      aria-label="Mes chapitres"
      data-testid="in-progress-sessions"
      className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-3 md:mt-6 md:p-4"
    >
      <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">
        <span aria-hidden="true">📚</span> Mes chapitres ({sessions.length})
      </h2>

      {active.length > 0 && (
        <div className="mb-4 last:mb-0">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <span aria-hidden="true">🕘</span> En cours ({active.length})
          </h3>
          <ul className="flex flex-col gap-2">
            {active.map((s) => (
              <SessionItem key={s.id} s={s} done={false} />
            ))}
          </ul>
        </div>
      )}

      {exported.length > 0 && (
        <div className="mb-4 last:mb-0">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ok">
            <span aria-hidden="true">✅</span> Exportés ({exported.length})
          </h3>
          <ul className="flex flex-col gap-2">
            {exported.map((s) => (
              <SessionItem key={s.id} s={s} done />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
