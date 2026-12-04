import { useLayoutEffect, useState } from "react";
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
  const [position, setPosition] = useState<{
    left: number;
    bottom: number;
  } | null>(null);
  useLayoutEffect(() => {
    const touch = matchMedia("(any-pointer: coarse), (max-width: 700px)");
    const viewport = window.visualViewport;
    const update = () => {
      setPosition(
        touch.matches
          ? {
              left:
                (viewport?.offsetLeft ?? 0) +
                (viewport?.width ?? window.innerWidth) / 2,
              // Leave room for the board controls and modal completion button
              // when a hardware keyboard is used or the soft keyboard is hidden.
              bottom: Math.max(
                64,
                window.innerHeight -
                  (viewport?.offsetTop ?? 0) -
                  (viewport?.height ?? window.innerHeight),
              ),
            }
          : null,
      );
    };
    update();
    touch.addEventListener("change", update);
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      touch.removeEventListener("change", update);
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, []);
  if (!position) return null;
  return createPortal(
    <div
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
