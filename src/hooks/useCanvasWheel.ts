import type React from "react";
import { useEffect, useEffectEvent } from "react";
import type { View } from "../lib/board-types";
import { type BoardDrag } from "../lib/editor-types";

type Props = {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  drag: React.RefObject<BoardDrag | null>;
  setSceneTransition: React.Dispatch<React.SetStateAction<boolean>>;
  setView: React.Dispatch<React.SetStateAction<View>>;
  clampZoom: (zoom: number) => number;
};

export function useCanvasWheel({
  canvasRef,
  drag,
  setSceneTransition,
  setView,
  clampZoom,
}: Props) {
  const wheel = useEffectEvent((e: WheelEvent) => {
    const el = canvasRef.current;
    if (!el) return;
    // Canvas overlays own their native scrolling, including nested lists and
    // text editors. Preventing their wheel event would pan the board instead.
    if (
      e.target instanceof Element &&
      e.target.closest(
        '.canvas-overlay,.tree-memo-outliner,.data-sheet-scroll,.flashcard-body,.todo-tasks,.calendar-content,input,textarea,select,[contenteditable="true"]',
      )
    )
      return;
    e.preventDefault();
    if (drag.current) return;
    setSceneTransition(false);
    if (e.ctrlKey || e.metaKey) {
      const r = el.getBoundingClientRect(),
        mx = e.clientX - r.left,
        my = e.clientY - r.top;
      setView((v) => {
        const z = clampZoom(v.zoom * Math.exp(-e.deltaY * 0.008));
        return {
          zoom: z,
          x: mx - ((mx - v.x) * z) / v.zoom,
          y: my - ((my - v.y) * z) / v.zoom,
        };
      });
    } else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
  });
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => wheel(event);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [canvasRef]);
}
