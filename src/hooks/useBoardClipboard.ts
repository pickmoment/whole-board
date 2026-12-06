import {
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "../lib/board-defaults";
import type React from "react";
import { useEffect, useEffectEvent } from "react";
import {
  BOARD_CLIPBOARD_TYPE,
  copyBoardSelection,
  pasteBoardSelection,
} from "../lib/board-clipboard";
import type { createBoardCommands } from "../lib/board-commands";
import type { Doc, Item, View } from "../lib/board-types";
import type { AIReview } from "../lib/editor-types";
import { type Panel, type Tool } from "../lib/editor-types";
import { pastedImageItem, pastedTextItem } from "../lib/external-clipboard";
import { uid } from "../lib/id";
import { selectionBounds } from "../lib/selection-geometry";

type Props = {
  contentEditorId: string | null;
  newChart: boolean;
  aiPreview: AIReview | null;
  deleteBoardId: string | null;
  shareOpen: boolean;
  boardModal: boolean;
  editing: string | null;
  selected: string[];
  presentation: boolean;
  docRef: React.RefObject<Doc>;
  pasteSequence: React.RefObject<{ text: string; count: number }>;
  removeSelected: () => void;
  notify: (s: string) => void;
  commit: ReturnType<typeof createBoardCommands>["commit"];
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  panel:
    | "templates"
    | "saved-assets"
    | "icons"
    | "shapes"
    | "math"
    | "mermaid"
    | "boards"
    | "journey"
    | null;
  setPanel: React.Dispatch<React.SetStateAction<Panel>>;
  activeBoardRef: React.RefObject<string>;
  center: () => { x: number; y: number };
  canvasRef: React.RefObject<HTMLDivElement | null>;
  viewRef: React.RefObject<View>;
  fit: (nodes?: Item[]) => void;
};

export function useBoardClipboard({
  contentEditorId,
  newChart,
  aiPreview,
  deleteBoardId,
  shareOpen,
  boardModal,
  editing,
  selected,
  presentation,
  docRef,
  pasteSequence,
  removeSelected,
  notify,
  commit,
  setSelected,
  setTool,
  panel,
  setPanel,
  activeBoardRef,
  center,
  canvasRef,
  viewRef,
  fit,
}: Props) {
  const isEditing = (event: ClipboardEvent) =>
    !!contentEditorId ||
    newChart ||
    !!aiPreview ||
    (event.target instanceof Element && !!event.target.closest(".ai-panel")) ||
    !!deleteBoardId ||
    shareOpen ||
    boardModal ||
    editing ||
    (event.target instanceof Element &&
      !!event.target.closest('input,textarea,select,[contenteditable="true"]'));
  const copy = useEffectEvent((event: ClipboardEvent) => {
    if (
      isEditing(event) ||
      !selected.length ||
      !event.clipboardData ||
      presentation
    )
      return;
    const text = copyBoardSelection(docRef.current, selected);
    event.clipboardData.setData(BOARD_CLIPBOARD_TYPE, text);
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    pasteSequence.current = { text, count: 0 };
    if (event.type === "cut") removeSelected();
    notify(
      event.type === "cut"
        ? "선택 항목을 잘라냈어요."
        : "선택 항목을 복사했어요.",
    );
  });
  const paste = useEffectEvent((event: ClipboardEvent) => {
    if (isEditing(event) || !event.clipboardData || presentation) return;
    const text =
      event.clipboardData.getData(BOARD_CLIPBOARD_TYPE) ||
      event.clipboardData.getData("text/plain");
    const html = event.clipboardData.getData("text/html");
    const files = Array.from(event.clipboardData.files).filter((f) =>
      f.type.startsWith("image/"),
    );
    try {
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {}
      if (
        data &&
        typeof data === "object" &&
        "type" in data &&
        data.type === "whole-board/clipboard"
      ) {
        event.preventDefault();
        const count =
          pasteSequence.current.text === text
            ? pasteSequence.current.count + 1
            : 1;
        const result = pasteBoardSelection(text, docRef.current, 24 * count);
        if (!result) return;
        pasteSequence.current = { text, count };
        commit(() => result.doc);
        setSelected(result.ids);
        setTool("select");
        if (panel !== "journey") setPanel(null);
        notify(`${result.ids.length}개 항목을 붙여넣었어요.`);
        return;
      }
      if (!text && !html && !files.length) return;
      event.preventDefault();
      const boardId = activeBoardRef.current,
        anchor = center();
      void (async () => {
        try {
          const items: Item[] = [];
          if (files.length) {
            for (const file of files)
              items.push(await pastedImageItem(file, anchor));
          } else {
            const n = pastedTextItem(
              text,
              html,
              anchor,
              docRef.current.fontSize ?? DEFAULT_BOARD_FONT_SIZE,
              docRef.current.lineHeight ?? DEFAULT_BOARD_LINE_HEIGHT,
            );
            if (n) items.push(n);
          }
          if (!items.length) return;
          if (activeBoardRef.current !== boardId) {
            notify("보드가 바뀌어 붙여넣기를 취소했어요.");
            return;
          }
          if (docRef.current.nodes.length + items.length > 2000)
            throw Error("보드에는 최대 2,000개 항목을 추가할 수 있습니다.");
          const groupId = items.length > 1 ? uid() : undefined;
          let y = anchor.y - items[0].h / 2;
          for (const n of items) {
            n.x = anchor.x - n.w / 2;
            n.y = y;
            if (groupId) n.groupId = groupId;
            y += n.h + 24;
          }
          commit((d) => ({ ...d, nodes: [...d.nodes, ...items] }));
          setSelected(items.map((n) => n.id));
          setTool("select");
          const canvas = canvasRef.current,
            bounds = selectionBounds(items)!;
          if (
            canvas &&
            (bounds.w * viewRef.current.zoom > canvas.clientWidth * 0.9 ||
              bounds.h * viewRef.current.zoom > canvas.clientHeight * 0.9)
          )
            setTimeout(() => fit(items), 0);
          notify(
            files.length
              ? `${items.length}개 이미지를 붙여넣었어요.`
              : "클립보드 내용을 붙여넣었어요.",
          );
        } catch (e) {
          notify(
            e instanceof Error ? e.message : "클립보드 내용을 읽지 못했습니다.",
          );
        }
      })();
    } catch (e) {
      notify(e instanceof Error ? e.message : "붙여넣을 수 없습니다.");
    }
  });
  useEffect(() => {
    const onCopy = (event: ClipboardEvent) => copy(event);
    const onPaste = (event: ClipboardEvent) => paste(event);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, []);
}
