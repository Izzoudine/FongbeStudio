"use client";
import { useEffect, useRef, useState } from "react";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

/**
 * Debounced autosave. On each call to `markDirty` the timer resets. When it
 * fires, `save` is invoked with the latest `valueRef.current`. Concurrent
 * saves are coalesced — if `save` is already in flight, a new dirty flag
 * triggers another save once it settles.
 */
export function useAutosave<T>(
  value: T,
  save: (v: T) => Promise<void>,
  delay = 3000
) {
  const [state, setState] = useState<SaveState>("idle");
  const valueRef = useRef(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  async function runSave() {
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    inFlightRef.current = true;
    setState("saving");
    try {
      await save(valueRef.current);
      setState("saved");
    } catch {
      setState("error");
    } finally {
      inFlightRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        setState("dirty");
        scheduleSave();
      }
    }
  }

  function scheduleSave() {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(runSave, delay);
  }

  function markDirty() {
    setState("dirty");
    scheduleSave();
  }

  async function flush() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await runSave();
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { state, markDirty, flush };
}
