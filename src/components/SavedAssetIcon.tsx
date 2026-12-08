import {
  Type,
  StickyNote,
  Square,
  Circle,
  Diamond,
  Triangle,
  ArrowBigRight,
  Image,
  Code2,
  GitBranch,
  Sigma,
  Table2,
  ChartSpline,
  Pencil,
  PenTool,
  Group,
  LayoutGrid,
  Box,
  PanelsTopLeft,
  Network,
  BookOpen,
  ListTodo,
  CalendarDays,
} from "lucide-react";
import type { SavedAsset } from "../lib/saved-assets";
import { iconMap } from "../lib/vector-assets";
const symbols = {
  text: Type,
  sticky: StickyNote,
  rect: Square,
  ellipse: Circle,
  diamond: Diamond,
  triangle: Triangle,
  arrow: ArrowBigRight,
  image: Image,
  canvas: Code2,
  embed: PanelsTopLeft,
  mindmap: Network,
  flashcard: BookOpen,
  todo: ListTodo,
  calendar: CalendarDays,
  mermaid: GitBranch,
  math: Sigma,
  graph: ChartSpline,
  chart: Table2,
  pen: Pencil,
  path: PenTool,
  frame: LayoutGrid,
};
export function SavedAssetIcon({ asset }: { asset: SavedAsset }) {
  if (asset.doc.nodes.length > 1)
    return <Group size={13} aria-label="여러 항목 묶음" />;
  const node = asset.doc.nodes[0];
  if (node?.emoji)
    return (
      <span className="saved-asset-emoji" aria-label="이모지">
        {node.emoji}
      </span>
    );
  const Icon =
    node?.type === "icon"
      ? iconMap[node.icon || ""] || Box
      : symbols[node?.type as keyof typeof symbols] || Box;
  return (
    <Icon
      size={13}
      aria-label={
        node?.type === "canvas" ? "JS Canvas" : node?.type || "저장한 항목"
      }
    />
  );
}
