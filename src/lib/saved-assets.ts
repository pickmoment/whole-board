import { readCalendar } from "./calendar";
import { readFlashcardDeck } from "./flashcard";
import {
  DEFAULT_BOARD_FONT,
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "./board-defaults";
import type { Doc } from "./board-types";
import { validDoc } from "./board-document";
import { copyBoardSelection, pasteBoardSelection } from "./board-clipboard";
import { selectionBounds } from "./selection-geometry";
export const ASSETS_KEY = "whole-board-saved-assets-v1";
export const ASSET_SELECTION_TYPE = "application/x-whole-board-asset-selection";
export type SavedAsset = { id: string; name: string; doc: Doc };
export function readSavedAssets(): SavedAsset[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ASSETS_KEY) || "[]");
    return Array.isArray(raw)
      ? raw
          .filter(
            (a) =>
              a &&
              typeof a.id === "string" &&
              typeof a.name === "string" &&
              validDoc(a.doc) &&
              a.doc.nodes.length,
          )
          .slice(0, 100)
      : [];
  } catch {
    return [];
  }
}
export function writeSavedAssets(assets: SavedAsset[]) {
  if (assets.length > 100)
    throw Error("내 보관함에는 최대 100개 항목을 저장할 수 있어요.");
  try {
    localStorage.setItem(ASSETS_KEY, JSON.stringify(assets));
  } catch {
    throw Error("브라우저 저장 공간이 부족해 항목을 보관하지 못했어요.");
  }
}
export function createSavedAsset(doc: Doc, selected: string[]): SavedAsset {
  const selection = JSON.parse(copyBoardSelection(doc, selected));
  const bounds = selectionBounds(selection.nodes);
  if (!bounds) throw Error("먼저 저장할 항목을 선택해 주세요.");
  const first = selection.nodes[0];
  const typeNames: Record<string, string> = {
    canvas: "JS Canvas",
    flashcard: "암기카드",
    todo: "할 일",
    calendar: "캘린더",
    graph: "함수 그래프",
    math: "수식",
    mermaid: "다이어그램",
    pen: "펜 그림",
    path: "벡터 패스",
    image: "이미지",
    icon: "아이콘",
  };
  const name = (
    (first.type === "calendar" ? readCalendar(first.text).title : "") ||
    (first.type === "flashcard" ? readFlashcardDeck(first.text).title : "") ||
    typeNames[first.type] ||
    first.text.split("\n")[0].replace(/[#*`]/g, "").trim() ||
    `${selection.nodes.length}개 항목`
  ).slice(0, 48);
  return {
    id: crypto.randomUUID(),
    name,
    doc: {
      title: name,
      nodes: selection.nodes.map((n: Doc["nodes"][number]) => ({
        ...n,
        x: n.x - bounds.x,
        y: n.y - bounds.y,
        font: n.font ?? doc.font ?? DEFAULT_BOARD_FONT,
        fontSize: n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE,
        lineHeight: n.lineHeight ?? doc.lineHeight ?? DEFAULT_BOARD_LINE_HEIGHT,
      })),
      edges: selection.edges,
    },
  };
}
export function insertSavedAsset(
  asset: SavedAsset,
  doc: Doc,
  point: { x: number; y: number },
) {
  const pasted = pasteBoardSelection(
    JSON.stringify({
      type: "whole-board/clipboard",
      version: 1,
      nodes: asset.doc.nodes,
      edges: asset.doc.edges,
    }),
    doc,
    0,
  );
  if (!pasted) throw Error("보관한 항목을 불러오지 못했어요.");
  const ids = new Set<string>(pasted.ids);
  const bounds = selectionBounds(
    pasted.doc.nodes.filter((n) => ids.has(n.id)),
  )!;
  const dx = point.x - bounds.x - bounds.w / 2,
    dy = point.y - bounds.y - bounds.h / 2;
  return {
    ids: pasted.ids,
    doc: {
      ...pasted.doc,
      nodes: pasted.doc.nodes.map((n) =>
        ids.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n,
      ),
    },
  };
}
