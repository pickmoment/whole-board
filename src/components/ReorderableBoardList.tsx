import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StoredBoard } from "../lib/board-types";

type Drag = {
  id: string;
  over: string | null;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  moved: boolean;
  row: HTMLDivElement;
};

export function ReorderableBoardList({
  boards,
  className = "",
  titleFor,
  onReorder,
  children,
}: {
  boards: StoredBoard[];
  className?: string;
  titleFor: (board: StoredBoard) => string;
  onReorder: (fromId: string, toId: string) => boolean;
  children: (board: StoredBoard) => ReactNode;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const longPress = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const point = useRef({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const clearLongPress = () => {
    if (longPress.current !== null) window.clearTimeout(longPress.current);
    longPress.current = null;
  };
  const cancel = () => {
    clearLongPress();
    drag.current = null;
    setDragging(null);
    setOver(null);
  };
  const updateTarget = () => {
    const list = listRef.current;
    const row = document
      .elementFromPoint(point.current.x, point.current.y)
      ?.closest<HTMLElement>("[data-board-id]");
    const id = row && list?.contains(row) ? row.dataset.boardId! : null;
    if (drag.current && drag.current.over !== id) {
      drag.current.over = id;
      setOver(id);
    }
  };
  const beginDrag = (current: Drag) => {
    clearLongPress();
    try {
      current.row.setPointerCapture(current.pointerId);
    } catch {
      cancel();
      return;
    }
    current.moved = true;
    suppressClick.current = true;
    current.row
      .querySelector<HTMLButtonElement>("[data-board-order-target]")
      ?.focus({ preventScroll: true });
    setDragging(current.id);
    updateTarget();
  };
  useEffect(() => {
    const list = listRef.current!;
    // Cancel native scrolling only AFTER a long press. Register before the
    // gesture, since React's passive touch listeners cannot prevent scrolling.
    const touchMove = (event: TouchEvent) => {
      if (drag.current?.moved && event.cancelable) event.preventDefault();
    };
    list.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      clearLongPress();
      list.removeEventListener("touchmove", touchMove);
    };
  }, []);
  useEffect(() => {
    if (!dragging) return;
    const list = listRef.current!;
    let scrollable: HTMLElement = list;
    for (
      let element: HTMLElement | null = list;
      element;
      element = element.parentElement
    ) {
      if (
        /(auto|scroll)/.test(getComputedStyle(element).overflowY) &&
        element.scrollHeight > element.clientHeight
      ) {
        scrollable = element;
        break;
      }
    }
    let animation = 0;
    const tick = () => {
      const bounds = scrollable.getBoundingClientRect();
      if (point.current.x >= bounds.left && point.current.x <= bounds.right) {
        if (point.current.y < bounds.top + 28) scrollable.scrollTop -= 10;
        else if (point.current.y > bounds.bottom - 28)
          scrollable.scrollTop += 10;
      }
      updateTarget();
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [dragging]);
  useEffect(() => {
    if (drag.current && !boards.some((board) => board.id === drag.current?.id))
      cancel();
  }, [boards]);
  const move = (fromId: string, toId: string) => {
    if (!onReorder(fromId, toId)) return;
    const board = boards.find((board) => board.id === fromId)!;
    const index = boards.findIndex((board) => board.id === toId);
    setAnnouncement(
      `${titleFor(board)} 보드를 ${boards.length}개 중 ${index + 1}번째로 이동했습니다.`,
    );
    requestAnimationFrame(() => {
      const row = [
        ...(listRef.current?.querySelectorAll<HTMLElement>("[data-board-id]") ??
          []),
      ].find((element) => element.dataset.boardId === fromId);
      row
        ?.querySelector<HTMLButtonElement>("[data-board-order-target]")
        ?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    });
  };
  const fromIndex = boards.findIndex((board) => board.id === dragging);
  const toIndex = boards.findIndex((board) => board.id === over);
  return (
    <>
      <div
        ref={listRef}
        className={`${className} reorderable-board-list${boards.length > 1 ? " has-board-ordering" : ""}`}
        role="list"
        aria-label="저장된 보드"
        onPointerDownCapture={(event) => {
          if (event.isPrimary) suppressClick.current = false;
        }}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onContextMenu={(event) => {
          if (
            boards.length > 1 &&
            event.target instanceof Element &&
            event.target.closest("[data-board-order-target]")
          )
            event.preventDefault();
        }}
      >
        {boards.map((board, index) => (
          <div
            key={board.id}
            role="listitem"
            data-board-id={board.id}
            className={`saved-board-row${dragging === board.id ? " is-board-dragging" : ""}${over === board.id && dragging !== over && fromIndex >= 0 && toIndex >= 0 ? (fromIndex < toIndex ? " board-drop-after" : " board-drop-before") : ""}`}
            onPointerDown={(event) => {
              if (
                boards.length < 2 ||
                !event.isPrimary ||
                event.button !== 0 ||
                !(event.target instanceof Element) ||
                !event.target.closest("[data-board-order-target]")
              )
                return;
              event.stopPropagation();
              clearLongPress();
              const current: Drag = {
                id: board.id,
                over: board.id,
                pointerId: event.pointerId,
                pointerType: event.pointerType,
                startX: event.clientX,
                startY: event.clientY,
                moved: false,
                row: event.currentTarget,
              };
              drag.current = current;
              point.current = { x: event.clientX, y: event.clientY };
              // A normal click/tap is never captured and keeps its activation.
              if (event.pointerType === "touch")
                longPress.current = window.setTimeout(() => {
                  if (drag.current === current) beginDrag(current);
                }, 400);
            }}
            onPointerMove={(event) => {
              const current = drag.current;
              if (!current || current.pointerId !== event.pointerId) return;
              point.current = { x: event.clientX, y: event.clientY };
              if (!current.moved) {
                const distance = Math.hypot(
                  event.clientX - current.startX,
                  event.clientY - current.startY,
                );
                if (current.pointerType === "touch") {
                  if (distance > 8) cancel();
                  return;
                }
                if (distance < 5) return;
                beginDrag(current);
              }
              event.preventDefault();
              event.stopPropagation();
              updateTarget();
            }}
            onPointerUp={(event) => {
              const current = drag.current;
              if (!current || current.pointerId !== event.pointerId) return;
              if (current.moved) {
                event.preventDefault();
                event.stopPropagation();
                point.current = { x: event.clientX, y: event.clientY };
                updateTarget();
                if (current.over && current.id !== current.over)
                  move(current.id, current.over);
              }
              cancel();
            }}
            onPointerCancel={cancel}
            onLostPointerCapture={(event) => {
              if (event.target === event.currentTarget) cancel();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && drag.current) {
                event.preventDefault();
                event.stopPropagation();
                cancel();
                return;
              }
              if (
                !(event.target instanceof Element) ||
                !event.target.closest("[data-board-order-target]") ||
                !event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                !["ArrowUp", "ArrowDown"].includes(event.key)
              )
                return;
              event.preventDefault();
              event.stopPropagation();
              const target = boards[index + (event.key === "ArrowUp" ? -1 : 1)];
              if (target) move(board.id, target.id);
            }}
          >
            {children(board)}
          </div>
        ))}
      </div>
      <span className="board-order-announcement" role="status">
        {announcement}
      </span>
    </>
  );
}
