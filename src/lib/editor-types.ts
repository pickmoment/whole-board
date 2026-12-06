import type { PathPart } from "./vector-path";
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

type DragOrigin = {
  startX: number;
  startY: number;
  view: View;
  nodes: Item[];
  moved?: boolean;
};

/** Every gesture carries the fields its handler requires. */
export type BoardDrag = DragOrigin &
  (
    | { type: "pan" | "scene-region" }
    | { type: "node" | "marquee"; ids: string[] }
    | { type: "pen"; id: string }
    | {
        type: "resize";
        id: string;
        corner: ResizeCorner;
        resizeAxis?: "x" | "y";
      }
    | {
        type: "group-resize";
        ids: string[];
        bounds: Bounds;
        corner: ResizeCorner;
      }
    | {
        type: "rotate";
        ids: string[];
        pivot: { x: number; y: number };
        startAngle: number;
      }
    | { type: "connect"; id: string; port?: Port }
    | { type: "path-anchor"; pointIndex: number }
    | { type: "path-edit"; id: string; pointIndex: number; pathPart: PathPart }
  );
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
