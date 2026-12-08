import type { ShapeOptions } from "./basic-shapes";
import type { ArrowHead } from "./arrowheads";
import type { BoardBackground } from "./board-background";
import type { FontId } from "./fonts";
import type { Port } from "./selection-geometry";
import type { PathAnchor } from "./vector-path";
export type Kind =
  | "text"
  | "sticky"
  | "rect"
  | "ellipse"
  | "diamond"
  | "triangle"
  | "arrow"
  | "icon"
  | "mermaid"
  | "math"
  | "chart"
  | "graph"
  | "frame"
  | "pen"
  | "path"
  | "image"
  | "canvas"
  | "embed"
  | "mindmap"
  | "flashcard"
  | "todo"
  | "calendar";
export type Item = ShapeOptions & {
  id: string;
  type: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  fontSize?: number;
  icon?: string;
  emoji?: string;
  points?: number[][];
  variant?: "column" | "tree";
  scale?: number;
  rotation?: number;
  groupId?: string;
  layerId?: string;
  font?: FontId;
  lineHeight?: number;
  opacity?: number;
  strokeWidth?: number;
  fillColor?: string;
  textBackground?: boolean;
  textAlign?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  autoFit?: "both" | "height" | "width";
  richText?: string;
  imageSrc?: string;
  path?: PathAnchor[];
  closed?: boolean;
};
export type Edge = {
  text?: string;
  id: string;
  from: string;
  to: string;
  color: string;
  strokeWidth?: number;
  strokeStyle?: "solid" | "dashed" | "dotted";
  startArrow?: ArrowHead;
  endArrow?: ArrowHead;
  fromPort?: Port;
  toPort?: Port;
};
export type View = { x: number; y: number; zoom: number };
export type BookmarkTarget =
  | { type: "item" | "group"; id: string }
  | { type: "selection"; itemIds: string[] };
export type BoardBookmark = {
  id: string;
  title: string;
  target: BookmarkTarget;
};
export type BoardScene = {
  id: string;
  title: string;
  script?: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type BoardJourney = {
  id: string;
  title: string;
  scenes: BoardScene[];
};
export type BoardLayer = {
  id: string;
  name: string;
  visibility: "visible" | "hidden" | "dimmed";
  opacity?: number;
  locked: boolean;
  dimmedOpacity?: number;
};
export type Doc = {
  bookmarks?: BoardBookmark[];
  layers?: BoardLayer[];
  background?: BoardBackground;
  scenes?: BoardScene[];
  journeys?: BoardJourney[];
  activeJourneyId?: string;
  nodes: Item[];
  edges: Edge[];
  title: string;
  font?: FontId;
  fontSize?: number;
  lineHeight?: number;
};
export type StoredBoard = { id: string; doc: Doc; view?: View };
export type Workspace = { activeId: string; boards: StoredBoard[] };
