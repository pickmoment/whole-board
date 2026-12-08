import type { RefObject } from "react";
import type { Doc, Item, BoardLayer } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import {
  boardLayers,
  itemLayer,
  layerDisplayOpacity,
  orderedLayerItems,
} from "../lib/board-layers";
import { uid } from "../lib/id";

type Props = {
  doc: Doc;
  docRef: RefObject<Doc>;
  layers: BoardLayer[];
  selected: string[];
  commit: ReturnType<typeof createBoardCommands>["commit"];
  updateDocument: ReturnType<typeof createBoardCommands>["updateDocument"];
  setChosenLayerId: (id: string) => void;
  resetSelectionInteraction: () => void;
  expandEditableSelection: (nodes: Item[], ids: string[]) => string[];
};

export function useLayerActions({
  doc,
  docRef,
  layers,
  selected,
  commit,
  updateDocument,
  setChosenLayerId,
  resetSelectionInteraction,
  expandEditableSelection,
}: Props) {
  const changeLayer = (
    id: string,
    patch: Partial<BoardLayer>,
    history = true,
  ) => {
    const update = (d: Doc) => ({
      ...d,
      layers: boardLayers(d).map((layer) =>
        layer.id === id ? { ...layer, ...patch } : layer,
      ),
    });
    if (history) commit(update, "layers");
    else updateDocument(update, "layers");
    resetSelectionInteraction();
  };
  const showOnlyLayer = (id: string) => {
    const currentLayers = boardLayers(docRef.current);
    if (!currentLayers.some((layer) => layer.id === id)) return;
    const nextLayers = currentLayers.map((layer) => ({
      ...layer,
      visibility: layer.id === id ? ("visible" as const) : ("hidden" as const),
      opacity: layerDisplayOpacity(layer) || layer.opacity || 1,
    }));
    if (
      nextLayers.some(
        (layer, index) =>
          layer.visibility !== currentLayers[index].visibility ||
          layer.opacity !== currentLayers[index].opacity,
      )
    )
      commit((d) => ({ ...d, layers: nextLayers }), "layers");
    setChosenLayerId(id);
    resetSelectionInteraction();
  };
  const unlockOnlyLayer = (id: string) => {
    const currentLayers = boardLayers(docRef.current);
    if (!currentLayers.some((layer) => layer.id === id)) return;
    const nextLayers = currentLayers.map((layer) => ({
      ...layer,
      locked: layer.id !== id,
    }));
    if (
      nextLayers.some(
        (layer, index) => layer.locked !== currentLayers[index].locked,
      )
    )
      commit((d) => ({ ...d, layers: nextLayers }), "layers");
    setChosenLayerId(id);
    resetSelectionInteraction();
  };
  const addLayer = () => {
    if (layers.length >= 100) return;
    const names = new Set(layers.map((layer) => layer.name));
    let number = 1;
    while (names.has(String(number))) number++;
    const layer = {
      id: uid(),
      name: String(number),
      visibility: "visible" as const,
      locked: false,
    };
    commit((d) => ({ ...d, layers: [...boardLayers(d), layer] }), "layers");
    setChosenLayerId(layer.id);
  };
  const reorderLayer = (id: string, targetId: string) => {
    const next = [...boardLayers(docRef.current)];
    const index = next.findIndex((layer) => layer.id === id);
    const target = next.findIndex((layer) => layer.id === targetId);
    if (index < 0 || target < 0 || index === target) return;
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commit((d) => ({ ...d, layers: next }), "layers");
  };
  const deleteLayer = (id: string) => {
    const current = docRef.current;
    const entries = boardLayers(current);
    const layer = entries.find((entry) => entry.id === id);
    if (entries.length < 2 || !layer || layer.locked) return;
    const removedIds = new Set(
      current.nodes
        .filter((node) => itemLayer(current, node).id === id)
        .map((node) => node.id),
    );
    commit(
      (d) => ({
        ...d,
        layers: boardLayers(d).filter((entry) => entry.id !== id),
        nodes: d.nodes.filter((node) => !removedIds.has(node.id)),
        edges: d.edges.filter(
          (edge) => !removedIds.has(edge.from) && !removedIds.has(edge.to),
        ),
      }),
      "layers",
    );
    resetSelectionInteraction();
  };
  const mergeLayerDown = (id: string) => {
    const current = docRef.current;
    const entries = boardLayers(current);
    const index = entries.findIndex((layer) => layer.id === id);
    if (index < 1 || entries[index].locked || entries[index - 1].locked) return;
    const target = entries[index - 1];
    commit(
      (d) => ({
        ...d,
        layers: boardLayers(d).filter((layer) => layer.id !== id),
        nodes: orderedLayerItems(d).map((node) =>
          itemLayer(d, node).id === id ? { ...node, layerId: target.id } : node,
        ),
      }),
      "layers",
    );
    setChosenLayerId(target.id);
    resetSelectionInteraction();
  };
  const moveSelectionToLayer = (id: string) => {
    const layer = layers.find((entry) => entry.id === id);
    if (!layer || layer.locked || layerDisplayOpacity(layer) === 0) return;
    const ids = expandEditableSelection(doc.nodes, selected);
    commit((d) => ({
      ...d,
      nodes: d.nodes.map((node) =>
        ids.includes(node.id) ? { ...node, layerId: id } : node,
      ),
    }));
    setChosenLayerId(id);
  };
  return {
    changeLayer,
    showOnlyLayer,
    unlockOnlyLayer,
    addLayer,
    reorderLayer,
    deleteLayer,
    mergeLayerDown,
    moveSelectionToLayer,
  };
}
