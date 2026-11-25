import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside a modal dialog while it is open (WCAG 2.4.3):
 * Tab on the last element goes back to the first, Shift+Tab on the first goes
 * to the last. When the dialog closes, focus returns to the last element that
 * had it outside the dialog.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean) {
  // Tracked continuously: the dialog's autoFocus moves the focus during the
  // commit, before this hook's effect runs, so reading document.activeElement
  // when `active` flips would already return an element of the dialog.
  // `activeRef` is set during render, i.e. before the commit in which the
  // dialog mounts and autoFocuses: focus moves made while the dialog is open
  // are never recorded (its ref may not be attached yet at that moment).
  const lastOutside = useRef<HTMLElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || activeRef.current) return;
      if (!(ref.current && ref.current.contains(t))) lastOutside.current = t;
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [ref]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !ref.current) return;
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement as HTMLElement | null;
      const inside = !!current && ref.current.contains(current);
      if (e.shiftKey && (current === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const back = lastOutside.current;
      if (back && document.contains(back)) back.focus();
    };
  }, [ref, active]);
}
