import type { BoardLayer, Doc, Item } from "./board-types";

export const DEFAULT_LAYER_ID = "default";
const DEFAULT_LAYERS: BoardLayer[] = [
  {
    id: DEFAULT_LAYER_ID,
    name: "기본",
    visibility: "visible",
    locked: false,
  },
];
export const boardLayers = (doc: Doc): BoardLayer[] => {
  const layers = doc.layers ?? DEFAULT_LAYERS;
  const legacyDefault = layers.find(
    (layer) => layer.id === DEFAULT_LAYER_ID && layer.name === "기본 레이어",
  );
  return legacyDefault
    ? layers.map((layer) =>
        layer === legacyDefault ? { ...layer, name: "기본" } : layer,
      )
    : layers;
};
/** Build once per document revision, then share across selection and rendering. */
export function createBoardIndex(doc: Doc) {
  const layers = boardLayers(doc);
  const nodesById = new Map(doc.nodes.map((node) => [node.id, node]));
  const layersById = new Map(layers.map((layer) => [layer.id, layer]));
  const layerOrder = new Map(layers.map((layer, index) => [layer.id, index]));
  const blockedGroups = new Set<string>();
  const editableIds = new Set<string>();
  for (const node of doc.nodes) {
    const layer = layersById.get(itemLayerId(node)) ?? layers[0];
    if (!layer.locked && layerDisplayOpacity(layer) > 0)
      editableIds.add(node.id);
    else if (node.groupId) blockedGroups.add(node.groupId);
  }
  for (const node of doc.nodes) {
    if (node.groupId && blockedGroups.has(node.groupId))
      editableIds.delete(node.id);
  }
  return { nodesById, layersById, layerOrder, editableIds };
}
export type BoardIndex = ReturnType<typeof createBoardIndex>;

export const itemLayerId = (item: Item) => item.layerId ?? DEFAULT_LAYER_ID;
export function itemLayer(doc: Doc, item: Item, index?: BoardIndex) {
  if (index)
    return index.layersById.get(itemLayerId(item)) ?? boardLayers(doc)[0];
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
export const layerOpacity = (doc: Doc, item: Item, index?: BoardIndex) =>
  layerDisplayOpacity(itemLayer(doc, item, index));
export const isItemVisible = (doc: Doc, item: Item, index?: BoardIndex) =>
  layerOpacity(doc, item, index) > 0;
export function isItemEditable(doc: Doc, item: Item, index?: BoardIndex) {
  if (index) return index.editableIds.has(item.id);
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
export function orderedLayerItems(doc: Doc, index = createBoardIndex(doc)) {
  const order = (item: Item) => index.layerOrder.get(itemLayerId(item)) ?? 0;
  return [...doc.nodes].sort(
    (a, b) =>
      order(a) - order(b) ||
      Number(b.type === "frame") - Number(a.type === "frame"),
  );
}

/** All editing entry points share insertion routing and locked-content protection. */
export function applyLayerEdit(before: Doc, after: Doc, activeId: string): Doc {
  if (before === after) return before;
  const index = createBoardIndex(before);
  const previous = index.nodesById;
  const protectedIds = new Set(
    before.nodes
      .filter((node) => !index.editableIds.has(node.id))
      .map((node) => node.id),
  );
  const nodes = after.nodes.map((node) => {
    if (protectedIds.has(node.id)) return previous.get(node.id)!;
    if (previous.has(node.id)) return node;
    return { ...node, layerId: activeId };
  });
  const nodeIds = new Set(nodes.map((node) => node.id));
  for (const node of before.nodes) {
    if (protectedIds.has(node.id) && !nodeIds.has(node.id)) {
      nodes.push(node);
      nodeIds.add(node.id);
    }
  }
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

export function itemZIndex(doc: Doc, item: Item, index?: BoardIndex) {
  const order = index
    ? (index.layerOrder.get(itemLayerId(item)) ?? 0)
    : Math.max(
        0,
        boardLayers(doc).findIndex((layer) => layer.id === itemLayerId(item)),
      );
  return order * 3 + (item.type === "frame" ? 0 : 2);
}
export function edgeZIndex(doc: Doc, from: Item, to: Item, index?: BoardIndex) {
  return (
    Math.max(
      itemZIndex(doc, { ...from, type: "frame" }, index),
      itemZIndex(doc, { ...to, type: "frame" }, index),
    ) + 1
  );
}
