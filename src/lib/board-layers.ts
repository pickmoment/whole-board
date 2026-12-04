import type { BoardLayer, Doc, Item } from "./board-types";

export const DEFAULT_LAYER_ID = "default";
const DEFAULT_LAYERS: BoardLayer[] = [
  {
    id: DEFAULT_LAYER_ID,
    name: "기본 레이어",
    visibility: "visible",
    locked: false,
  },
];
export const boardLayers = (doc: Doc): BoardLayer[] =>
  doc.layers ?? DEFAULT_LAYERS;
export const itemLayerId = (item: Item) => item.layerId ?? DEFAULT_LAYER_ID;
export function itemLayer(doc: Doc, item: Item) {
  return (
    boardLayers(doc).find((layer) => layer.id === itemLayerId(item)) ??
    boardLayers(doc)[0]
  );
}
export const layerDisplayOpacity = (layer: BoardLayer) =>
  layer.visibility === "hidden"
    ? 0
    : (layer.opacity ?? (layer.visibility === "dimmed" ? 0.25 : 1));
export function layerViewState(layer: BoardLayer) {
  const opacity = layerDisplayOpacity(layer);
  return opacity <= 0 ? "hidden" : opacity >= 1 ? "visible" : "dimmed";
}
export function layerOpacityChange(
  layer: BoardLayer,
  opacity: number,
): Partial<BoardLayer> {
  const current = layerDisplayOpacity(layer);
  const dimmedOpacity =
    opacity > 0 && opacity < 1
      ? opacity
      : current > 0 && current < 1
        ? current
        : layer.dimmedOpacity;
  return {
    opacity: opacity === 0 ? current || layer.opacity || 1 : opacity,
    visibility: opacity === 0 ? "hidden" : opacity === 1 ? "visible" : "dimmed",
    ...(dimmedOpacity !== undefined ? { dimmedOpacity } : {}),
  };
}
export function cycleLayerVisibility(layer: BoardLayer): Partial<BoardLayer> {
  const state = layerViewState(layer);
  if (state === "hidden")
    return { visibility: "visible", opacity: layer.opacity || 1 };
  if (state === "visible")
    return layerOpacityChange(layer, layer.dimmedOpacity ?? 0.25);
  // After restoring a hidden layer, allow the next click to reach full visibility.
  return layerOpacityChange(layer, layer.visibility === "dimmed" ? 0 : 1);
}
export const layerOpacity = (doc: Doc, item: Item) =>
  layerDisplayOpacity(itemLayer(doc, item));
export const isItemVisible = (doc: Doc, item: Item) =>
  layerDisplayOpacity(itemLayer(doc, item)) > 0;
export function isItemEditable(doc: Doc, item: Item) {
  const editable = (node: Item) => {
    const layer = itemLayer(doc, node);
    return !layer.locked && layerDisplayOpacity(layer) > 0;
  };
  return (
    editable(item) &&
    (!item.groupId ||
      doc.nodes.every(
        (node) => node.groupId !== item.groupId || editable(node),
      ))
  );
}
export function orderedLayerItems(doc: Doc) {
  const order = new Map(
    boardLayers(doc).map((layer, index) => [layer.id, index]),
  );
  return [...doc.nodes].sort(
    (a, b) =>
      (order.get(itemLayer(doc, a).id) ?? 0) -
        (order.get(itemLayer(doc, b).id) ?? 0) ||
      Number(b.type === "frame") - Number(a.type === "frame"),
  );
}

/** All editing entry points share insertion routing and locked-content protection. */
export function applyLayerEdit(before: Doc, after: Doc, activeId: string): Doc {
  const previous = new Map(before.nodes.map((node) => [node.id, node]));
  const protectedIds = new Set(
    before.nodes
      .filter((node) => !isItemEditable(before, node))
      .map((node) => node.id),
  );
  const nodes = after.nodes.map((node) => {
    if (protectedIds.has(node.id)) return previous.get(node.id)!;
    if (previous.has(node.id)) return node;
    return { ...node, layerId: activeId };
  });
  for (const node of before.nodes) {
    if (protectedIds.has(node.id) && !nodes.some((next) => next.id === node.id))
      nodes.push(node);
  }
  const nodeIds = new Set(nodes.map((node) => node.id));
  const previousEdgeIds = new Set(before.edges.map((edge) => edge.id));
  const protectedEdges = before.edges.filter(
    (edge) =>
      (protectedIds.has(edge.from) || protectedIds.has(edge.to)) &&
      nodeIds.has(edge.from) &&
      nodeIds.has(edge.to),
  );
  const edgeIds = new Set(protectedEdges.map((edge) => edge.id));
  return {
    ...after,
    layers: before.layers,
    nodes,
    edges: [
      ...after.edges.filter(
        (edge) =>
          !edgeIds.has(edge.id) &&
          nodeIds.has(edge.from) &&
          nodeIds.has(edge.to) &&
          (previousEdgeIds.has(edge.id) ||
            (!protectedIds.has(edge.from) && !protectedIds.has(edge.to))),
      ),
      ...protectedEdges,
    ],
  };
}

export function itemZIndex(doc: Doc, item: Item) {
  return (
    boardLayers(doc).findIndex(
      (layer) => layer.id === itemLayer(doc, item).id,
    ) *
      3 +
    (item.type === "frame" ? 0 : 2)
  );
}
export function edgeZIndex(doc: Doc, from: Item, to: Item) {
  return (
    Math.max(
      itemZIndex(doc, { ...from, type: "frame" }),
      itemZIndex(doc, { ...to, type: "frame" }),
    ) + 1
  );
}
