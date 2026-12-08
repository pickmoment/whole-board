import { useSyncExternalStore, type RefObject } from "react";

// One document has one keyboard target. Every runtime reads the same snapshot,
// so a delayed iframe message cannot leave a second runtime marked as focused.
const listeners = new Set<() => void>();
let activeFrame: HTMLIFrameElement | null = null;
let stopObserving: (() => void) | undefined;
const snapshot = () => activeFrame;
const emptySnapshot = () => null;
const inactive = () => () => {};

function refresh() {
  const active = document.activeElement;
  const next =
    document.hasFocus() && active instanceof HTMLIFrameElement ? active : null;
  if (activeFrame === next) return;
  activeFrame = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    let animation = 0;
    const tick = () => {
      refresh();
      animation = requestAnimationFrame(tick);
    };
    // Focus changes inside cross-origin/nested frames need not emit another
    // event in the parent document. Reconcile once per paint while controls
    // are enabled; publish only when the actual target changes.
    window.addEventListener("focus", refresh);
    window.addEventListener("blur", refresh);
    document.addEventListener("focusin", refresh, true);
    document.addEventListener("focusout", refresh, true);
    tick();
    stopObserving = () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("blur", refresh);
      document.removeEventListener("focusin", refresh, true);
      document.removeEventListener("focusout", refresh, true);
      activeFrame = null;
    };
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      stopObserving?.();
      stopObserving = undefined;
    }
  };
}

/** Read focus without accessing an iframe's cross-origin document. */
export function useFrameKeyboardFocus(
  frame: RefObject<HTMLIFrameElement | null>,
  interactive: boolean,
) {
  const current = useSyncExternalStore(
    interactive ? subscribe : inactive,
    snapshot,
    emptySnapshot,
  );
  return interactive && current !== null && current === frame.current;
}
