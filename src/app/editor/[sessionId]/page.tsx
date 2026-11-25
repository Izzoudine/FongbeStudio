"use client";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { fmtMs, reindex, splitAt, stripVerseNumbers } from "@/lib/format";
import { readDraft, writeDraft, clearDraft, sameSegments } from "@/lib/draft";
import type { ChapterReady, Segment } from "@/lib/types";
import { Waveform, type WaveformControl } from "@/components/Waveform";
import { SegmentRow } from "@/components/SegmentRow";
import { ChapterText, nextTextStart, offsetIn, selectRange } from "@/components/ChapterText";
import { useAutosave } from "@/hooks/useAutosave";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useToast } from "@/components/Toast";
import { UserMenu } from "@/components/UserMenu";

type Params = Promise<{ sessionId: string }>;

// A segment must last between 5 and 15 seconds (inclusive). Enforced at
// creation time — a split that would produce a piece outside this range is
// refused and the user is told why via a popup.
const SEG_MIN_MS = 5000;
const SEG_MAX_MS = 15000;
// Step of the per-segment start/end nudge buttons.
const NUDGE_MS = 200;

function LoadingStep({ label, state }: { label: string; state: "pending" | "active" | "done" }) {
  return (
    <li className="flex items-center gap-3 text-sm">
      <span
        aria-hidden
        className={
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] " +
          (state === "done"
            ? "border-accent bg-accent text-black"
            : state === "active"
            ? "border-accent text-accent"
            : "border-border text-muted")
        }
      >
        {state === "done" ? (
          "✓"
        ) : state === "active" ? (
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-accent" />
        ) : (
          "•"
        )}
      </span>
      <span
        className={
          state === "done"
            ? "text-muted line-through"
            : state === "active"
            ? "font-medium"
            : "text-muted"
        }
      >
        {label}
      </span>
    </li>
  );
}

