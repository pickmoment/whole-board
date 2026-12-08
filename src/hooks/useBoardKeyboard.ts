import { journeyScenes } from "../lib/presentation";
import type React from "react";
import { useEffect, useEffectEvent } from "react";
import { isItemEditable } from "../lib/board-layers";
import type { Doc, Item, View } from "../lib/board-types";
import type { AIReview } from "../lib/editor-types";
import { type BoardDrag, type Panel, type Tool } from "../lib/editor-types";
import { shortcutKey } from "../lib/keyboard-shortcuts";
import type { Bounds } from "../lib/selection-geometry";
import type { PathAnchor } from "../lib/vector-path";

type Props = {
  contentEditorId: string | null;
  newChart: boolean;
  aiPreview: AIReview | null;
  setAiPreview: React.Dispatch<React.SetStateAction<AIReview | null>>;
  presentation: boolean;
  exitPresentation: () => void;
  presentationJourney: boolean;
  doc: Doc;
  showScene: (index: number) => void;
  sceneIndex: number;
  fit: (nodes?: Item[]) => void;
  zoomTo: (zoom: number) => void;
  viewRef: React.RefObject<View>;
  sceneRegionMode: boolean;
  drag: React.RefObject<BoardDrag | null>;
  setSceneRegionMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSceneRegion: React.Dispatch<React.SetStateAction<Bounds | null>>;
  setPathDraft: React.Dispatch<React.SetStateAction<PathAnchor[]>>;
  setMarquee: React.Dispatch<
    React.SetStateAction<{ x: number; y: number; w: number; h: number } | null>
  >;
  setPanel: React.Dispatch<React.SetStateAction<Panel>>;
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  setEdgeSelection: React.Dispatch<
    React.SetStateAction<{ id: string; x: number; y: number } | null>
  >;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  setConnectFrom: React.Dispatch<React.SetStateAction<string | null>>;
  setPresentation: React.Dispatch<React.SetStateAction<boolean>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  setHelp: React.Dispatch<React.SetStateAction<boolean>>;
  setLayersOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBoardSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBookmarksOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setExportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShareOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setTypographyOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBoardModal: React.Dispatch<React.SetStateAction<boolean>>;
  setDeleteBoardId: React.Dispatch<React.SetStateAction<string | null>>;
  deleteBoardId: string | null;
  editing: string | null;
  boardModal: boolean;
  shareOpen: boolean;
  help: boolean;
  tool: Tool;
  completePath: (closed?: boolean) => void;
  pathDraft: PathAnchor[];
  spaceRef: React.RefObject<boolean>;
  redo: () => void;
  undo: () => void;
  docRef: React.RefObject<Doc>;
  ungroupSelected: () => void;
  groupSelected: () => void;
  duplicate: () => void;
  removeSelected: () => void;
  fitViewport: (all?: boolean) => void;
  toggleInspector: () => void;
  toggleBookmarks: () => void;
};

