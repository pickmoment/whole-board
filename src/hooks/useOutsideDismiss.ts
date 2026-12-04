import { useEffect, useRef } from "react";

/** Dismiss on outside pointer-down while allowing explicit launcher toggles. */
export function useOutsideDismiss(
  active: boolean,
  insideSelector: string,
  onDismiss: () => void,
) {
  const latest = useRef(onDismiss);
  latest.current = onDismiss;
  useEffect(() => {
    if (!active) return;
    const dismiss = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (
        event.target instanceof Element &&
        !event.target.closest(insideSelector)
      )
        latest.current();
    };
    // Capture also sees clicks in canvas controls that stop event propagation.
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [active, insideSelector]);
}
