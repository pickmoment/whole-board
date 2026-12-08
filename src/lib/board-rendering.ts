import { DEFAULT_BOARD_FONT_SIZE } from "./board-defaults";
import type { CSSProperties } from "react";
import { itemZIndex, layerOpacity, type BoardIndex } from "./board-layers";
import type { Doc, Edge, Item } from "./board-types";
import { paintColor, textBackgroundColor, textBackgroundInk } from "./colors";
import { fontFamily } from "./fonts";
import { connectionPoint, itemRotation } from "./selection-geometry";
import { itemLineHeight } from "./typography";
import {
  isBasicShape,
  roundedShapePath,
  shapeCornerRadius,
  shapePoints,
  shapeTextBox,
} from "./basic-shapes";

const origin = { x: 0, y: 0 };

/** Shared appearance for the live board, scene thumbnails and AI previews. */
export function boardItemStyle(
  doc: Doc,
  node: Item,
  offset = origin,
  index?: BoardIndex,
): CSSProperties {
  const scale = node.scale ?? 1;
  const w = node.w / scale,
    h = node.h / scale;
  const polygon = shapePoints(node.type, 100, 100, node);
  const roundedPath = roundedShapePath(node, w, h);
  const textBox = shapeTextBox(node, w, h);
  const keepTextHorizontal =
    isBasicShape(node.type) && node.rotateText === false;
  return {
    borderRadius:
      node.type === "rect"
        ? Math.min(shapeCornerRadius(node), w / 2, h / 2)
        : undefined,
    "--item-text-transform": keepTextHorizontal
      ? `rotate(${-itemRotation(node)}deg)`
      : undefined,
    "--item-text-editor-origin": `${textBox.x + textBox.w / 2}px ${textBox.y + textBox.h / 2}px`,
    "--shape-content-padding":
      node.type === "arrow" ? textBox.padding : undefined,
    "--shape-clip": roundedPath
      ? `path("${roundedPath}")`
      : polygon
        ? `polygon(${polygon
            .split(" ")
            .map((point) =>
              point
                .split(",")
                .map((value) => `${value}%`)
                .join(" "),
            )
            .join(",")})`
        : undefined,
    left: node.x - offset.x,
    top: node.y - offset.y,
    width: node.w / scale,
    height: node.h / scale,
    transform: `translate(${node.w / 2}px,${node.h / 2}px) rotate(${itemRotation(node)}deg) translate(${-node.w / 2}px,${-node.h / 2}px) scale(${scale})`,
    transformOrigin: "0 0",
    background:
      node.type === "text"
        ? textBackgroundColor(node)
        : [
              "pen",
              "path",
              "diamond",
              "triangle",
              "arrow",
              "image",
              "mindmap",
            ].includes(node.type)
          ? "transparent"
          : paintColor(node.color, node.opacity),
    color: ["flashcard", "todo", "calendar"].includes(node.type)
      ? textBackgroundInk(
          { ...node, textBackground: true },
          doc.background?.color,
        )
      : node.type === "text"
        ? textBackgroundInk(node, doc.background?.color)
        : node.color === "#243e35" && (node.opacity ?? 1) > 0.6
          ? "#fff"
          : undefined,
    "--node-color": paintColor(node.color, node.opacity),
    "--item-font": fontFamily(node.font || doc.font),
    "--item-font-size": `${node.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px`,
    "--item-line-height": itemLineHeight(node, doc),
    "--item-text-align": node.textAlign,
    "--item-vertical-align":
      node.verticalAlign === "top"
        ? "flex-start"
        : node.verticalAlign === "bottom"
          ? "flex-end"
          : node.verticalAlign === "middle"
            ? "center"
            : undefined,
    textAlign: node.textAlign,
    fontFamily: fontFamily(node.font || doc.font),
    zIndex: itemZIndex(doc, node, index),
    opacity: layerOpacity(doc, node, index),
  } as CSSProperties;
}

export function edgeGeometry(
  edge: Edge,
  from: Item,
  to: Item,
  offset = origin,
) {
  const right = to.x + to.w / 2 >= from.x + from.w / 2;
  const start = connectionPoint(from, edge.fromPort ?? right);
  const end = connectionPoint(to, edge.toPort ?? !right);
  const length = Math.max(45, Math.hypot(end.x - start.x, end.y - start.y) / 2);
  const path = `M${start.x - offset.x} ${start.y - offset.y} C${start.x + start.dx * length - offset.x} ${start.y + start.dy * length - offset.y},${end.x + end.dx * length - offset.x} ${end.y + end.dy * length - offset.y},${end.x - offset.x} ${end.y - offset.y}`;
  // Cubic Bezier midpoint at t=0.5, including both control points.
  const label = {
    x:
      (start.x + end.x) / 2 + (3 * length * (start.dx + end.dx)) / 8 - offset.x,
    y:
      (start.y + end.y) / 2 + (3 * length * (start.dy + end.dy)) / 8 - offset.y,
  };
  return { start, end, length, path, label };
}
