import {
  useLayoutEffect,
  useState,
  type DependencyList,
  type RefObject,
} from "react";

type Metrics = { w: number; h: number; canvasW: number; canvasH: number };

/** Measure floating controls, optionally following content and the mobile viewport. */
export function useOverlayMetrics(
  elementRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLElement | null>,
  initial: Metrics,
  dependencies: DependencyList,
  followContent = false,
) {
  const [metrics, setMetrics] = useState(initial);
  useLayoutEffect(() => {
    const element = elementRef.current,
      canvas = canvasRef.current;
    if (!element || !canvas) return;
    const measure = () => {
      const next: Metrics = {
        w: element.offsetWidth,
        h: followContent
          ? Math.max(element.scrollHeight + 2, element.offsetHeight)
          : element.offsetHeight,
        canvasW: canvas.clientWidth,
        canvasH: followContent
          ? Math.max(
              1,
              Math.min(
                canvas.clientHeight,
                (window.visualViewport?.offsetTop ?? 0) +
                  (window.visualViewport?.height ?? window.innerHeight) -
                  canvas.getBoundingClientRect().top,
              ),
            )
          : canvas.clientHeight,
      };
      setMetrics((old) =>
        old.w === next.w &&
        old.h === next.h &&
        old.canvasW === next.canvasW &&
        old.canvasH === next.canvasH
          ? old
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(canvas);
    const changes = followContent ? new MutationObserver(measure) : null;
    changes?.observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "hidden"],
    });
    if (followContent) {
      window.addEventListener("resize", measure);
      window.addEventListener("scroll", measure);
      window.visualViewport?.addEventListener("resize", measure);
      window.visualViewport?.addEventListener("scroll", measure);
    }
    return () => {
      observer.disconnect();
      changes?.disconnect();
      if (followContent) {
        window.removeEventListener("resize", measure);
        window.removeEventListener("scroll", measure);
        window.visualViewport?.removeEventListener("resize", measure);
        window.visualViewport?.removeEventListener("scroll", measure);
      }
    };
  }, [elementRef, canvasRef, followContent, ...dependencies]);
  return metrics;
}
