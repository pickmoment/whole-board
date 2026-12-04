import type { Doc } from "./board-types";
import { validDoc } from "./board-document";
import { expandGroupSelection } from "./grouping";
export const BOARD_CLIPBOARD_TYPE = "application/x-whole-board+json";
export function copyBoardSelection(doc: Doc, selected: string[]) {
  const ids = new Set(expandGroupSelection(doc.nodes, selected));
  return JSON.stringify({
    type: "whole-board/clipboard",
    version: 1,
    nodes: doc.nodes.filter((n) => ids.has(n.id)),
    edges: doc.edges.filter((e) => ids.has(e.from) && ids.has(e.to)),
  });
}
export function pasteBoardSelection(text: string, doc: Doc, offset: number) {
  if (text.length > 10_000_000) throw Error("클립보드 내용이 너무 큽니다.");
  const raw = JSON.parse(text);
  if (raw?.type !== "whole-board/clipboard" || raw.version !== 1) return null;
  if (
    !validDoc({ title: "", nodes: raw.nodes, edges: raw.edges }) ||
    !raw.nodes.length ||
    doc.nodes.length + raw.nodes.length > 2000
  )
    throw Error("붙여넣을 보드 요소를 확인해 주세요.");
  const nodes = raw.nodes as Doc["nodes"],
    edges = raw.edges as Doc["edges"];
  const ids = new Map(nodes.map((n) => [n.id, crypto.randomUUID()]));
  if (ids.size !== nodes.length) throw Error("항목 ID가 중복되었습니다.");
  const groups = new Map(
    nodes
      .filter((n) => n.groupId)
      .map((n) => [n.groupId!, crypto.randomUUID()]),
  );
  const pasted = nodes.map((n) => ({
    ...n,
    id: ids.get(n.id)!,
    x: n.x + offset,
    y: n.y + offset,
    ...(n.groupId ? { groupId: groups.get(n.groupId) } : {}),
  }));
  return {
    doc: {
      ...doc,
      nodes: [...doc.nodes, ...pasted],
      edges: [
        ...doc.edges,
        ...edges
          .filter((e) => ids.has(e.from) && ids.has(e.to))
          .map((e) => ({
            ...e,
            id: crypto.randomUUID(),
            from: ids.get(e.from)!,
            to: ids.get(e.to)!,
          })),
      ],
    },
    ids: pasted.map((n) => n.id),
  };
}
