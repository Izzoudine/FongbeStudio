"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SessionSummary } from "@/lib/types";

function _relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const min = Math.round(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `il y a ${hr} h`;
  const d = Math.round(hr / 24);
  return `il y a ${d} j`;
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
        aria-label="Sessions en cours"
        className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-3 text-sm text-err md:mt-6"
      >
        Impossible de charger les sessions en cours: {error}
      </section>
    );
  if (!sessions || sessions.length === 0) return null;

  return (
    <section
      aria-label="Sessions en cours"
      data-testid="in-progress-sessions"
      className="mx-auto mt-4 w-[min(100%-1.5rem,42rem)] rounded-xl border border-border bg-panel p-3 md:mt-6 md:p-4"
    >
      <h2 className="mb-3 text-xs uppercase tracking-wider text-muted">
        🕘 Reprendre un chapitre en cours ({sessions.length})
      </h2>
      <ul className="flex flex-col gap-2">
        {sessions.map((s) => (
          <li key={s.id}>
            <Link
              href={`/editor/${s.id}`}
              className="flex items-center justify-between gap-3 rounded-md border border-border bg-panel2 px-3 py-2.5 hover:border-accent hover:bg-panel min-h-11"
              data-testid="resume-session"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {s.book} · chapitre {s.chapter}
                </span>
                <span className="block truncate text-xs text-muted">
                  {s.segment_count} segment{s.segment_count > 1 ? "s" : ""}
                  {" · "}
                  {_relativeTime(s.updated_at)}
                </span>
              </span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
