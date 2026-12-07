import type React from "react";
import type { createBoardCommands } from "../lib/board-commands";
import type { Doc, View } from "../lib/board-types";
import {
  type BoardDrag,
  type Tool,
  type TouchGesture,
} from "../lib/editor-types";
import type { Bounds, Port } from "../lib/selection-geometry";
import type { PathAnchor } from "../lib/vector-path";

type Props = {
  touchGesture: React.RefObject<TouchGesture>;
  viewRef: React.RefObject<View>;
  suppressTouchClick: React.RefObject<boolean>;
  docRef: React.RefObject<Doc>;
  captureHistory: () => () => void;
  selected: string[];
  pathDraftRef: React.RefObject<PathAnchor[]>;
  editing: string | null;
  connectFrom: string | null;
  connectFromPort: Port | undefined;
  updateDocument: ReturnType<typeof createBoardCommands>["updateDocument"];
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  setPathDraft: React.Dispatch<React.SetStateAction<PathAnchor[]>>;
  setConnectFrom: React.Dispatch<React.SetStateAction<string | null>>;
  setConnectFromPort: React.Dispatch<React.SetStateAction<Port | undefined>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  tool: Tool;
  suppressDoubleClick: React.RefObject<boolean>;
  drag: React.RefObject<BoardDrag | null>;
  setMarquee: React.Dispatch<
    React.SetStateAction<{ x: number; y: number; w: number; h: number } | null>
  >;
  setSceneRegion: React.Dispatch<React.SetStateAction<Bounds | null>>;
  setConnectionPreview: React.Dispatch<
    React.SetStateAction<{ x: number; y: number } | null>
  >;
  setAssetDropActive: React.Dispatch<React.SetStateAction<boolean>>;
  setSceneTransition: React.Dispatch<React.SetStateAction<boolean>>;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  clampZoom: (zoom: number) => number;
  setView: React.Dispatch<React.SetStateAction<View>>;
};

export function useBoardTouch({
  touchGesture,
  viewRef,
  suppressTouchClick,
  docRef,
  captureHistory,
  selected,
  pathDraftRef,
  editing,
  connectFrom,
  connectFromPort,
  updateDocument,
  setSelected,
  setEditing,
  setPathDraft,
  setConnectFrom,
  setConnectFromPort,
  setTool,
  tool,
  suppressDoubleClick,
  drag,
  setMarquee,
  setSceneRegion,
  setConnectionPreview,
  setAssetDropActive,
  setSceneTransition,
  canvasRef,
  clampZoom,
  setView,
}: Props) {
  const startPinch = () => {
    const gesture = touchGesture.current;
    const [a, b] = [...gesture.points.values()];
    if (!a || !b) return;
    gesture.start = {
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      view: { ...viewRef.current },
    };
  };
  const touchDownCapture = (e: React.PointerEvent) => {
    if (!touchGesture.current.points.size) suppressTouchClick.current = false;
    if (e.pointerType !== "touch") return;
    const gesture = touchGesture.current;
    // Once a board gesture starts, a second finger takes over for pinch even
    // if the newly opened properties panel is underneath that finger.
    if (
      !gesture.points.size &&
      e.target instanceof Element &&
      e.target.closest(
        '.canvas-overlay,.tree-memo-outliner,.data-sheet-scroll,.flashcard-body,[data-worksheet-control],button,input,textarea,select,iframe,[contenteditable="true"]',
      )
    )
      return;
    if (!gesture.points.size) {
      suppressTouchClick.current = false;
      // A first finger can begin an edit. Roll back that edit (and its undo
      // entry) if a second finger turns the gesture into navigation.
      const before = docRef.current;
      const restoreHistory = captureHistory();
      const selection = selected,
        draft = pathDraftRef.current;
      const editor = editing,
        connection = connectFrom,
        port = connectFromPort;
      gesture.restore = () => {
        updateDocument(before, "replace");
        restoreHistory();
        setSelected(selection);
        setEditing(editor);
        setPathDraft(draft);
        setConnectFrom(connection);
        setConnectFromPort(port);
        setTool(tool);
      };
    }
    gesture.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.points.size < 2 && !gesture.pinching) return;
    e.preventDefault();
    e.stopPropagation();
    if (!gesture.pinching) {
      gesture.restore?.();
      gesture.restore = null;
      gesture.pinching = true;
      suppressTouchClick.current = true;
      suppressDoubleClick.current = true;
      drag.current = null;
      setMarquee(null);
      setSceneRegion(null);
      setConnectionPreview(null);
      setAssetDropActive(false);
      setSceneTransition(false);
    }
    if (gesture.points.size === 2) startPinch();
    for (const id of gesture.points.keys())
      canvasRef.current?.setPointerCapture(id);
  };
  const touchMoveCapture = (e: React.PointerEvent) => {
    const gesture = touchGesture.current;
    if (e.pointerType !== "touch" || !gesture.points.has(e.pointerId)) return;
    gesture.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture.pinching) return;
    e.preventDefault();
    e.stopPropagation();
    const [a, b] = [...gesture.points.values()];
    const start = gesture.start;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!a || !b || !start || !rect) return;
    const zoom = clampZoom(
      (start.view.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / start.distance,
    );
    setView({
      zoom,
      x:
        (a.x + b.x) / 2 -
        rect.left -
        ((start.x - rect.left - start.view.x) * zoom) / start.view.zoom,
      y:
        (a.y + b.y) / 2 -
        rect.top -
        ((start.y - rect.top - start.view.y) * zoom) / start.view.zoom,
    });
  };
  const touchUpCapture = (e: React.PointerEvent) => {
    const gesture = touchGesture.current;
    if (e.pointerType !== "touch" || !gesture.points.delete(e.pointerId))
      return;
    if (gesture.pinching) {
      e.preventDefault();
      e.stopPropagation();
      if (canvasRef.current?.hasPointerCapture(e.pointerId))
        canvasRef.current.releasePointerCapture(e.pointerId);
      // Consume the remaining finger until it lifts; it must not resume editing.
      gesture.start = null;
      if (gesture.points.size >= 2) startPinch();
    }
    if (!gesture.points.size) {
      gesture.pinching = false;
      gesture.restore = null;
      gesture.start = null;
    }
  };

  return { touchDownCapture, touchMoveCapture, touchUpCapture };
}