export default function EditorPage({ params }: { params: Params }) {
  const { sessionId } = use(params);
  const { push } = useToast();
  const router = useRouter();

  const [chapter, setChapter] = useState<ChapterReady | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [duration, setDuration] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [finished, setFinished] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [goingNext, setGoingNext] = useState(false);
  // Set when another account already marked this chapter finished.
  const [finishedByOther, setFinishedByOther] = useState<string | null>(null);
  // Set when another account is also working on this chapter (not finished).
  const [busyByOther, setBusyByOther] = useState<string | null>(null);
  // Non-null when a split was refused for breaking the 3–15s rule; drives the
  // blocking popup. The value is which bound was violated.
  const [sizeError, setSizeError] = useState<"too_short" | "too_long" | null>(null);
  // Drives the "delete all segments?" confirmation popup.
  const [confirmClear, setConfirmClear] = useState(false);

  const wsControl = useRef<WaveformControl | null>(null);
  // The chapter text panel — a selection inside it is pasted into the segment
  // created by the S shortcut.
  const textRef = useRef<HTMLPreElement>(null);
  const sizeDialogRef = useRef<HTMLDivElement>(null);
  const clearDialogRef = useRef<HTMLDivElement>(null);
  // Becomes true once the initial server load has settled — gates the
  // localStorage mirror so we never persist before we've hydrated.
  const [hydrated, setHydrated] = useState(false);
  // Set when we restored an offline draft, so we push it to the server once.
  const restoredRef = useRef(false);

  // Hydrate session + chapter on mount
  useEffect(() => {
    (async () => {
      const detail = await api.getSession(sessionId);
      setFinished(Boolean(detail.session.finished_at));
      const chap = (await api.getChapter(detail.session.book, detail.session.chapter)) as ChapterReady;
      if (chap.status !== "ready") {
        push("Chapitre pas prêt — retour au picker", "err");
        return;
      }
      setChapter(chap);
      api
        .getFinishedChapters()
        .then((list) => {
          const other = list.find(
            (f) => f.book === detail.session.book && f.chapter === detail.session.chapter && !f.mine
          );
          setFinishedByOther(other?.state === "finished" ? other.by : null);
          setBusyByOther(other?.state === "in_progress" ? other.by : null);
        })
        .catch(() => {});

      // Recover offline work: if a local draft survived a reload and the
      // server is behind it (the autosave never reached the server), restore
      // the draft instead of the stale server copy — and re-push it.
      const serverSegs = detail.segments.map((s) => ({ ...s }));
      const draft = readDraft(sessionId);
      if (draft && draft.length > 0 && !sameSegments(draft, serverSegs)) {
        setSegments(draft);
        restoredRef.current = true;
        push("Travail hors-ligne récupéré", "ok");
      } else {
        setSegments(serverSegs);
      }
      setHydrated(true);
    })().catch((e) => push(e.message, "err"));
  }, [sessionId, push]);

  // Autosave
  const save = useCallback(async (segs: Segment[]) => {
    try {
      await api.saveSegments(sessionId, segs);
    } catch (e) {
      // api.ts already tried a token refresh + retry. A surviving 401 means
      // the login session is truly dead — bounce to login and return to this
      // chapter. The last successful autosave is safe on the server.
      if (e instanceof ApiError && e.status === 401) {
        push("Session expirée — reconnecte-toi pour continuer", "err");
        router.replace(`/login?next=${encodeURIComponent(`/editor/${sessionId}`)}`);
      }
      throw e; // let useAutosave flag the error state
    }
  }, [sessionId, push, router]);
  const autosave = useAutosave(segments, save, 3000);

  const markDirty = useCallback(() => autosave.markDirty(), [autosave]);

  // Mirror segments to localStorage while there are UNSAVED changes (instant,
  // no network) so a reload after a connection drop never loses work. We only
  // write when dirty/saving/error — never for a clean, server-synced state — so
  // the mere existence of a draft means "unsaved work", which keeps a stale
  // local copy from ever clobbering newer server data on the next load.
  useEffect(() => {
    if (!hydrated) return;
    const s = autosave.state;
    if (s === "dirty" || s === "saving" || s === "error") {
      writeDraft(sessionId, segments);
    }
  }, [segments, hydrated, sessionId, autosave.state]);

  // Once a save is confirmed, the server is authoritative — drop the draft.
  useEffect(() => {
    if (autosave.state === "saved") clearDraft(sessionId);
  }, [autosave.state, sessionId]);

  // A restored offline draft must be pushed up; mark dirty once after hydration.
  useEffect(() => {
    if (hydrated && restoredRef.current) {
      restoredRef.current = false;
      autosave.markDirty();
    }
  }, [hydrated, autosave]);

  // When the connection comes back, flush any pending changes immediately —
  // the user shouldn't have to make another edit to trigger a retry.
  const flushRef = useRef(autosave.flush);
  flushRef.current = autosave.flush;
  useEffect(() => {
    const onOnline = () => { flushRef.current(); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  // Segment texts in audio order. They are located one after another in the
  // chapter text (see locateProgress) to dim what's done, highlight where the
  // transcriber left off, and start the double-click selection right after it.
  const segmentTexts = useMemo(
    () => [...segments].sort((x, y) => x.start_ms - y.start_ms).map((x) => x.text),
    [segments]
  );

  // On (re)open, park the audio playhead at the end of the last segment — the
  // frontier of their work — so pressing play continues from there. Once only.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current) return;
    if (chapter === null || duration <= 0 || segments.length === 0) return;
    const last = segments[segments.length - 1];
    if (last) {
      wsControl.current?.setTime(last.end_ms / 1000);
      resumedRef.current = true;
    }
  }, [chapter, duration, segments]);

  // Split at current cursor.
  //
  // We read the time straight from wavesurfer instead of the `cursor` React
  // state: on mobile a tap-to-seek doesn't fire `timeupdate` until playback
  // starts, so `cursor` can lag at 0 and splitAt rejects with "cursor out of
  // range". `currentTime()` is always the live playhead.
  const handleSplit = useCallback(() => {
    if (!duration) return;
    const liveSec = wsControl.current?.currentTime();
    const t_ms = Number.isFinite(liveSec) ? Math.round((liveSec as number) * 1000) : cursor;
    // Text selected in the chapter panel (and only there) goes into the new segment.
    const sel = typeof window !== "undefined" ? window.getSelection() : null;
    const picked =
      sel && !sel.isCollapsed && textRef.current?.contains(sel.anchorNode)
        ? sel.toString().trim()
        : "";
    const res = splitAt(
      segments,
      t_ms,
      duration,
      (start_ms, end_ms, text) => ({ idx: 0, start_ms, end_ms, text }),
      { minMs: SEG_MIN_MS, maxMs: SEG_MAX_MS }
    );
    if (!res.changed) {
      // Duration-rule violations get the blocking popup; other refusals
      // (cursor placement) stay as a lightweight toast.
      if (res.code === "too_short" || res.code === "too_long") {
        setSizeError(res.code);
      } else {
        // Shown in French: the page is lang="fr" (WCAG 3.1.2).
        const message =
          res.code === "out_of_range" ? "Le curseur est en dehors de l'audio"
          : res.code === "before_last" ? "Le curseur doit être après le dernier segment"
          : "Découpe refusée";
        push(message, "err");
      }
      return;
    }
    let next = res.segments;
    let filled = false;
    if (picked) {
      // The segment that now ends at the cut is the one just delimited.
      const target = next.find((s) => s.end_ms === t_ms);
      if (target && !target.text.trim()) {
        next = next.map((s) => (s === target ? { ...s, text: picked } : s));
        filled = true;
      }
      sel?.removeAllRanges();
    }
    setSegments(next);
    markDirty();
    if (filled) push("Segment créé avec le texte sélectionné", "ok");
    else if (picked) push("Segment créé — il avait déjà un texte, sélection ignorée", "err");
    else push("Segment créé", "ok");
  }, [segments, cursor, duration, push, markDirty]);

  // Region drag → update segment bounds
  const handleRegionUpdate = useCallback((idx: number, start_ms: number, end_ms: number) => {
    setSegments((prev) => reindex(prev.map((s) =>
      s.idx === idx ? { ...s, start_ms, end_ms } : s
    )));
    markDirty();
  }, [markDirty]);

  const handleDelete = useCallback((idx: number) => {
    setSegments((prev) => reindex(prev.filter((s) => s.idx !== idx)));
    markDirty();
  }, [markDirty]);

  const handleTextChange = useCallback((idx: number, text: string) => {
    setSegments((prev) => prev.map((s) => (s.idx === idx ? { ...s, text } : s)));
    markDirty();
  }, [markDirty]);

  const handlePlaySegment = useCallback((seg: Segment) => {
    // Play only this segment's audio and stop at its end — same on web & mobile.
    wsControl.current?.playSegment(seg.start_ms / 1000, seg.end_ms / 1000);
  }, []);

  // Move one edge of a segment by `deltaMs` without touching the rest of the
  // work. A neighbour that shares that edge (no gap) moves with it, so segments
  // never overlap nor open a hole. Every touched segment must keep 5–15 s.
  // The adjusted segment is replayed so the change can be heard at once.
  const handleNudge = useCallback((idx: number, edge: "start" | "end", deltaMs: number) => {
    const sorted = [...segments].sort((a, b) => a.start_ms - b.start_ms);
    const i = sorted.findIndex((s) => s.idx === idx);
    if (i < 0 || !duration) return;
    const seg = { ...sorted[i] };
    const prev = i > 0 ? { ...sorted[i - 1] } : null;
    const nxt = i < sorted.length - 1 ? { ...sorted[i + 1] } : null;
    const changed = [seg];

    if (edge === "end") {
      const t = Math.min(duration, seg.end_ms + deltaMs);
      if (nxt && nxt.start_ms === seg.end_ms) { nxt.start_ms = t; changed.push(nxt); }
      else if (nxt && t > nxt.start_ms) { push("Chevauche le segment suivant", "err"); return; }
      seg.end_ms = t;
    } else {
      const t = Math.max(0, seg.start_ms + deltaMs);
      if (prev && prev.end_ms === seg.start_ms) { prev.end_ms = t; changed.push(prev); }
      else if (prev && t < prev.end_ms) { push("Chevauche le segment précédent", "err"); return; }
      seg.start_ms = t;
    }
    for (const c of changed) {
      const d = c.end_ms - c.start_ms;
      if (d < SEG_MIN_MS) { setSizeError("too_short"); return; }
      if (d > SEG_MAX_MS) { setSizeError("too_long"); return; }
    }
    const byIdx = new Map(changed.map((c) => [c.idx, c]));
    setSegments((cur) => reindex(cur.map((s) => byIdx.get(s.idx) ?? s)));
    markDirty();
    wsControl.current?.playSegment(seg.start_ms / 1000, seg.end_ms / 1000);
  }, [segments, duration, push, markDirty]);

  // "Fin ici": put the segment's end on the live playhead.
  const handleEndAtCursor = useCallback((idx: number) => {
    const seg = segments.find((s) => s.idx === idx);
    const liveSec = wsControl.current?.currentTime();
    if (!seg || !Number.isFinite(liveSec)) return;
    const t = Math.round((liveSec as number) * 1000);
    if (t <= seg.start_ms) { push("Place le curseur après le début du segment", "err"); return; }
    handleNudge(idx, "end", t - seg.end_ms);
  }, [segments, handleNudge, push]);

  // Click on a segment's end time: play from there on (not clipped).
  const handlePlayFromEnd = useCallback((seg: Segment) => {
    const ctl = wsControl.current;
    if (!ctl) return;
    ctl.setTime(seg.end_ms / 1000);
    ctl.play();
  }, []);

  const handleClearAll = useCallback(() => {
    setConfirmClear(false);
    setSegments([]);
    markDirty();
    push("Tous les segments ont été supprimés", "ok");
  }, [markDirty, push]);

  const skipBy = useCallback((deltaSec: number) => {
    const ctl = wsControl.current;
    if (!ctl || !duration) return;
    const next = Math.max(0, Math.min(duration / 1000, ctl.currentTime() + deltaSec));
    ctl.setTime(next);
  }, [duration]);

  // Keyboard shortcuts (Space / S / ← →)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isCut = e.key === "s" || e.key === "S" || e.key === "w" || e.key === "W";
      // A live selection in the chapter text means the transcriber is working
      // there: S/W must cut even if the keyboard focus was left in a segment
      // textarea (selecting text doesn't always move the focus).
      const sel = window.getSelection();
      const selectingChapter =
        !!sel && !sel.isCollapsed && !!textRef.current?.contains(sel.anchorNode);
      if ((tag === "TEXTAREA" || tag === "INPUT") && !(isCut && selectingChapter)) return;
      // Space on a focused control (button, link, list…) must activate that
      // control, as everywhere else on the web (WCAG 2.1.1). Play/pause stays
      // on Space when the focus is on the page or the waveform.
      if (
        e.key === " " &&
        !sizeError &&
        (e.target as HTMLElement).closest?.(
          'button, a[href], select, summary, [role="button"], [role="tab"], [role="checkbox"], [role="switch"]',
        )
      ) return;
      // From here on the key is ours: keep the browser (quick find / "search
      // as you type") and extensions from also acting on it.
      const claim = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      // While the size popup is up, swallow the transport shortcuts; any of
      // Escape / Enter / Space just dismisses it.
      if (confirmClear) {
        if (e.key === "Escape") { e.preventDefault(); setConfirmClear(false); }
        return;
      }
      if (sizeError) {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSizeError(null);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
      if (e.key === " ") { claim(); wsControl.current?.playPause(); }
      else if (isCut) { claim(); handleSplit(); }
      else if (e.key === "ArrowLeft") { claim(); skipBy(e.shiftKey ? -1 : -5); }
      else if (e.key === "ArrowRight") { claim(); skipBy(e.shiftKey ? 1 : 5); }
    };
    // Capture phase: we run before anything else on the page (and before
    // extensions listening on document), so S/W can't be stolen.
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [handleSplit, skipBy, sizeError, confirmClear]);

  // Page title names the chapter being edited (WCAG 2.4.2).
  useEffect(() => {
    if (chapter?.title) document.title = `${chapter.title} — Éditeur — Fongbe Dataset Studio`;
  }, [chapter?.title]);

  // Modal dialogs keep the keyboard focus inside them (WCAG 2.4.3).
  useFocusTrap(sizeDialogRef, !!sizeError);
  useFocusTrap(clearDialogRef, confirmClear);

  // Beforeunload warning — we can't sendBeacon because the Authorization
  // header isn't supported on beacons. Best effort: warn the user.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (autosave.state === "dirty" || autosave.state === "saving") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [autosave.state]);

  async function toggleFinished() {
    const next = !finished;
    setFinishing(true);
    try {
      await api.setFinished(sessionId, next);
      setFinished(next);
      push(next ? "Chapitre marqué comme fini" : "Chapitre remis en cours", "ok");
    } catch (e) {
      push(`Échec : ${(e as Error).message}`, "err");
    } finally {
      setFinishing(false);
    }
  }

  // Open the next chapter (next number, or chapter 1 of the next book in the
  // catalog) without going back to the home page: save, warm it, get/create
  // the session, then load it fresh.
  async function goNextChapter() {
    if (!chapter || goingNext) return;
    setGoingNext(true);
    try {
      await autosave.flush();
      const [catalog, done] = await Promise.all([api.getCatalog(), api.getFinishedChapters()]);
      // Chapters someone else already finished are skipped (no duplicate work).
      // …and those another account is working on.
      const taken = new Set(done.filter((f) => !f.mine).map((f) => `${f.book}_${f.chapter}`));
      let i = catalog.findIndex((b) => b.code === chapter.book);
      if (i < 0) throw new Error("livre introuvable dans le catalogue");
      let book = chapter.book;
      let num = chapter.chapter;
      let skipped = 0;
      for (;;) {
        num += 1;
        if (num > catalog[i].chapters) {
          i += 1;
          if (i >= catalog.length) {
            push("Plus de chapitre libre après celui-ci", "ok");
            setGoingNext(false);
            return;
          }
          book = catalog[i].code;
          num = 1;
        }
        if (!taken.has(`${book}_${num}`)) break;
        skipped += 1;
      }
      if (skipped > 0) push(`${skipped} chapitre(s) déjà pris par d'autres sauté(s)`, "ok");
      push(`Préparation de ${book} ${num}…`, "ok");
      await api.getChapter(book, num);
      for (let k = 0; k < 60; k++) {
        const st = await api.getChapterStatus(book, num);
        if (st.status === "ready") break;
        if (st.status === "failed") throw new Error(st.error ?? "chapitre indisponible");
        await new Promise((r) => setTimeout(r, 1500));
      }
      const sess = await api.createSession(book, num);
      // Full load so every per-chapter state of this page starts clean.
      window.location.assign(`/editor/${sess.id}`);
    } catch (e) {
      push(`Chapitre suivant impossible : ${(e as Error).message}`, "err");
      setGoingNext(false);
    }
  }

  async function runExport() {
    setExporting(true);
    try {
      await autosave.flush();
      await api.triggerExport(sessionId);
      for (let i = 0; i < 120; i++) {
        const s = await api.exportStatus(sessionId);
        if (s.status === "ready") {
          push("Export prêt — téléchargement…", "ok");
          const { url } = await api.downloadBundle(sessionId);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${chapter?.book ?? "dataset"}_${chapter?.chapter ?? ""}_dataset.zip`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (s.status === "failed") {
          push(`Export échoué: ${s.error ?? ""}`, "err");
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      push("Timeout export", "err");
    } finally {
      setExporting(false);
    }
  }

  const saveLabel: Record<typeof autosave.state, string> = {
    idle: "—",
    dirty: "● modifié",
    saving: "⟳ sauvegarde…",
    saved: "✓ sauvegardé",
    error: "✗ erreur",
  };
  const saveClass =
    autosave.state === "saved" ? "text-ok" :
    autosave.state === "error" ? "text-err" :
    autosave.state === "saving" || autosave.state === "dirty" ? "text-warn" :
    "text-muted";

  const chapterText = useMemo(() => (chapter ? stripVerseNumbers(chapter.text) : ""), [chapter]);

  const handleTextDoubleClick = useCallback(() => {
    const root = textRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;
    const r = sel.getRangeAt(0);
    if (!root.contains(r.endContainer)) return;
    const end = offsetIn(root, r.endContainer, r.endOffset);
    // Skip leading spaces/newlines after the previous segment's text.
    let start = nextTextStart(chapterText, segmentTexts);
    while (start < end && /\s/.test(chapterText[start])) start++;
    if (end <= start) {
      push("Double-clique après le texte déjà attribué", "err");
      return;
    }
    selectRange(root, start, end);
  }, [chapterText, segmentTexts, push]);

  const isReady = chapter !== null && duration > 0;

  // Time elapsed since the end of the last segment — tells the transcriber
  // when the next cut is valid (5–15 s).
  const lastEnd = segments.reduce((m, s) => Math.max(m, s.end_ms), 0);
  const sinceLast = cursor - lastEnd;
  const sinceClass =
    sinceLast < SEG_MIN_MS ? "text-warn" : sinceLast > SEG_MAX_MS ? "text-err" : "text-ok";

  return (
    <main className="h-[100dvh] flex flex-col relative overflow-x-hidden">
      {sizeError && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="size-error-title"
          aria-describedby="size-error-desc"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-bg/80 backdrop-blur-md p-4"
          onClick={() => setSizeError(null)}
        >
          <div
            ref={sizeDialogRef}
            className="w-[min(380px,90vw)] rounded-2xl border border-border bg-panel p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>⏱️</span>
              <h2 id="size-error-title" className="m-0 text-base font-semibold">
                Durée de segment invalide
              </h2>
            </div>
            <p id="size-error-desc" className="mb-5 text-sm text-muted">
              {sizeError === "too_short"
                ? "Ce découpage créerait un segment trop court."
                : "Ce découpage créerait un segment trop long."}{" "}
              Un segment doit durer <strong className="text-white">entre 5 et 15 secondes</strong>.
              Déplace le curseur et réessaie.
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setSizeError(null)}
              className="inline-flex min-h-11 w-full items-center justify-center rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white"
            >
              Compris
            </button>
          </div>
        </div>
      )}
      {confirmClear && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="clear-title"
          aria-describedby="clear-desc"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-bg/80 backdrop-blur-md p-4"
          onClick={() => setConfirmClear(false)}
        >
          <div
            ref={clearDialogRef}
            className="w-[min(380px,90vw)] rounded-2xl border border-border bg-panel p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>🧹</span>
              <h2 id="clear-title" className="m-0 text-base font-semibold">Supprimer tous les segments ?</h2>
            </div>
            <p id="clear-desc" className="mb-5 text-sm text-muted">
              Les <strong className="text-white">{segments.length} segments</strong> de ce chapitre et leur
              texte seront effacés. Cette action ne peut pas être annulée.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmClear(false)}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded border border-border px-4 py-2.5 text-sm hover:bg-panel2"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                data-testid="confirm-clear"
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded bg-err px-4 py-2.5 text-sm font-semibold text-bg hover:opacity-90"
              >
                Tout supprimer
              </button>
            </div>
          </div>
        </div>
      )}
      {!isReady && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-50 flex items-center justify-center bg-bg/80 backdrop-blur-md p-4"
        >
          <div className="w-[min(420px,90vw)] rounded-2xl border border-border bg-panel/95 p-7 shadow-2xl">
            <div className="mb-5 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>📖</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">
                  {chapter?.title ?? "Préparation du chapitre"}
                </div>
                <div className="text-xs text-muted">Studio Fongbe</div>
              </div>
            </div>

            <ol className="space-y-3">
              <LoadingStep
                label="Téléchargement du texte & de l'audio"
                state={chapter === null ? "active" : "done"}
              />
              <LoadingStep
                label="Préparation de la forme d'onde"
                state={chapter === null ? "pending" : duration > 0 ? "done" : "active"}
              />
            </ol>

            <div className="mt-5 h-1 overflow-hidden rounded-full bg-panel2">
              <div
                className="h-full bg-accent transition-[width] duration-500 ease-out"
                style={{
                  width: chapter === null ? "35%" : duration > 0 ? "100%" : "75%",
                }}
              />
            </div>
          </div>
        </div>
      )}
      {/* z-[60] keeps the header (and its Accueil escape hatch) above the
          loading overlay (z-50), so the user is never trapped on a chapter
          that's slow to load. */}
      <header className="relative z-[60] flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 basis-full truncate text-sm font-semibold m-0 sm:basis-auto md:text-base">
          <span aria-hidden="true">📖</span> {chapter?.title ?? "Chargement…"}
        </h1>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-4">
          <span
            className={`font-mono text-xs ${saveClass}`}
            data-testid="autosave-status"
            title={saveLabel[autosave.state]}
          >
            <span className="sm:hidden" aria-hidden="true">{saveLabel[autosave.state].slice(0, 1)}</span>
            <span className="hidden sm:inline" aria-hidden="true">{saveLabel[autosave.state]}</span>
            <span className="sr-only">État de la sauvegarde : {saveLabel[autosave.state]}</span>
          </span>
          {/* Only the outcomes are announced (WCAG 4.1.3); "modifié" / "sauvegarde…"
              would be read after every pause in typing. */}
          <span role="status" aria-live="polite" className="sr-only" data-testid="autosave-live">
            {autosave.state === "saved" ? "Sauvegardé" : autosave.state === "error" ? "Erreur de sauvegarde" : ""}
          </span>
          <button
            type="button"
            onClick={toggleFinished}
            disabled={finishing}
            aria-pressed={finished}
            data-testid="finished-toggle"
            title={finished ? "Chapitre fini — cliquer pour le remettre en cours" : "Marquer le chapitre comme fini"}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded border px-2.5 py-2 text-sm disabled:opacity-50 sm:px-3 ${
              finished ? "border-ok bg-ok/15 text-ok" : "border-border hover:bg-panel2"
            }`}
          >
            <span aria-hidden>{finished ? "✅" : "☐"}</span>
            <span className="hidden sm:inline">{finished ? "Fini" : "Marquer fini"}</span>
          </button>
          <button
            type="button"
            onClick={goNextChapter}
            disabled={goingNext || !chapter}
            data-testid="next-chapter"
            title="Passer au chapitre suivant (le travail est enregistré avant)"
            aria-label="Chapitre suivant"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 disabled:opacity-50 sm:px-3"
          >
            <span className="hidden sm:inline">{goingNext ? "Ouverture…" : "Suivant"}</span>
            <span aria-hidden>{goingNext ? "…" : "▶"}</span>
          </button>
          <button
            type="button"
            onClick={runExport}
            disabled={exporting}
            aria-label={exporting ? "Export en cours" : "Télécharger le dataset (ZIP)"}
            title={exporting ? "Export en cours…" : "Télécharger le dataset (ZIP)"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border bg-transparent px-3 py-2 text-base hover:bg-panel2 disabled:opacity-50"
          >
            {exporting ? <span className="text-sm">…</span> : <span aria-hidden>⬇</span>}
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
            aria-label="Retour au tableau de bord"
            title="Retour au tableau de bord"
          >
            <span aria-hidden>🏠</span>
            <span>Accueil</span>
          </Link>
          <UserMenu />
        </div>
      </header>

      {busyByOther && !finishedByOther && (
        <div
          role="alert"
          data-testid="busy-by-other"
          className="border-b border-warn/40 bg-warn/15 px-3 py-2 text-sm md:px-5"
        >
          🟡 <strong>{busyByOther}</strong> travaille aussi sur ce chapitre. Mets-vous d&apos;accord pour ne pas
          le faire en double, ou passe au suivant avec « Suivant ▶ ».
        </div>
      )}
      {finishedByOther && (
        <div
          role="alert"
          data-testid="finished-by-other"
          className="border-b border-warn/40 bg-warn/15 px-3 py-2 text-sm md:px-5"
        >
          ⚠️ Ce chapitre a déjà été fini par <strong>{finishedByOther}</strong>. Inutile de le refaire : passe
          au chapitre suivant avec « Suivant ▶ ».
        </div>
      )}
      <div className="flex flex-col flex-1 min-h-0 lg:grid lg:grid-cols-[1fr_480px] lg:grid-rows-[auto_1fr]">
        <section className="lg:col-start-1 lg:row-start-1 border-b border-border bg-panel px-2 py-2 md:p-4">
          {chapter && (
            <>
              <Waveform
                audioUrl={chapter.audio_url}
                segments={segments}
                onReady={setDuration}
                onTime={setCursor}
                onRegionUpdate={handleRegionUpdate}
                onPlayState={setPlaying}
                controlRef={wsControl}
              />
              <div className="flex flex-nowrap gap-1.5 mt-2.5 items-center sm:gap-2">
                <button
                  type="button"
                  onClick={() => skipBy(-5)}
                  aria-label="Reculer de 5 secondes"
                  title="Reculer 5s (← ou Shift+← pour 1s)"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border bg-transparent text-base hover:bg-panel2"
                >
                  <span aria-hidden>⏪</span>
                </button>
                <button
                  type="button"
                  onClick={() => wsControl.current?.playPause()}
                  aria-label={playing ? "Pause" : "Lecture"}
                  title={playing ? "Pause (Espace)" : "Lecture (Espace)"}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded bg-accent text-base font-semibold text-black hover:bg-accent2 hover:text-white"
                >
                  <span aria-hidden>{playing ? "⏸" : "▶"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(5)}
                  aria-label="Avancer de 5 secondes"
                  title="Avancer 5s (→ ou Shift+→ pour 1s)"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border bg-transparent text-base hover:bg-panel2"
                >
                  <span aria-hidden>⏩</span>
                </button>
                <button
                  type="button"
                  onClick={handleSplit}
                  aria-label="Découper au curseur"
                  title="Découper ici (S ou W)"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border bg-transparent text-base hover:bg-panel2"
                >
                  <span aria-hidden>✂️</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  aria-label="Effacer tous les segments"
                  title="Effacer tous les segments"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-border bg-transparent text-base hover:bg-panel2 hover:text-err"
                >
                  <span aria-hidden>🧹</span>
                </button>
                {sinceLast > 0 && (
                  <span
                    className={`ml-auto font-mono text-xs font-semibold whitespace-nowrap sm:text-sm ${sinceClass}`}
                    data-testid="since-last"
                    title="Temps écoulé depuis la fin du dernier segment (un segment doit faire 5 à 15 s)"
                  >
                    +{(sinceLast / 1000).toFixed(1).replace(".", ",")} s
                  </span>
                )}
                <span className={`${sinceLast > 0 ? "" : "ml-auto "}font-mono text-[11px] text-muted whitespace-nowrap sm:text-xs`}>
                  <span data-testid="current-time">{fmtMs(cursor)}</span>
                  {" / "}
                  <span data-testid="total-time">{fmtMs(duration)}</span>
                </span>
              </div>
            </>
          )}
        </section>

        <section className="lg:col-start-1 lg:row-start-2 flex-1 overflow-y-auto px-3 py-3 md:px-4 min-h-[240px]">
          <h2 className="text-xs uppercase tracking-wider text-muted mb-2.5">
            Segments (<span data-testid="seg-count">{segments.length}</span>)
          </h2>
          {segments.map((seg) => (
            <SegmentRow
              key={seg.idx}
              segment={seg}
              onPlay={handlePlaySegment}
              onPlayFromEnd={handlePlayFromEnd}
              onTextChange={(t) => handleTextChange(seg.idx, t)}
              onDelete={() => handleDelete(seg.idx)}
              onNudge={(edge, delta) => handleNudge(seg.idx, edge, delta)}
              onEndAtCursor={() => handleEndAtCursor(seg.idx)}
              nudgeMs={NUDGE_MS}
            />
          ))}
        </section>

        <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:min-h-0 overflow-y-auto border-t border-border bg-panel p-3 md:p-4 lg:border-t-0 lg:border-l">
          <details open className="lg:block">
            <summary className="cursor-pointer list-none text-xs uppercase tracking-wider text-muted mb-2.5 min-h-11 flex items-center lg:cursor-default lg:min-h-0">
              <span className="lg:hidden">▸ </span>Texte complet
            </summary>
            <p className="mb-2 text-xs text-muted">
              Double-clique sur le dernier mot du passage (ou sélectionne-le), puis appuie sur{" "}
              <kbd className="rounded border border-border px-1">S</kbd> ou{" "}
              <kbd className="rounded border border-border px-1">W</kbd> : le segment est créé avec ce texte.
              Le texte déjà attribué est grisé.
            </p>
            <pre
              ref={textRef}
              onDoubleClick={handleTextDoubleClick}
              onMouseDown={() => {
                // Leave any segment textarea so the S/W/Space shortcuts reach the editor.
                const a = document.activeElement as HTMLElement | null;
                if (a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT")) a.blur();
              }}
              className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed select-text max-h-[55vh] overflow-y-auto lg:max-h-none lg:overflow-visible">
              {chapter ? (
                <ChapterText text={chapterText} segmentTexts={segmentTexts} />
              ) : (
                "…"
              )}
            </pre>
          </details>
        </aside>
      </div>
    </main>
  );
}
