import type { PathPart } from "../components/PathHandles";
import type { AIProposal } from "./ai";
import type { Doc, Edge, Item, View } from "./board-types";
import type { Bounds, Port } from "./selection-geometry";
export type Tool =
  "select" | "hand" | "text" | "sticky" | "connect" | "pen" | "path";
export type Panel =
  | "templates"
  | "saved-assets"
  | "icons"
  | "shapes"
  | "math"
  | "mermaid"
  | "boards"
  | "journey"
  | null;
export const resizeCorners = [
  { id: "tl", label: "왼쪽 위", sx: -1, sy: -1 },
  { id: "tr", label: "오른쪽 위", sx: 1, sy: -1 },
  { id: "bl", label: "왼쪽 아래", sx: -1, sy: 1 },
  { id: "br", label: "오른쪽 아래", sx: 1, sy: 1 },
] as const;
export type ResizeCorner = (typeof resizeCorners)[number]["id"];
export function resizeCornerCursor(
  corner: (typeof resizeCorners)[number],
  rotation = 0,
) {
  const angle = (Math.atan2(corner.sy, corner.sx) * 180) / Math.PI + rotation;
  const index = ((Math.round(angle / 45) % 4) + 4) % 4;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][index];
}

export type BoardDrag = {
  type:
    | "pan"
    | "node"
    | "pen"
    | "resize"
    | "marquee"
    | "group-resize"
    | "rotate"
    | "connect"
    | "path-anchor"
    | "path-edit"
    | "scene-region";
  startX: number;
  startY: number;
  view: View;
  nodes: Item[];
  ids?: string[];
  moved?: boolean;
  id?: string;
  bounds?: Bounds;
  pivot?: { x: number; y: number };
  startAngle?: number;
  port?: Port;
  pointIndex?: number;
  pathPart?: PathPart;
  resizeAxis?: "x" | "y";
  corner?: ResizeCorner;
};
export type TouchGesture = {
  points: Map<number, { x: number; y: number }>;
  pinching: boolean;
  start: { distance: number; x: number; y: number; view: View } | null;
  restore: (() => void) | null;
};

export type AIReview = {
  proposal: AIProposal;
  original: Doc;
  onApplied: () => void;
};
export type EdgeStyle = Pick<
  Edge,
  "color" | "strokeWidth" | "strokeStyle" | "startArrow" | "endArrow"
>;
