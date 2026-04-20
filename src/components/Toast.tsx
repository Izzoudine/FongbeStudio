"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Level = "ok" | "err" | "info";
type ToastMsg = { id: number; text: string; level: Level };

const ToastCtx = createContext<{ push: (text: string, level?: Level) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<ToastMsg[]>([]);

  const push = useCallback((text: string, level: Level = "info") => {
    const id = Date.now() + Math.random();
    setMsgs((m) => [...m, { id, text, level }]);
    setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 2400);
  }, []);

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 flex flex-col gap-2 z-50">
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
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}
