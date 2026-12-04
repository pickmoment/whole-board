import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  IndentDecrease,
  IndentIncrease,
} from "lucide-react";

/** Portal avoids the board's scale/clip and follows the visible keyboard edge. */
export function TreeMemoTouchToolbar({
  canIndent,
  canOutdent,
  canMoveUp,
  canMoveDown,
  onIndent,
  onOutdent,
  onMoveUp,
  onMoveDown,
}: {
  canIndent: boolean;
  canOutdent: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onIndent: () => void;
  onOutdent: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const toolbar = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  useLayoutEffect(() => {
    const touch = matchMedia("(any-pointer: coarse), (max-width: 900px)");
    const viewport = window.visualViewport;
    const keyboard = (
      navigator as Navigator & {
        virtualKeyboard?: EventTarget & { boundingRect: DOMRectReadOnly };
      }
    ).virtualKeyboard;
    let frame = 0;
    let settleUntil = 0;
    const update = () => {
      if (!touch.matches) {
        setPosition(null);
        return;
      }
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? document.documentElement.clientWidth;
      const height = viewport?.height ?? document.documentElement.clientHeight;
      const visibleBottom = top + height;
      const keyboardRect = keyboard?.boundingRect;
      const keyboardTop =
        keyboardRect &&
        keyboardRect.height > 0 &&
        keyboardRect.right > left &&
        keyboardRect.left < left + width
          ? keyboardRect.top
          : visibleBottom;
      const bottom = Math.min(visibleBottom, keyboardTop);
      const layoutHeight = document.documentElement.clientHeight;
      const keyboardVisible = bottom < layoutHeight - 100;
      const toolbarHeight = toolbar.current?.offsetHeight ?? 60;
      const next = {
        left: left + width / 2,
        // Fixed positioning uses layout coordinates. Do not subtract a visual
        // height from innerHeight: iOS can shrink it and pan the viewport too.
        top: Math.max(
          top + toolbarHeight + 8,
          bottom - (keyboardVisible ? 8 : 72),
        ),
      };
      setPosition((previous) =>
        previous?.left === next.left && previous.top === next.top
          ? previous
          : next,
      );
    };
    const settle = (time: number) => {
      frame = 0;
      update();
      if (time < settleUntil) frame = requestAnimationFrame(settle);
    };
    const schedule = () => {
      // Keyboard animations can finish changing offsets after the resize event.
      settleUntil = performance.now() + 350;
      update();
      if (!frame) frame = requestAnimationFrame(settle);
    };
    schedule();
    touch.addEventListener("change", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    window.addEventListener("scroll", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    keyboard?.addEventListener("geometrychange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      touch.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.removeEventListener("scroll", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      keyboard?.removeEventListener("geometrychange", schedule);
    };
  }, []);
  if (!position) return null;
  return createPortal(
    <div
      ref={toolbar}
      className="tree-memo-touch-toolbar canvas-overlay"
      role="toolbar"
      aria-label="트리 항목 이동"
      style={position}
      onPointerDown={(event) => {
        // Keep the textarea focused and preserve the soft keyboard and caret.
        event.preventDefault();
        event.stopPropagation();
      }}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        aria-label="내어쓰기"
        title="내어쓰기 (Shift+Tab)"
        disabled={!canOutdent}
        onClick={onOutdent}
      >
        <IndentDecrease size={19} />
        <span>내어쓰기</span>
      </button>
      <button
        type="button"
        aria-label="들여쓰기"
        title="들여쓰기 (Tab)"
        disabled={!canIndent}
        onClick={onIndent}
      >
        <IndentIncrease size={19} />
        <span>들여쓰기</span>
      </button>
      <span className="tree-memo-touch-divider" aria-hidden="true" />
      <button
        type="button"
        aria-label="위로 이동"
        title="위로 이동 (Shift+↑)"
        disabled={!canMoveUp}
        onClick={onMoveUp}
      >
        <ArrowUp size={19} />
        <span>위로</span>
      </button>
      <button
        type="button"
        aria-label="아래로 이동"
        title="아래로 이동 (Shift+↓)"
        disabled={!canMoveDown}
        onClick={onMoveDown}
      >
        <ArrowDown size={19} />
        <span>아래로</span>
      </button>
    </div>,
    document.body,
  );
}
