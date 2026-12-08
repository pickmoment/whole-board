import { DEFAULT_BOARD_LINE_HEIGHT } from "./board-defaults";
import type { Doc, Item } from "./board-types";

/** Explicit item and board typography take precedence over app defaults. */
export function itemLineHeight(
  node: Pick<Item, "type" | "variant" | "lineHeight">,
  doc: Pick<Doc, "lineHeight">,
) {
  return node.lineHeight ?? doc.lineHeight ?? DEFAULT_BOARD_LINE_HEIGHT;
}

/** One capability map shared by the properties UI and its text-size conversion. */
export function typographyControls(
  node: Pick<Item, "type" | "variant">,
  isDataSheet = false,
) {
  if (["pen", "path", "image", "canvas", "embed"].includes(node.type))
    return null;
  const diagram = node.type === "mindmap" || node.type === "mermaid";
  const column = node.type === "frame" && node.variant === "column";
  const tree = node.type === "text" && node.variant === "tree";
  const textBox =
    [
      "text",
      "sticky",
      "rect",
      "ellipse",
      "diamond",
      "triangle",
      "arrow",
      "frame",
    ].includes(node.type) &&
    !column &&
    !tree;
  return {
    lineHeight:
      !diagram &&
      node.type !== "icon" &&
      (node.type !== "chart" || isDataSheet),
    horizontal: textBox || isDataSheet,
    vertical: textBox,
    sizeMultiplier:
      node.type === "icon" ? 0.75 : node.type === "frame" && !column ? 1.8 : 1,
    note:
      node.type === "icon"
        ? "아이콘 아래 캡션에 적용돼요."
        : node.type === "graph"
          ? "함수 식에 적용돼요."
          : node.type === "math"
            ? "수식과 계산 결과에 비례해서 적용돼요."
            : node.type === "calendar"
              ? "제목·달·요일·날짜·휴일·키워드·월간 목표에 비례해서 적용돼요. 팝업 조작 UI와 스티커 크기는 유지돼요."
              : node.type === "chart" && !isDataSheet
                ? "제목·축·범례에 비례해서 적용돼요. 줄 간격은 자동으로 배치해요."
                : diagram
                  ? "글꼴과 크기를 기준으로 다이어그램을 배치하며, 줄 간격은 자동으로 조절해요."
                  : "",
  };
}
