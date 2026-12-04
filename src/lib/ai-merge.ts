import type { AIProposal } from "./ai";
import type { Doc } from "./board-types";

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => same(v, b[i]))
    );
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every(
    (key) => same(left[key], right[key]),
  );
}

/** Rebase AI changes onto the latest board. Only overlapping edits prefer AI. */
export function mergeAIProposal(
  proposal: AIProposal,
  original: Doc,
  current: Doc,
): { doc: Doc; conflicts: string[] } {
  const conflicts = new Set<string>();
  function mergeObject<T extends object>(
    base: T,
    latest: T,
    next: T,
    label: string,
  ): T {
    const result = { ...latest };
    for (const key of Object.keys({
      ...base,
      ...latest,
      ...next,
    }) as (keyof T)[]) {
      if (same(base[key], next[key])) continue;
      if (!same(latest[key], base[key]) && !same(latest[key], next[key]))
        conflicts.add(label);
      if (key in next) result[key] = next[key];
      else delete result[key];
    }
    return result;
  }
  function mergeItems<T extends { id: string; type?: string }>(
    base: T[],
    latest: T[],
    next: T[],
    label: string,
  ): T[] {
    const before = new Map(base.map((item) => [item.id, item]));
    const now = new Map(latest.map((item) => [item.id, item]));
    const after = new Map(next.map((item) => [item.id, item]));
    const output: T[] = [];
    // Preserve current stacking order and append newly generated items.
    for (const id of new Set([...now.keys(), ...after.keys()])) {
      const old = before.get(id),
        manual = now.get(id),
        ai = after.get(id);
      if (same(old, ai)) {
        if (manual) output.push(manual);
      } else if (same(old, manual) || same(manual, ai)) {
        if (ai) output.push(ai);
      } else if (
        old &&
        manual &&
        ai &&
        old.type === manual.type &&
        old.type === ai.type
      ) {
        output.push(mergeObject(old, manual, ai, label + id));
      } else {
        conflicts.add(label + id);
        if (ai) output.push(ai);
      }
    }
    return output;
  }
  const nodes = mergeItems(
    original.nodes,
    current.nodes,
    proposal.doc.nodes,
    "node:",
  );
  const ids = new Set(nodes.map((node) => node.id));
  const edges = mergeItems(
    original.edges,
    current.edges,
    proposal.doc.edges,
    "edge:",
  ).filter((edge) => {
    if (ids.has(edge.from) && ids.has(edge.to)) return true;
    const before = original.edges.find((item) => item.id === edge.id);
    if (!same(before, edge)) conflicts.add("edge:" + edge.id);
    return false;
  });
  const { nodes: _baseNodes, edges: _baseEdges, ...baseSettings } = original;
  const {
    nodes: _latestNodes,
    edges: _latestEdges,
    ...latestSettings
  } = current;
  const {
    nodes: _nextNodes,
    edges: _nextEdges,
    ...nextSettings
  } = proposal.doc;
  const settings = mergeObject(
    baseSettings,
    latestSettings,
    nextSettings,
    "board",
  );
  return { doc: { ...settings, nodes, edges }, conflicts: [...conflicts] };
}
