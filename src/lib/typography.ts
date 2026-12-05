import type { Doc, Item } from "./board-types";

/** Tree outlines use tighter defaults while explicit typography stays intact. */
export function itemLineHeight(
  node: Pick<Item, "type" | "variant" | "lineHeight">,
  doc: Pick<Doc, "lineHeight">,
) {
  return (
    node.lineHeight ??
    doc.lineHeight ??
    (node.type === "text" && node.variant === "tree" ? 1.5 : 1.8)
  );
}
