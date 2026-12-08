import { arrowHeads } from "./arrowheads";
import { validBackground } from "./board-background";
import { isEmbeddedImage } from "./rich-text";
import type { Doc } from "./board-types";
import { isFontId } from "./fonts";
import { validAnchor } from "./vector-path";
import { validBookmarks } from "./board-bookmarks";
import { validJourneys, validScenes } from "./presentation";
export function validDoc(d: unknown): d is Doc {
  if (!d || typeof d !== "object") return false;
  const a = d as Doc;
  return (
    typeof a.title === "string" &&
    (a.bookmarks === undefined || validBookmarks(a.bookmarks)) &&
    (a.layers === undefined ||
      (Array.isArray(a.layers) &&
        a.layers.length > 0 &&
        a.layers.length <= 100 &&
        new Set(a.layers.map((layer) => layer?.id)).size === a.layers.length &&
        a.layers.every(
          (layer) =>
            layer &&
            typeof layer.id === "string" &&
            layer.id.length > 0 &&
            typeof layer.name === "string" &&
            layer.name.trim().length > 0 &&
            layer.name.length <= 100 &&
            ["visible", "hidden", "dimmed"].includes(layer.visibility) &&
            (layer.opacity === undefined ||
              (Number.isFinite(layer.opacity) &&
                layer.opacity >= 0 &&
                layer.opacity <= 1)) &&
            (layer.dimmedOpacity === undefined ||
              (Number.isFinite(layer.dimmedOpacity) &&
                layer.dimmedOpacity > 0 &&
                layer.dimmedOpacity < 1)) &&
            typeof layer.locked === "boolean",
        ))) &&
    (a.background === undefined || validBackground(a.background)) &&
    (a.scenes === undefined || validScenes(a.scenes)) &&
    validJourneys(a) &&
    (a.font === undefined || isFontId(a.font)) &&
    (a.fontSize === undefined ||
      (Number.isFinite(a.fontSize) && a.fontSize > 0)) &&
    (a.lineHeight === undefined ||
      (Number.isFinite(a.lineHeight) && a.lineHeight > 0)) &&
    Array.isArray(a.nodes) &&
    a.nodes.length <= 2000 &&
    a.nodes.every(
      (n) =>
        n != null &&
        typeof n.id === "string" &&
        (n.layerId === undefined ||
          (typeof n.layerId === "string" && n.layerId.length > 0)) &&
        (a.layers === undefined ||
          a.layers.some((layer) => layer.id === (n.layerId ?? "default"))) &&
        [
          "text",
          "sticky",
          "rect",
          "ellipse",
          "diamond",
          "triangle",
          "arrow",
          "icon",
          "mermaid",
          "math",
          "chart",
          "graph",
          "frame",
          "pen",
          "path",
          "image",
          "canvas",
          "embed",
          "mindmap",
          "flashcard",
          "todo",
          "calendar",
        ].includes(n.type) &&
        ["x", "y", "w", "h"].every((k) => Number.isFinite(n[k as "x"])) &&
        n.w > 0 &&
        n.h > 0 &&
        typeof n.text === "string" &&
        typeof n.color === "string" &&
        (n.emoji === undefined ||
          (typeof n.emoji === "string" &&
            n.emoji.length > 0 &&
            n.emoji.length <= 64)) &&
        (n.font === undefined || isFontId(n.font)) &&
        (n.richText === undefined ||
          (typeof n.richText === "string" && n.richText.length <= 2_000_000)) &&
        (n.type !== "image" || isEmbeddedImage(n.imageSrc)) &&
        (n.imageSrc === undefined || isEmbeddedImage(n.imageSrc)) &&
        (n.textBackground === undefined ||
          typeof n.textBackground === "boolean") &&
        (n.autoFit === undefined ||
          ["both", "height", "width"].includes(n.autoFit)) &&
        (n.verticalAlign === undefined ||
          ["top", "middle", "bottom"].includes(n.verticalAlign)) &&
        (n.textAlign === undefined ||
          ["left", "center", "right"].includes(n.textAlign)) &&
        (n.fillColor === undefined ||
          (typeof n.fillColor === "string" &&
            (n.fillColor === "none" ||
              /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(
                n.fillColor,
              )))) &&
        (n.strokeWidth === undefined ||
          (Number.isFinite(n.strokeWidth) &&
            n.strokeWidth > 0 &&
            n.strokeWidth <= 10000)) &&
        (n.opacity === undefined ||
          (Number.isFinite(n.opacity) && n.opacity >= 0 && n.opacity <= 1)) &&
        (n.fontSize === undefined || Number.isFinite(n.fontSize)) &&
        (n.lineHeight === undefined ||
          (Number.isFinite(n.lineHeight) && n.lineHeight > 0)) &&
        (n.scale === undefined || (Number.isFinite(n.scale) && n.scale > 0)) &&
        (n.rotation === undefined || Number.isFinite(n.rotation)) &&
        (n.rotateText === undefined || typeof n.rotateText === "boolean") &&
        (n.cornerRadius === undefined ||
          (Number.isFinite(n.cornerRadius) &&
            n.cornerRadius >= 0 &&
            n.cornerRadius <= 1000)) &&
        (n.arrowHeadLength === undefined ||
          (Number.isFinite(n.arrowHeadLength) &&
            n.arrowHeadLength >= 0.1 &&
            n.arrowHeadLength <= 0.8)) &&
        (n.arrowShaftWidth === undefined ||
          (Number.isFinite(n.arrowShaftWidth) &&
            n.arrowShaftWidth >= 0.1 &&
            n.arrowShaftWidth <= 0.9)) &&
        (n.groupId === undefined ||
          (typeof n.groupId === "string" && n.groupId.length > 0)) &&
        (n.path === undefined ||
          (Array.isArray(n.path) && n.path.every(validAnchor))) &&
        (n.closed === undefined || typeof n.closed === "boolean") &&
        (n.points === undefined ||
          (Array.isArray(n.points) &&
            n.points.every(
              (p) =>
                Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
            ))),
    ) &&
    Array.isArray(a.edges) &&
    a.edges.every(
      (e) =>
        e != null &&
        typeof e.id === "string" &&
        (e.text === undefined ||
          (typeof e.text === "string" && e.text.length <= 500)) &&
        typeof e.from === "string" &&
        typeof e.to === "string" &&
        typeof e.color === "string" &&
        (e.strokeWidth === undefined ||
          (Number.isFinite(e.strokeWidth) &&
            e.strokeWidth > 0 &&
            e.strokeWidth <= 32)) &&
        (e.strokeStyle === undefined ||
          ["solid", "dashed", "dotted"].includes(e.strokeStyle)) &&
        (e.startArrow === undefined ||
          arrowHeads.some(([type]) => type === e.startArrow)) &&
        (e.endArrow === undefined ||
          arrowHeads.some(([type]) => type === e.endArrow)) &&
        (e.fromPort === undefined ||
          ["top", "right", "bottom", "left"].includes(e.fromPort)) &&
        (e.toPort === undefined ||
          ["top", "right", "bottom", "left"].includes(e.toPort)),
    )
  );
}