export function useBoardKeyboard({
  contentEditorId,
  newChart,
  aiPreview,
  setAiPreview,
  presentation,
  exitPresentation,
  presentationJourney,
  doc,
  showScene,
  sceneIndex,
  fit,
  zoomTo,
  viewRef,
  sceneRegionMode,
  drag,
  setSceneRegionMode,
  setSceneRegion,
  setPathDraft,
  setMarquee,
  setPanel,
  setSelected,
  setEdgeSelection,
  setEditing,
  setConnectFrom,
  setPresentation,
  setTool,
  setHelp,
  setLayersOpen,
  setBoardSearchOpen,
  setBookmarksOpen,
  setExportOpen,
  setShareOpen,
  setTypographyOpen,
  setBoardModal,
  setDeleteBoardId,
  deleteBoardId,
  editing,
  boardModal,
  shareOpen,
  help,
  tool,
  completePath,
  pathDraft,
  spaceRef,
  redo,
  undo,
  docRef,
  ungroupSelected,
  groupSelected,
  duplicate,
  removeSelected,
  fitViewport,
  toggleInspector,
  toggleBookmarks,
}: Props) {
  const key = useEffectEvent((e: KeyboardEvent) => {
    if (contentEditorId || newChart) return;
    const editingTarget =
      e.target instanceof Element &&
      !!e.target.closest(
        'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]',
      );
    if ((e.isComposing || e.keyCode === 229) && editingTarget) return;
    const pressedKey = shortcutKey(e);
    const bookmarkShortcut = () => {
      if (
        pressedKey !== "1" ||
        e.shiftKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return false;
      e.preventDefault();
      if (!e.repeat) toggleBookmarks();
      return true;
    };
    if (aiPreview) {
      if (pressedKey === "Escape") {
        e.preventDefault();
        setAiPreview(null);
      }
      return;
    }
    if (pressedKey === "Escape" && presentation) {
      e.preventDefault();
      exitPresentation();
      return;
    }
    if (presentation) {
      if (editingTarget) return;
      if (!presentationJourney && bookmarkShortcut()) return;
      // Keep list scrolling and native button activation local; board shortcuts
      // still work when focus is on a toolbar button or inside an overlay.
      if (
        e.target instanceof Element &&
        e.target.closest(".bookmarks-panel") &&
        ["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(
          pressedKey,
        )
      )
        return;
      if (
        [" ", "Enter"].includes(pressedKey) &&
        e.target instanceof Element &&
        e.target.closest('button,a[href],[role="button"],[role="switch"]')
      )
        return;
      if (["+", "=", "-", "0"].includes(pressedKey)) {
        e.preventDefault();
        if (pressedKey === "0")
          presentationJourney && journeyScenes(doc).length
            ? showScene(sceneIndex)
            : fit();
        else
          zoomTo(viewRef.current.zoom * (pressedKey === "-" ? 1 / 1.2 : 1.2));
        return;
      }
      if (
        [
          "ArrowRight",
          "ArrowDown",
          "PageDown",
          " ",
          "ArrowLeft",
          "ArrowUp",
          "PageUp",
          "Home",
          "End",
        ].includes(pressedKey)
      ) {
        e.preventDefault();
        if (pressedKey === "Home") showScene(0);
        else if (pressedKey === "End")
          showScene((journeyScenes(doc).length || 1) - 1);
        else
          showScene(
            sceneIndex +
              (["ArrowLeft", "ArrowUp", "PageUp"].includes(pressedKey) ||
              (pressedKey === " " && e.shiftKey)
                ? -1
                : 1),
          );
      }
      return;
    }
    if (pressedKey === "Escape" && sceneRegionMode) {
      e.preventDefault();
      drag.current = null;
      setSceneRegionMode(false);
      setSceneRegion(null);
      return;
    }
    if (pressedKey === "Escape") {
      drag.current = null;
      setPathDraft([]);
      setMarquee(null);
      setPanel(null);
      setSelected([]);
      setEdgeSelection(null);
      setEditing(null);
      setConnectFrom(null);
      setPresentation(false);
      setTool("select");
      setHelp(false);
      setLayersOpen(false);
      setBoardSearchOpen(false);
      setBookmarksOpen(false);
      setExportOpen(false);
      setShareOpen(false);
      setTypographyOpen(false);
      setBoardModal(false);
      setDeleteBoardId(null);
      return;
    }

    if (
      deleteBoardId ||
      (e.target instanceof Element && e.target.closest(".ai-panel"))
    )
      return;
    // An editor still owns the keyboard after focus moves to its preview,
    // toolbar, or the page body. Never treat those keys as board commands.
    if (
      editingTarget ||
      editing ||
      boardModal ||
      shareOpen ||
      help ||
      (e.target instanceof Element &&
        e.target.closest('[role="dialog"],.modal-backdrop'))
    )
      return;
    if (sceneRegionMode) return;
    if (bookmarkShortcut()) return;
    if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "f") {
      e.preventDefault();
      setBoardSearchOpen(true);
      setBookmarksOpen(false);
      setLayersOpen(false);
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLInputElement>(".board-search input")
          ?.focus(),
      );
      return;
    }
    if (tool === "path" && pressedKey === "Enter") {
      e.preventDefault();
      completePath(false);
      setTool("select");
      return;
    }
    if (
      tool === "path" &&
      pathDraft.length &&
      (["Backspace", "Delete"].includes(pressedKey) ||
        ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "z"))
    ) {
      e.preventDefault();
      setPathDraft((p) => p.slice(0, -1));
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      spaceRef.current = true;
    }
    if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "z") {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "a") {
      e.preventDefault();
      setSelected(
        docRef.current.nodes
          .filter((n) => isItemEditable(docRef.current, n))
          .map((n) => n.id),
      );
      return;
    }
    if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "g") {
      e.preventDefault();
      e.shiftKey ? ungroupSelected() : groupSelected();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "d") {
      e.preventDefault();
      duplicate();
      return;
    }
    if (pressedKey === "Delete" || pressedKey === "Backspace") {
      e.preventDefault();
      removeSelected();
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (pressedKey.toLowerCase() === "i") {
      e.preventDefault();
      toggleInspector();
      return;
    }
    const keys: Record<string, Tool | "shape"> = {
      v: "select",
      h: "hand",
      t: "text",
      n: "sticky",
      s: "shape",
      c: "connect",
      p: "pen",
      b: "path",
    };
    const nextTool = keys[pressedKey.toLowerCase()];
    if (nextTool) {
      e.preventDefault();
      setConnectFrom(null);
      if (nextTool === "shape") {
        setTool("select");
        setPanel((current) => (current === "shapes" ? null : "shapes"));
      } else {
        setTool(nextTool);
        setPanel(null);
      }
    }
    if (pressedKey === "0" || (e.code === "Digit0" && e.shiftKey)) {
      e.preventDefault();
      fitViewport(e.shiftKey);
    }
    if (["+", "=", "-"].includes(pressedKey)) {
      e.preventDefault();
      zoomTo(viewRef.current.zoom * (pressedKey === "-" ? 1 / 1.15 : 1.15));
    }
    if (pressedKey === "?") setHelp(true);
  });
  const up = useEffectEvent((e: KeyboardEvent) => {
    if (e.code === "Space") spaceRef.current = false;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => key(event);
    const onKeyUp = (event: KeyboardEvent) => up(event);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}
