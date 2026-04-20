"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { ChapterStatus } from "@/lib/types";

/**
 * Kicks off a chapter fetch (which triggers the background warm on the server)
 * and polls status until ready or failed.
 */
export function useChapterWarm(book: string | null, chapter: number | null) {
  const [status, setStatus] = useState<ChapterStatus | "idle">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!book || !chapter) return;
    let alive = true;
    setStatus("pending");
    setError(null);

    (async () => {
      try {
        await api.getChapter(book, chapter);
        for (let i = 0; i < 60 && alive; i++) {
          const s = await api.getChapterStatus(book, chapter);
          if (!alive) return;
          setStatus(s.status);
          if (s.status === "ready") return;
          if (s.status === "failed") {
            setError(s.error ?? "unknown error");
            return;
          }
          await new Promise((r) => setTimeout(r, 1500));
        }
      } catch (e) {
        if (alive) {
          setError(e instanceof Error ? e.message : "fetch failed");
          setStatus("failed");
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [book, chapter]);

  return { status, error };
}
