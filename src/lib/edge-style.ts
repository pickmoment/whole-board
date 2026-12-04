import type { Edge } from "./board-types";
export const DEFAULT_EDGE_STYLE = {
  color: "#82907f",
  startArrow: "none" as const,
  endArrow: "open" as const,
  strokeWidth: 1.5,
  strokeStyle: "solid" as const,
};
export function edgeDash(edge: Pick<Edge, "strokeWidth" | "strokeStyle">) {
  const w = edge.strokeWidth ?? 1.5;
  return edge.strokeStyle === "dashed"
    ? `${w * 5} ${w * 3}`
    : edge.strokeStyle === "dotted"
      ? `0 ${w * 3}`
      : undefined;
}
