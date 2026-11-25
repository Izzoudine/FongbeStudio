"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Level = "ok" | "err" | "info";
type ToastMsg = { id: number; text: string; level: Level };

const ToastCtx = createContext<{ push: (text: string, level?: Level) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<ToastMsg[]>([]);
  // Last message per politeness, mirrored into live regions that exist from
  // the first render: screen readers only announce changes inside a live
  // region that was already in the page (WCAG 4.1.3). Errors are assertive.
  const [lastPolite, setLastPolite] = useState<ToastMsg | null>(null);
  const [lastError, setLastError] = useState<ToastMsg | null>(null);

  const push = useCallback((text: string, level: Level = "info") => {
    const id = Date.now() + Math.random();
    const msg = { id, text, level };
    setMsgs((m) => [...m, msg]);
    if (level === "err") setLastError(msg);
    else setLastPolite(msg);
    setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 2400);
  }, []);

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 flex flex-col gap-2 z-50" aria-hidden="true">
        {msgs.map((m) => (
          <div
            key={m.id}
            data-testid="toast"
            className={`rounded-md border bg-panel2 text-[13px] px-3 py-2 shadow ${
              m.level === "ok" ? "border-ok" : m.level === "err" ? "border-err" : "border-border"
            }`}
          >
            {m.text}
          </div>
        ))}
      </div>
      {/* A new key per message replaces the node, so the same text twice is announced twice. */}
      <div role="status" aria-live="polite" className="sr-only" data-testid="toast-live-polite">
        {lastPolite && <span key={lastPolite.id}>{lastPolite.text}</span>}
      </div>
      <div role="alert" aria-live="assertive" className="sr-only" data-testid="toast-live-alert">
        {lastError && <span key={lastError.id}>{lastError.text}</span>}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}
