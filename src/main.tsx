import { readChart, chartError, type ChartSpec } from "./lib/chart";
import { installTextDateShortcuts } from "./lib/text-date-shortcuts";
import { SheetInspector } from "./components/SheetInspector";
import { DataChart } from "./components/DataChart";
import { ChartEditor } from "./components/ChartEditor";
import { itemLineHeight } from "./lib/typography";
import { MermaidView } from "./components/MermaidView";
import { NumberInput } from "./components/NumberInput";
import { ItemContentEditor } from "./components/ItemContentEditor";
import { CodeItemEditor } from "./components/CodeItemEditor";
import { LinkText } from "./components/LinkText";
import { useModifiedTextLinks } from "./hooks/useModifiedTextLinks";
import { shortcutKey } from "./lib/keyboard-shortcuts";
import { LayersPanel } from "./components/LayersPanel";
import { BoardSearch } from "./components/BoardSearch";
import type { SearchType } from "./lib/board-search";
import {
  applyLayerEdit,
  itemZIndex,
  edgeZIndex,
  boardLayers,
  itemLayer,
  isItemEditable,
  isItemVisible,
  layerOpacity,
  layerDisplayOpacity,
  orderedLayerItems,
} from "./lib/board-layers";
import { SavedAssetIcon } from "./components/SavedAssetIcon";
import { MindMap, TreeMemo } from "./components/MindMap";
import { TreeMemoEditor } from "./components/TreeMemoEditor";
import { parseMindMap } from "./lib/mindmap";
import { EmbeddedContent, EmbedUrlEditor } from "./components/EmbeddedContent";
import { embedUrl } from "./lib/embed-url";
import { SavedAssetLibrary } from "./components/SavedAssetLibrary";
import {
  ASSETS_KEY,
  ASSET_SELECTION_TYPE,
  readSavedAssets,
  writeSavedAssets,
  createSavedAsset,
  insertSavedAsset,
  type SavedAsset,
} from "./lib/saved-assets";
import { ArrowMarker } from "./components/ArrowMarker";
import {
  arrowHeads,
  arrowMarkerSvg,
  shaftMaskSvg,
  type ArrowHead,
} from "./lib/arrowheads";
import { iconMap, vectorById } from "./lib/vector-assets";
import { AssetLibrary } from "./components/AssetLibrary";
import { emojiName } from "./lib/emoji-catalog";
import { EdgePath } from "./components/EdgePath";
import { DEFAULT_EDGE_STYLE, edgeDash } from "./lib/edge-style";
import React, {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  useMemo,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ChartColumn,
  Table2,
  ArrowDownToLine,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link,
  PenTool,
  Group,
  Ungroup,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleHelp,
  Cloud,
  Code2,
  Copy,
  Download,
  Expand,
  FileJson,
  GitBranch,
  Grid2X2,
  Hand,
  Heart,
  Image,
  PanelsTopLeft,
  LayoutGrid,
  Lightbulb,
  Maximize,
  Minimize,
  Menu,
  MessageCircle,
  Minus,
  MoreHorizontal,
  MousePointer2,
  MoveUpRight,
  MoveHorizontal,
  MoveVertical,
  ListTree,
  Network,
  PanelLeftClose,
  Pencil,
  Plus,
  Redo2,
  Rocket,
  Search,
  Shapes,
  Sparkles,
  Sticker,
  Square,
  StickyNote,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Upload,
  Users,
  Waves,
  X,
  Zap,
  Diamond,
  Sigma,
  ChartSpline,
  Leaf,
  Target,
  Flag,
  Coffee,
  Globe,
  Star,
  Mountain,
  Sun,
  Cpu,
  FlaskConical,
  Fingerprint,
  Music,
  HeartHandshake,
  LockKeyhole,
  Layers,
  Presentation,
  Keyboard,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { compileExpression, evaluateExpression } from "./lib/math-evaluation";
import { FormulaInput, MathReference } from "./components/FormulaInput";
import { MarkdownText, toggleMarkdownTask } from "./components/MarkdownText";
import { isGraphExpression } from "./lib/math-catalog";
import { useAutoFit } from "./hooks/useAutoFit";
import { useOutsideDismiss } from "./hooks/useOutsideDismiss";
import {
  selectionBounds,
  scaleSelection,
  itemRotation,
  normalizeAngle,
  rotateSelection,
  itemBounds,
  connectionPoint,
} from "./lib/selection-geometry";
import { measureTextFit, supportsTextFit } from "./lib/text-fit";
import type { Bounds, Port } from "./lib/selection-geometry";
import { expandGroupSelection, groupItems, ungroupItems } from "./lib/grouping";
import { WEB_FONTS, fontFamily, ensureWebFont } from "./lib/fonts";
import type { FontId } from "./lib/fonts";
import { inspectorPlacement } from "./lib/inspector-placement";
import {
  paintColor,
  textBackgroundColor,
  textBackgroundInk,
} from "./lib/colors";
import {
  pathData,
  normalizeAnchors,
  normalizePathItem,
  pathPointToWorld,
  worldToPathPoint,
} from "./lib/vector-path";
import type { PathAnchor } from "./lib/vector-path";
import { PathHandles } from "./components/PathHandles";
import type { PathPart } from "./components/PathHandles";
import { FontOptions } from "./components/FontOptions";
import {
  BOARD_CLIPBOARD_TYPE,
  copyBoardSelection,
  pasteBoardSelection,
} from "./lib/board-clipboard";
import { BackgroundSettings } from "./components/BackgroundSettings";
import {
  backgroundStyle,
  backgroundSvg,
  DEFAULT_BACKGROUND,
} from "./lib/board-background";
import {
  JavaScriptCanvas,
  CANVAS_EXAMPLE,
} from "./components/JavaScriptCanvas";
import { RichText, RichTextEditor } from "./components/RichText";
import { richHtmlForSvg } from "./lib/rich-text";
import { pastedTextItem, pastedImageItem } from "./lib/external-clipboard";
import { PresentationJourney } from "./components/PresentationJourney";
import { captureViewport, sceneView } from "./lib/presentation";
import { AIAssistant } from "./components/AIAssistant";
import { AIBoardPreview } from "./components/AIBoardPreview";
import type { AIProposal } from "./lib/ai";
import { mergeAIProposal } from "./lib/ai-merge";
import { validDoc } from "./lib/board-document";
import { createShareUrl, readShareHash } from "./lib/share-url";
import { DrawingPresets } from "./components/DrawingPresets";
import {
  readDrawingSettings,
  drawingStyleOnly,
  DRAWING_KEY,
} from "./lib/drawing-presets";
import "./styles.css";

import type {
  Kind,
  Item,
  Edge,
  View,
  Doc,
  StoredBoard,
  Workspace,
  BoardLayer,
} from "./lib/board-types";
type Tool = "select" | "hand" | "text" | "sticky" | "connect" | "pen" | "path";
type Panel =
  | "templates"
  | "saved-assets"
  | "icons"
  | "shapes"
  | "math"
  | "mermaid"
  | "boards"
  | "journey"
  | null;
const resizeCorners = [
  { id: "tl", label: "왼쪽 위", sx: -1, sy: -1 },
  { id: "tr", label: "오른쪽 위", sx: 1, sy: -1 },
  { id: "bl", label: "왼쪽 아래", sx: -1, sy: 1 },
  { id: "br", label: "오른쪽 아래", sx: 1, sy: 1 },
] as const;
type ResizeCorner = (typeof resizeCorners)[number]["id"];
function resizeCornerCursor(
  corner: (typeof resizeCorners)[number],
  rotation = 0,
) {
  const angle = (Math.atan2(corner.sy, corner.sx) * 180) / Math.PI + rotation;
  const index = ((Math.round(angle / 45) % 4) + 4) % 4;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][index];
}
const palette = [
  "#ffffff",
  "#f5e7a4",
  "#e1ebdd",
  "#e8e2f2",
  "#f5daca",
  "#dce9f4",
  "#f2dce4",
  "#243e35",
];
const uid = () => crypto.randomUUID();
const initialNodes: Item[] = [
  {
    id: "intro",
    type: "frame",
    x: 90,
    y: 120,
    w: 430,
    h: 215,
    text: "좋은 생각은,\n연결될 때 시작돼요.",
    color: "#e1ebdd",
  },
  {
    id: "note",
    type: "sticky",
    x: 590,
    y: 133,
    w: 206,
    h: 167,
    text: "만약 생각에\n경계가 없다면? ✨\n\n작은 질문에서 시작해 보세요.",
    color: "#f5e7a4",
    fontSize: 18,
  },
  {
    id: "idea",
    type: "icon",
    x: 852,
    y: 117,
    w: 98,
    h: 98,
    text: "",
    color: "#f5daca",
    icon: "Lightbulb",
  },
  {
    id: "caption",
    type: "text",
    x: 825,
    y: 232,
    w: 200,
    h: 44,
    text: "가능성을 발견하는 중…",
    color: "#ffffff",
    fontSize: 14,
  },
  {
    id: "label",
    type: "text",
    x: 94,
    y: 385,
    w: 400,
    h: 40,
    text: "생각을 꺼내고, 연결하고, 발전시키세요",
    color: "#ffffff",
    fontSize: 17,
  },
  {
    id: "step1",
    type: "rect",
    x: 95,
    y: 458,
    w: 164,
    h: 88,
    text: "01  발견하기\n어떤 문제가 있을까?",
    color: "#ffffff",
    fontSize: 15,
  },
  {
    id: "step2",
    type: "rect",
    x: 325,
    y: 458,
    w: 164,
    h: 88,
    text: "02  연결하기\n다른 관점으로 바라보기",
    color: "#e8e2f2",
    fontSize: 15,
  },
  {
    id: "step3",
    type: "rect",
    x: 555,
    y: 458,
    w: 164,
    h: 88,
    text: "03  만들어 보기\n작게, 일단 시작하기",
    color: "#f5daca",
    fontSize: 15,
  },
  {
    id: "graph",
    type: "graph",
    x: 813,
    y: 345,
    w: 296,
    h: 236,
    text: "sin(x)",
    color: "#ffffff",
  },
  {
    id: "hint",
    type: "text",
    x: 100,
    y: 595,
    w: 650,
    h: 34,
    text: "↳  빈 곳을 더블클릭해 첫 생각을 적어 보세요.",
    color: "#ffffff",
    fontSize: 14,
  },
];
const initialDoc: Doc = {
  title: "가능성이 자라는 곳",
  nodes: initialNodes,
  edges: [
    { id: "e1", from: "step1", to: "step2", color: "#88978b" },
    { id: "e2", from: "step2", to: "step3", color: "#88978b" },
  ],
};
function readSaved(): Doc {
  try {
    const s = JSON.parse(localStorage.getItem("thoughtspace-board") || "null");
    if (s && validDoc(s)) return s;
  } catch {}
  return initialDoc;
}
function readWorkspace(): Workspace {
  try {
    const data = JSON.parse(
      localStorage.getItem("whole-board-workspace") || "null",
    );
    if (
      data &&
      Array.isArray(data.boards) &&
      data.boards.length &&
      data.boards.every(
        (b: StoredBoard) => typeof b.id === "string" && validDoc(b.doc),
      ) &&
      data.boards.some((b: StoredBoard) => b.id === data.activeId)
    )
      return data;
  } catch {}
  const id = uid();
  return { activeId: id, boards: [{ id, doc: readSaved() }] };
}
function MathResult({ value }: { value: string }) {
  try {
    const result = evaluateExpression(value);
    return (
      <>
        {typeof result === "number"
          ? Number(result.toPrecision(10)).toLocaleString("en-US", {
              maximumFractionDigits: 8,
            })
          : String(result)}
      </>
    );
  } catch {
    return <span className="error-text">수식을 확인해 주세요</span>;
  }
}
const Graph = React.memo(function Graph({
  expression,
  color = "#59765c",
}: {
  expression: string;
  color?: string;
}) {
  let path = "",
    error = false,
    previousValid = false;
  try {
    const fn = compileExpression(expression.replace(/^y\s*=\s*/, ""));
    for (let i = 0; i <= 240; i++) {
      const x = (i / 240) * 12 - 6;
      let y: number;
      try {
        y = Number(fn.evaluate({ x }));
      } catch {
        error = true;
        break;
      }
      const py = 78 - y * 18;
      if (Number.isFinite(y) && py > -200 && py < 400) {
        path += `${previousValid ? "L" : "M"}${((i / 240) * 250 + 15).toFixed(1)},${py.toFixed(1)} `;
        previousValid = true;
      } else previousValid = false;
    }
  } catch {
    error = true;
  }
  return (
    <svg
      viewBox="0 0 280 155"
      className="graph-svg"
      aria-label={`함수 ${expression}의 그래프`}
    >
      <defs>
        <clipPath id={"plotclip" + expression.replace(/\W/g, "")}>
          <rect x="14" y="6" width="252" height="143" />
        </clipPath>
      </defs>
      {[15, 56.7, 98.3, 140, 181.7, 223.3, 265].map((x) => (
        <line key={"x" + x} x1={x} x2={x} y1="7" y2="147" stroke="#ebeeeb" />
      ))}
      {[24, 51, 78, 105, 132].map((y) => (
        <line key={"y" + y} x1="15" x2="265" y1={y} y2={y} stroke="#ebeeeb" />
      ))}
      <path d="M15 78H270M140 7V148" stroke="#b9c3ba" strokeWidth="1" />
      {!error && (
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          clipPath={`url(#plotclip${expression.replace(/\W/g, "")})`}
        />
      )}
      <text x="269" y="91" fontSize="9" fill="#53634e">
        x
      </text>
      <text x="148" y="12" fontSize="9" fill="#53634e">
        y
      </text>
      <text x="143" y="91" fontSize="8" fill="#53634e">
        0
      </text>
      <text x="260" y="91" fontSize="8" fill="#53634e">
        6
      </text>
      <text x="15" y="91" fontSize="8" fill="#53634e">
        −6
      </text>
      {error && (
        <text x="140" y="55" textAnchor="middle" fontSize="12" fill="#ad645d">
          올바른 x 함수를 입력하세요
        </text>
      )}
    </svg>
  );
});
function TextPlacementIcon({
  position,
}: {
  position: "top" | "middle" | "bottom";
}) {
  const y = position === "top" ? 5 : position === "bottom" ? 13 : 9;
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="2"
        stroke="currentColor"
        strokeWidth="1"
        opacity=".5"
      />
      <path
        d={`M6 ${y}H18M6 ${y + 3}H15M6 ${y + 6}H17`}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
function NodeContent({
  node: n,
  onTaskToggle,
  onTreeChange,
  onTreeEditStart,
  onSheetChange,
  defaultFont,
  defaultFontSize,
  boardColor,
}: {
  node: Item;
  defaultFont?: string;
  defaultFontSize?: number;
  boardColor?: string;
  onTaskToggle: (id: string, offset: number, checked: boolean) => void;
  onTreeChange?: (id: string, text: string) => void;
  onTreeEditStart?: () => void;
  onSheetChange?: (id: string, text: string) => void;
}) {
  const renderMarkdown = (text = n.text, sourceOffset = 0) => (
    <MarkdownText
      text={text}
      sourceOffset={sourceOffset}
      onTaskToggle={(offset, checked) => onTaskToggle(n.id, offset, checked)}
    />
  );
  if (n.type === "chart")
    return (
      <DataChart
        text={n.text}
        ink={textBackgroundInk({ ...n, textBackground: true }, boardColor)}
        onChange={
          onSheetChange ? (text) => onSheetChange(n.id, text) : undefined
        }
      />
    );
  if (n.type === "canvas") return <JavaScriptCanvas code={n.text} />;
  if (n.type === "text" && n.variant === "tree")
    return (
      <div className="node-text">
        <TreeMemo
          text={n.text}
          onTextChange={
            onTreeChange ? (text) => onTreeChange(n.id, text) : undefined
          }
          onEditStart={onTreeEditStart}
        />
      </div>
    );
  if (n.type === "mindmap")
    return (
      <MindMap
        text={n.text}
        color={n.color}
        opacity={n.opacity}
        font={n.font || defaultFont}
        fontSize={n.fontSize ?? defaultFontSize}
      />
    );
  if (n.type === "embed") return <EmbeddedContent url={n.text} />;
  if (n.type === "image")
    return (
      <img
        className="board-image"
        src={n.imageSrc}
        alt={n.text || "붙여넣은 이미지"}
        draggable={false}
        style={{ opacity: n.opacity ?? 1 }}
      />
    );
  if (n.richText !== undefined)
    return (
      <div className="node-text">
        <RichText html={n.richText} />
      </div>
    );
  const Icon = iconMap[n.icon || "Lightbulb"] || Lightbulb;
  const vector = vectorById.get(n.icon || "Lightbulb");
  if (n.type === "graph")
    return (
      <>
        <div className="graph-equation">
          <span>y</span> = {n.text}
        </div>
        <Graph expression={n.text} />
      </>
    );
  if (n.type === "math")
    return (
      <>
        <div className="math-expression">{n.text}</div>
        <div className="math-result">
          = <MathResult value={n.text} />
        </div>
      </>
    );
  if (n.type === "mermaid")
    return (
      <>
        <MermaidView
          source={n.text}
          font={n.font || defaultFont}
          fontSize={n.fontSize ?? defaultFontSize}
        />
      </>
    );
  if (n.type === "icon")
    return (
      <>
        {n.emoji ? (
          <div
            className="visual-emoji"
            role="img"
            aria-label={emojiName(n.emoji)}
            style={{
              fontSize: (Math.min(n.w, n.h) / (n.scale ?? 1)) * 0.82,
              opacity: n.opacity ?? 1,
            }}
          >
            {n.emoji}
          </div>
        ) : vector?.technical ? (
          <div
            className="visual-icon technical-icon"
            role="img"
            aria-label={vector.label}
            style={{ color: paintColor(n.color, n.opacity) }}
          >
            <Icon
              size={(Math.min(n.w, n.h) / (n.scale ?? 1)) * 0.84}
              strokeWidth={n.strokeWidth ?? 1.5}
            />
          </div>
        ) : (
          <div className="visual-icon">
            <Icon size={(n.w / (n.scale ?? 1)) * 0.48} strokeWidth={1.45} />
            <span className="icon-ray r1" />
            <span className="icon-ray r2" />
          </div>
        )}
        {n.text.trim() && (
          <span className="icon-caption">
            <LinkText text={n.text} />
          </span>
        )}
      </>
    );
  if (n.type === "frame" && n.variant === "column")
    return (
      <div className="column-heading">
        <span className="status-dot" />
        <LinkText text={n.text} />
        <span className="column-guide">THOUGHTS IN MOTION</span>
      </div>
    );
  if (n.type === "frame")
    return (
      <>
        <span className="frame-eyebrow">
          <span /> A LITTLE SPACE FOR BIG IDEAS
        </span>
        <div className="frame-title">{renderMarkdown()}</div>
        <span className="frame-foot">
          이곳에서, 당신의 다음 아이디어가 시작됩니다.
        </span>
        <Sparkles className="frame-spark" size={42} strokeWidth={1.2} />
        <div className="frame-orbit" />
      </>
    );
  if (n.type === "sticky")
    return (
      <div className="sticky-content">
        <div
          className="sticky-title"
          style={{ fontSize: "var(--item-font-size,16px)" }}
        >
          {renderMarkdown(n.text.split("\n\n")[0])}
        </div>
        {n.text.includes("\n\n") && (
          <div className="sticky-detail">
            {renderMarkdown(
              n.text.slice(n.text.indexOf("\n\n") + 2),
              n.text.indexOf("\n\n") + 2,
            )}
          </div>
        )}
      </div>
    );
  if (n.type === "path")
    return (
      <svg
        className="vector-path-svg"
        width="100%"
        height="100%"
        viewBox={`0 0 ${n.w / (n.scale ?? 1)} ${n.h / (n.scale ?? 1)}`}
        style={{ display: "block", overflow: "visible" }}
      >
        <path
          d={pathData(n.path || [], n.closed)}
          fill="none"
          stroke={paintColor(n.color, n.opacity)}
          strokeWidth={n.strokeWidth ?? 2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (n.type === "pen")
    return (
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${n.w / (n.scale ?? 1)} ${n.h / (n.scale ?? 1)}`}
        style={{ overflow: "visible", display: "block" }}
      >
        <polyline
          points={n.points?.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke={paintColor(n.color, n.opacity)}
          strokeWidth={n.strokeWidth ?? 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  return (
    <div
      className={"node-text " + (n.type === "diamond" ? "diamond-text" : "")}
      style={{ fontSize: "var(--item-font-size,16px)" }}
    >
      {renderMarkdown()}
    </div>
  );
}
const mermaidDefault =
  "flowchart LR\n  A[💡 아이디어] --> B{가능할까?}\n  B -->|Yes| C[🚀 실행]\n  B -->|다시 생각| A";
const templates = [
  {
    id: "brainstorm",
    name: "브레인스토밍",
    desc: "작은 생각들을 큰 아이디어로",
    category: "아이디어",
    color: "#edf0df",
    icon: BrainCircuit,
  },
  {
    id: "mindmap",
    name: "마인드맵",
    desc: "생각 사이의 연결을 발견하세요",
    category: "아이디어",
    color: "#e8e3f0",
    icon: Network,
  },
  {
    id: "kanban",
    name: "칸반 보드",
    desc: "해야 할 일부터 완료까지",
    category: "계획",
    color: "#e0e9e0",
    icon: LayoutGrid,
  },
  {
    id: "swot",
    name: "SWOT 분석",
    desc: "네 가지 관점으로 기회 찾기",
    category: "분석",
    color: "#f3e6db",
    icon: Grid2X2,
  },
  {
    id: "journey",
    name: "사용자 여정 지도",
    desc: "경험의 흐름을 한눈에",
    category: "계획",
    color: "#e3edf2",
    icon: Users,
  },
  {
    id: "math",
    name: "수학 노트",
    desc: "공식에서 그래프까지 한곳에",
    category: "분석",
    color: "#eee6da",
    icon: Sigma,
  },
];
function templateDoc(
  id: string,
  ox: number,
  oy: number,
): { nodes: Item[]; edges: Edge[] } {
  const nodes: Item[] = [],
    edges: Edge[] = [];
  const node = (
    type: Kind,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    color = "#ffffff",
    extra: Partial<Item> = {},
  ) => {
    const n = {
      id: uid(),
      type,
      x: x + ox,
      y: y + oy,
      w,
      h,
      text,
      color,
      ...extra,
    };
    nodes.push(n);
    return n.id;
  };
  const edge = (from: string, to: string) =>
    edges.push({ id: uid(), from, to, color: "#8b9b8a" });
  const title = templates.find((t) => t.id === id)?.name || "";
  node("text", 0, 0, 600, 55, title, "#ffffff", { fontSize: 28 });
  if (id === "brainstorm") {
    node(
      "text",
      0,
      65,
      600,
      40,
      "판단은 잠시 내려놓고, 떠오르는 모든 생각을 적어 보세요.",
      "#ffffff",
      { fontSize: 15 },
    );
    [
      "해결하고 싶은 문제",
      "만약에…?",
      "전혀 다른 관점",
      "가장 대담한 생각",
      "지금 할 수 있는 일",
      "더 알고 싶은 것",
    ].forEach((t, i) =>
      node(
        "sticky",
        (i % 3) * 230,
        145 + Math.floor(i / 3) * 210,
        200,
        175,
        t,
        palette[1 + (i % 5)],
      ),
    );
  }
  if (id === "mindmap") {
    const center = node("rect", 270, 220, 200, 100, "중심 아이디어", "#e1ebdd");
    ["왜 필요할까?", "어떻게 할까?", "누구를 위해?", "다음 단계는?"].forEach(
      (t, i) => {
        const n = node(
          "rect",
          i % 2 ? 550 : 0,
          i < 2 ? 80 : 390,
          190,
          85,
          t,
          palette[i + 1],
        );
        edge(center, n);
      },
    );
  }
  if (id === "kanban") {
    ["해야 할 일", "진행 중", "완료"].forEach((t, i) => {
      node(
        "frame",
        i * 255,
        95,
        235,
        390,
        t,
        ["#edf0eb", "#eeebf4", "#e3ede6"][i],
        { variant: "column" },
      );
      node(
        "sticky",
        i * 255 + 18,
        215,
        200,
        110,
        ["첫 번째 작업을 적으세요", "집중하고 있는 일", "완료한 일을 모으세요"][
          i
        ],
        palette[i + 1],
        { fontSize: 15 },
      );
    });
  }
  if (id === "swot") {
    [
      "Strengths · 강점",
      "Weaknesses · 약점",
      "Opportunities · 기회",
      "Threats · 위협",
    ].forEach((t, i) => {
      node(
        "rect",
        (i % 2) * 340,
        90 + Math.floor(i / 2) * 225,
        310,
        200,
        t,
        palette[i + 1],
        { fontSize: 20 },
      );
    });
  }
  if (id === "journey") {
    let prev = "";
    ["발견", "탐색", "결정", "사용", "공유"].forEach((t, i) => {
      const n = node("rect", i * 165, 105, 145, 80, t, palette[2 + (i % 4)]);
      if (prev) edge(prev, n);
      prev = n;
      node(
        "sticky",
        i * 165,
        240,
        145,
        150,
        "행동\n\n생각과 감정",
        palette[1],
        { fontSize: 15 },
      );
    });
  }
  if (id === "math") {
    node("math", 0, 100, 310, 165, "sqrt(3^2 + 4^2)");
    node("graph", 350, 100, 360, 290, "sin(x)");
    node(
      "sticky",
      0,
      310,
      310,
      150,
      "관찰한 패턴과 가설을 기록하세요.",
      "#f5e7a4",
    );
  }
  return { nodes, edges };
}

function App() {
  useEffect(installTextDateShortcuts, []);
  const { modifier: linkModifier, ...textLinkHandlers } =
    useModifiedTextLinks();
  const [aiEnabled, setAiEnabled] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get("ai") === "true",
  );
  const [initialWorkspace] = useState(readWorkspace);
  const [savedAssets, setSavedAssets] = useState(readSavedAssets);
  const [assetDropActive, setAssetDropActive] = useState(false);
  const [renameAssetId, setRenameAssetId] = useState<string | null>(null);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === ASSETS_KEY) setSavedAssets(readSavedAssets());
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  const [boards, setBoards] = useState(initialWorkspace.boards);
  const boardsRef = useRef(boards);
  boardsRef.current = boards;
  const [activeBoardId, setActiveBoardId] = useState(initialWorkspace.activeId);
  const activeBoardRef = useRef(activeBoardId);
  activeBoardRef.current = activeBoardId;
  const initialBoard = initialWorkspace.boards.find(
    (b) => b.id === initialWorkspace.activeId,
  )!;
  const [doc, setDoc] = useState<Doc>(initialBoard.doc);
  const docRef = useRef(doc);
  docRef.current = doc;
  const [view, setView] = useState<View>(
    initialBoard.view || { x: 0, y: 0, zoom: 1 },
  );
  const viewRef = useRef(view);
  viewRef.current = view;
  const [tool, setTool] = useState<Tool>("select");
  const [activePanel, setPanel] = useState<Panel>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const panel = activePanel ?? (journeyOpen ? "journey" : null);
  const [journeyPosition, setJourneyPosition] = useState({ x: 12, y: 56 });
  const journeyPanelRef = useRef<HTMLElement>(null);
  const journeyMove = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const [rawSelected, setSelected] = useState<string[]>([]);
  const selected = useMemo(
    () =>
      rawSelected.filter((id) =>
        doc.nodes.some((node) => node.id === id && isItemEditable(doc, node)),
      ),
    [rawSelected, doc],
  );
  const [layersOpen, setLayersOpen] = useState(false);
  const [boardSearchOpen, setBoardSearchOpen] = useState(false);
  const [boardQuery, setBoardQuery] = useState("");
  const [boardSearchTypes, setBoardSearchTypes] = useState<SearchType[]>([]);
  const closeBoardSearch = () => {
    setBoardSearchOpen(false);
    canvasRef.current?.focus({ preventScroll: true });
  };
  const [chosenLayerId, setChosenLayerId] = useState("default");
  const layers = boardLayers(doc);
  const activeLayer =
    layers.find((layer) => layer.id === chosenLayerId) ?? layers[0];
  const insertionLayer =
    !activeLayer.locked && layerDisplayOpacity(activeLayer) > 0
      ? activeLayer
      : undefined;
  const expandEditableSelection = (nodes: Item[], ids: string[]) =>
    expandGroupSelection(
      nodes.filter((node) => isItemEditable(docRef.current, node)),
      ids,
    );
  const [inspectorVisible, setInspectorVisible] = useState(true);
  const [toast, setToast] = useState("");
  const [fullscreen, setFullscreen] = useState(
    () => !!document.fullscreenElement,
  );
  useEffect(() => {
    const changed = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const [search, setSearch] = useState("");
  const [templateFilter, setTemplateFilter] = useState("전체");
  const [color, setColor] = useState("#e1ebdd");
  const [mathInput, setMathInput] = useState("sin(x)");
  const [newChart, setNewChart] = useState(false);
  const [mermaidInput, setMermaidInput] = useState(mermaidDefault);
  const [pathDraft, setPathDraft] = useState<PathAnchor[]>([]);
  const pathDraftRef = useRef(pathDraft);
  pathDraftRef.current = pathDraft;
  const [edgeStyle, setEdgeStyle] =
    useState<
      Pick<
        Edge,
        "color" | "strokeWidth" | "strokeStyle" | "startArrow" | "endArrow"
      >
    >(DEFAULT_EDGE_STYLE);
  const [edgeSelection, setEdgeSelection] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const activeEdge = doc.edges.find((e) => e.id === edgeSelection?.id);
  const [connectionTarget, setConnectionTarget] = useState<{
    id: string;
    port: Port;
  } | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [connectFromPort, setConnectFromPort] = useState<Port | undefined>();
  const [connectionPreview, setConnectionPreview] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const selectionMenuRef = useRef<HTMLDivElement>(null);
  const [selectionMenuMetrics, setSelectionMenuMetrics] = useState({
    w: 500,
    h: 42,
    canvasW: 1200,
    canvasH: 800,
  });
  const pasteSequence = useRef({ text: "", count: 0 });
  const [inspectorMetrics, setInspectorMetrics] = useState({
    w: 232,
    h: 540,
    canvasW: 1200,
    canvasH: 800,
  });
  const [drawingSettings, setDrawingSettings] = useState(readDrawingSettings);
  const drawingStyle = drawingSettings.style;
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const shareInputRef = useRef<HTMLTextAreaElement>(null);
  const shareImportStarted = useRef(false);
  const [exportOpen, setExportOpen] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(DRAWING_KEY, JSON.stringify(drawingSettings));
    } catch {}
  }, [drawingSettings]);
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [contentEditorId, setContentEditorId] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<{
    proposal: AIProposal;
    original: Doc;
    onApplied: () => void;
  } | null>(null);
  const aiPreviewResult = useMemo(() => {
    if (!aiPreview) return null;
    const result = mergeAIProposal(aiPreview.proposal, aiPreview.original, doc);
    return { ...result, doc: applyLayerEdit(doc, result.doc, activeLayer.id) };
  }, [aiPreview, doc, activeLayer.id]);
  const [boardModal, setBoardModal] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  useEffect(() => {
    const changed = () => {
      const enabled =
        new URLSearchParams(window.location.hash.slice(1)).get("ai") === "true";
      setAiEnabled(enabled);
      if (!enabled) {
        setAiOpen(false);
        setAiPreview(null);
      }
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const [deleteBoardId, setDeleteBoardId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [historyVersion, setHistoryVersion] = useState(0);
  const [presentation, setPresentation] = useState(false);
  const [presentationJourney, setPresentationJourney] = useState(false);
  const [sceneTransition, setSceneTransition] = useState(false);
  useAutoFit(doc, setDoc, editing, !aiPreview && !presentation);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneRegionMode, setSceneRegionMode] = useState(false);
  const [sceneRegion, setSceneRegion] = useState<Bounds | null>(null);
  const beforePresentationView = useRef<View | null>(null);
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const undoStack = useRef<Doc[]>([]);
  const redoStack = useRef<Doc[]>([]);
  const drag = useRef<{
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
  } | null>(null);
  const touchGesture = useRef<{
    points: Map<number, { x: number; y: number }>;
    pinching: boolean;
    start: { distance: number; x: number; y: number; view: View } | null;
    restore: (() => void) | null;
  }>({ points: new Map(), pinching: false, start: null, restore: null });
  const suppressTouchClick = useRef(false);
  const spaceRef = useRef(false);
  const suppressDoubleClick = useRef(false);
  useOutsideDismiss(
    !!panel && panel !== "journey",
    ".library-panel,[data-panel-trigger]",
    () => setPanel(null),
  );
  useOutsideDismiss(exportOpen, ".export-wrap", () => setExportOpen(false));
  useOutsideDismiss(typographyOpen, ".typography-control", () =>
    setTypographyOpen(false),
  );
  useOutsideDismiss(
    selected.length === 1 && inspectorVisible,
    ".inspector,.board-node,.rotation-overlay,.ai-panel,.ai-launcher,.ai-board-review,.tree-memo-touch-toolbar,.item-content-backdrop,.edit-code-modal",
    () => setInspectorVisible(false),
  );
  useEffect(() => setInspectorVisible(true), [selected]);
  const notify = (s: string) => {
    setToast(s);
  };
  const closeContentEditor = () => {
    setContentEditorId(null);
    setInspectorVisible(true);
    requestAnimationFrame(() =>
      canvasRef.current
        ?.querySelector<HTMLButtonElement>(".inspector-content-launcher")
        ?.focus(),
    );
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else notify("이 브라우저는 전체 화면 보기를 지원하지 않습니다.");
    } catch {
      notify("전체 화면으로 전환하지 못했습니다. 다시 시도해 주세요.");
    }
  };
  const record = () => {
    undoStack.current = [
      ...undoStack.current.slice(-49),
      structuredClone(docRef.current),
    ];
    redoStack.current = [];
    setHistoryVersion((v) => v + 1);
  };
  const commit = (
    fn: (d: Doc) => Doc,
    mode: "edit" | "layers" | "replace" = "edit",
  ) => {
    const before = docRef.current;
    const after = fn(before);
    if (
      mode === "edit" &&
      !insertionLayer &&
      after.nodes.some(
        (node) => !before.nodes.some((old) => old.id === node.id),
      )
    ) {
      notify("요소를 추가하려면 레이어의 잠금을 해제하고 표시해 주세요.");
      return false;
    }
    record();
    setDoc(
      mode === "edit"
        ? applyLayerEdit(before, after, insertionLayer?.id ?? activeLayer.id)
        : after,
    );
    return true;
  };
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
    else setDoc(update);
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    drag.current = null;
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
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    drag.current = null;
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
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    drag.current = null;
  };
  const addLayer = () => {
    if (layers.length >= 100) return;
    const layer = {
      id: uid(),
      name: `레이어 ${layers.length + 1}`,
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
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    drag.current = null;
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
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    drag.current = null;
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
  const undo = () => {
    const previous = undoStack.current.pop();
    if (previous) {
      redoStack.current.push(structuredClone(docRef.current));
      setDoc(previous);
      setSelected([]);
      setHistoryVersion((v) => v + 1);
    }
  };
  const redo = () => {
    const next = redoStack.current.pop();
    if (next) {
      undoStack.current.push(structuredClone(docRef.current));
      setDoc(next);
      setSelected([]);
      setHistoryVersion((v) => v + 1);
    }
  };
  const persistWorkspace = (entries: StoredBoard[], activeId: string) => {
    try {
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({ activeId, boards: entries }),
      );
      // Keep the original active-document key readable for older backups.
      try {
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify(entries.find((b) => b.id === activeId)!.doc),
        );
      } catch {}

      return true;
    } catch {
      notify("저장 공간이 부족합니다. JSON 파일로 백업해 주세요.");
      return false;
    }
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      const entries = boardsRef.current.map((b) =>
        b.id === activeBoardId ? { ...b, doc, view } : b,
      );
      if (persistWorkspace(entries, activeBoardId)) {
        boardsRef.current = entries;
        setBoards(entries);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [doc, view, activeBoardId]);
  const activateBoard = (id: string, entries = boardsRef.current) => {
    const flushed = entries.map((b) =>
      b.id === activeBoardId
        ? { ...b, doc: docRef.current, view: viewRef.current }
        : b,
    );
    const next = flushed.find((b) => b.id === id);
    if (!next || !persistWorkspace(flushed, id)) return false;
    boardsRef.current = flushed;
    setBoards(flushed);
    setActiveBoardId(id);
    setAiPreview(null);
    setEdgeSelection(null);
    setChosenLayerId("default");
    setBoardQuery("");
    setBoardSearchTypes([]);
    setDoc(next.doc);
    setView(next.view || { x: 0, y: 0, zoom: 1 });
    setSelected([]);
    setPathDraft([]);
    setEditing(null);
    setPanel(null);
    setTool("select");
    setConnectFrom(null);
    drag.current = null;
    setMarquee(null);
    undoStack.current = [];
    redoStack.current = [];
    setHistoryVersion((v) => v + 1);
    return true;
  };
  const deleteBoard = () => {
    if (!deleteBoardId) return;
    let remaining = boardsRef.current.filter((b) => b.id !== deleteBoardId);
    if (!remaining.length)
      remaining = [
        { id: uid(), doc: { title: "새로운 생각", nodes: [], edges: [] } },
      ];
    if (deleteBoardId === activeBoardId) {
      if (!activateBoard(remaining[0].id, remaining)) return;
    } else {
      remaining = remaining.map((b) =>
        b.id === activeBoardId
          ? { ...b, doc: docRef.current, view: viewRef.current }
          : b,
      );
      if (!persistWorkspace(remaining, activeBoardId)) return;
      boardsRef.current = remaining;
      setBoards(remaining);
    }
    setDeleteBoardId(null);
    notify("보드를 삭제했어요.");
  };
  const createBoard = () => {
    const entry: StoredBoard = {
      id: uid(),
      doc: {
        title: draftTitle.trim() || "제목 없는 보드",
        nodes: [],
        edges: [],
      },
    };
    if (!activateBoard(entry.id, [...boardsRef.current, entry])) return;
    setBoardModal(false);
    notify("새 보드를 만들었어요. 왼쪽 목록에서 보드를 전환할 수 있어요.");
  };
  useEffect(() => {
    if (tool !== "connect") {
      setConnectFrom(null);
      setConnectFromPort(undefined);
      setConnectionPreview(null);
      setConnectionTarget(null);
    }
  }, [tool, activeBoardId]);
  useEffect(() => {
    if (!connectFrom) setConnectionTarget(null);
  }, [connectFrom]);
  useEffect(() => {
    if (tool === "connect" || selected.length) setEdgeSelection(null);
  }, [tool, selected]);
  useEffect(() => {
    if (!edgeSelection) return;
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest(".edge-inspector,.edge-hit")
      )
        setEdgeSelection(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [edgeSelection]);

  useEffect(() => {
    ensureWebFont(doc.font || "noto-sans");
    doc.nodes.forEach((n) => {
      if (n.font) ensureWebFont(n.font);
    });
  }, [doc.font, doc.nodes]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  const groupSelected = () => {
    const ids = expandEditableSelection(docRef.current.nodes, selected);
    if (ids.length < 2) return;
    const members = docRef.current.nodes.filter((n) => ids.includes(n.id));
    if (
      members[0].groupId &&
      members.every((n) => n.groupId === members[0].groupId)
    )
      return;
    const groupId = uid();
    commit((d) => ({ ...d, nodes: groupItems(d.nodes, ids, groupId) }));
    setSelected(ids);
    notify(ids.length + "개의 항목을 그룹으로 묶었어요.");
  };
  const ungroupSelected = () => {
    if (!docRef.current.nodes.some((n) => selected.includes(n.id) && n.groupId))
      return;
    commit((d) => ({ ...d, nodes: ungroupItems(d.nodes, selected) }));
    notify("그룹을 해제했어요.");
  };
  const removeSelected = () => {
    if (activeEdge) {
      commit((d) => ({
        ...d,
        edges: d.edges.filter((e) => e.id !== activeEdge.id),
      }));
      setEdgeSelection(null);
      return;
    }
    if (!selected.length) return;
    const ids = new Set(
      expandEditableSelection(docRef.current.nodes, selected),
    );
    commit((d) => ({
      ...d,
      nodes: d.nodes.filter((n) => !ids.has(n.id)),
      edges: d.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to)),
    }));
    setSelected([]);
  };
  const duplicate = () => {
    const ids = expandEditableSelection(docRef.current.nodes, selected);
    if (!ids.length) return;
    const nodeIds = new Map(ids.map((id) => [id, uid()]));
    const groupIds = new Map<string, string>();
    const copies = docRef.current.nodes
      .filter((n) => nodeIds.has(n.id))
      .map((n) => {
        if (n.groupId && !groupIds.has(n.groupId))
          groupIds.set(n.groupId, uid());
        return {
          ...structuredClone(n),
          id: nodeIds.get(n.id)!,
          groupId: n.groupId ? groupIds.get(n.groupId) : undefined,
          x: n.x + 28,
          y: n.y + 28,
        };
      });
    const edges = docRef.current.edges
      .filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to))
      .map((e) => ({
        ...e,
        id: uid(),
        from: nodeIds.get(e.from)!,
        to: nodeIds.get(e.to)!,
      }));
    commit((d) => ({
      ...d,
      nodes: [...d.nodes, ...copies],
      edges: [...d.edges, ...edges],
    }));
    setSelected(copies.map((n) => n.id));
  };
  const fit = (
    nodes = docRef.current.nodes.filter((node) =>
      isItemVisible(docRef.current, node),
    ),
  ) => {
    if (!nodes.length) {
      setView({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const el = canvasRef.current;
    if (!el) return;
    const bounds = selectionBounds(nodes)!;
    const minX = bounds.x,
      minY = bounds.y,
      maxX = bounds.x + bounds.w,
      maxY = bounds.y + bounds.h;
    const z = Math.max(
      0.15,
      Math.min(
        1.2,
        (el.clientWidth - 140) / (maxX - minX),
        (el.clientHeight - 140) / (maxY - minY),
      ),
    );
    setView({
      zoom: z,
      x: (el.clientWidth - (maxX - minX) * z) / 2 - minX * z,
      y: (el.clientHeight - (maxY - minY) * z) / 2 - minY * z,
    });
  };
  const fitViewport = (all = false) => {
    const visible = docRef.current.nodes.filter((node) =>
      isItemVisible(docRef.current, node),
    );
    const targets = all
      ? []
      : visible.filter((node) => selected.includes(node.id));
    fit(targets.length ? targets : visible);
  };
  const clampZoom = (zoom: number) => {
    const scene =
      presentation && presentationJourney
        ? docRef.current.scenes?.[sceneIndex]
        : null;
    const canvas = canvasRef.current;
    if (!scene || !canvas) return Math.max(0.15, Math.min(3, zoom));
    const base =
      scene && canvas
        ? sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight })
            .zoom
        : 1;
    return Math.max(
      Math.min(0.15, base / 10),
      Math.min(Math.max(3, base * 10), zoom),
    );
  };
  const zoomTo = (zoom: number) => {
    setSceneTransition(false);
    const el = canvasRef.current;
    if (!el) return;
    setView((v) => {
      const z = clampZoom(zoom);
      return {
        zoom: z,
        x: el.clientWidth / 2 - ((el.clientWidth / 2 - v.x) * z) / v.zoom,
        y: el.clientHeight / 2 - ((el.clientHeight / 2 - v.y) * z) / v.zoom,
      };
    });
  };
  const center = () => {
    const el = canvasRef.current;
    return {
      x:
        ((el?.clientWidth || 1000) / 2 - viewRef.current.x) /
        viewRef.current.zoom,
      y:
        ((el?.clientHeight || 700) / 2 - viewRef.current.y) /
        viewRef.current.zoom,
    };
  };
  const addNode = (
    type: Kind,
    extra: Partial<Item> = {},
    position?: { x: number; y: number },
  ) => {
    const p = position || center();
    const size =
      type === "chart"
        ? { w: 600, h: 360 }
        : type === "mindmap"
          ? { w: 900, h: 500 }
          : type === "embed"
            ? { w: 560, h: 350 }
            : type === "graph"
              ? { w: 320, h: 250 }
              : type === "mermaid"
                ? { w: 440, h: 255 }
                : type === "math"
                  ? { w: 300, h: 160 }
                  : type === "icon"
                    ? { w: 100, h: 100 }
                    : type === "text"
                      ? { w: 280, h: 70 }
                      : type === "sticky"
                        ? { w: 210, h: 180 }
                        : type === "ellipse"
                          ? { w: 140, h: 140 }
                          : { w: 200, h: 110 };
    const n: Item = {
      id: uid(),
      type,
      x: p.x - size.w / 2,
      y: p.y - size.h / 2,
      ...size,
      ...(["rect", "ellipse", "diamond"].includes(type)
        ? { textAlign: "center" as const, verticalAlign: "middle" as const }
        : {}),
      text:
        type === "text"
          ? "새로운 생각을 적어 보세요"
          : type === "sticky"
            ? "떠오르는 생각을\n자유롭게 적어 보세요."
            : type === "math"
              ? "2 + 3 * 4"
              : type === "graph"
                ? "sin(x)"
                : type === "mermaid"
                  ? mermaidDefault
                  : type === "icon"
                    ? ""
                    : "새로운 아이디어",
      color:
        type === "sticky"
          ? "#f5e7a4"
          : type === "graph" ||
              type === "math" ||
              type === "mermaid" ||
              type === "chart" ||
              type === "text"
            ? "#ffffff"
            : color,
      ...extra,
    };
    commit((d) => ({ ...d, nodes: [...d.nodes, n] }));
    setSelected([n.id]);
    setTool("select");
    return n;
  };
  const storeAssets = (assets: SavedAsset[]) => {
    try {
      writeSavedAssets(assets);
      setSavedAssets(assets);
      return true;
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "에셋을 저장하지 못했어요.",
      );
      return false;
    }
  };
  const saveAssetFrom = (source: Doc, ids: string[]) => {
    try {
      const asset = createSavedAsset(source, ids);
      if (storeAssets([asset, ...readSavedAssets()]))
        notify("선택 항목을 내 에셋에 저장했어요.");
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "에셋을 저장하지 못했어요.",
      );
    }
  };
  const saveSelectionAsset = () => saveAssetFrom(docRef.current, selected);
  const addSavedAsset = (asset: SavedAsset) => {
    try {
      const result = insertSavedAsset(asset, docRef.current, center());
      commit(() => result.doc);
      setSelected(result.ids);
      setEditing(null);
      setTool("select");
      setPanel(null);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "에셋을 불러오지 못했어요.",
      );
    }
  };
  const assetDrag = (event: React.DragEvent) => {
    event.dataTransfer.setData(ASSET_SELECTION_TYPE, "selection");
    event.dataTransfer.effectAllowed = "copy";
  };
  const completePath = (closed = false) => {
    const points = pathDraftRef.current;
    if (points.length < 2) {
      setPathDraft([]);
      return;
    }
    const n: Item = {
      id: uid(),
      type: "path",
      text: "",
      ...drawingStyle,
      ...normalizeAnchors(points),
      closed,
    };
    commit((d) => ({ ...d, nodes: [...d.nodes, n] }));
    setSelected([n.id]);
    setPathDraft([]);
  };
  useEffect(() => {
    if (tool !== "path" && pathDraftRef.current.length) completePath(false);
  }, [tool]);
  const updateNode = (id: string, patch: Partial<Item>, history = true) => {
    const node = docRef.current.nodes.find((entry) => entry.id === id);
    if (!node || !isItemEditable(docRef.current, node)) return;
    if (("w" in patch || "h" in patch) && !("autoFit" in patch))
      patch = { ...patch, autoFit: undefined };
    if (history)
      commit((d) => ({
        ...d,
        nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }));
    else
      setDoc((d) => ({
        ...d,
        nodes: d.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }));
  };
  const changeNodeType = (id: string, type: Kind) => {
    const original = docRef.current.nodes.find((n) => n.id === id);
    const allowed = ["text", "sticky", "rect", "ellipse", "diamond"];
    if (
      !original ||
      !allowed.includes(type) ||
      !allowed.includes(original.type) ||
      original.type === type
    )
      return;
    const minimum =
      type === "sticky"
        ? { w: 180, h: 150 }
        : type === "ellipse"
          ? { w: 140, h: 100 }
          : type === "diamond"
            ? { w: 160, h: 110 }
            : type === "rect"
              ? { w: 140, h: 100 }
              : { w: 40, h: 30 };
    const w = Math.max(original.w, minimum.w),
      h = Math.max(original.h, minimum.h);
    updateNode(id, {
      type,
      autoFit: original.autoFit,
      w,
      h,
      x: original.x + (original.w - w) / 2,
      y: original.y + (original.h - h) / 2,
      color:
        type === "sticky" && original.color === "#ffffff"
          ? "#f5e7a4"
          : original.color,
    });
  };
  const convertSheet = (node: Item) => {
    try {
      const sheet = readChart(node.text);
      const next: ChartSpec =
        sheet.type === "table"
          ? { ...sheet, type: sheet.lastChartType ?? "bar" }
          : { ...sheet, type: "table", lastChartType: sheet.type };
      const error = chartError(next);
      if (error) {
        notify(error);
        return;
      }
      updateNode(node.id, { text: JSON.stringify(next) });
    } catch {
      notify("데이터 시트 편집에서 데이터를 확인해 주세요.");
    }
  };
  const convertMindMap = (node: Item) => {
    if (node.type === "mindmap") {
      const next: Item = {
        ...node,
        type: "text",
        variant: "tree",
        textBackground: true,
        w: 360,
        h: 220,
        autoFit: "height",
        color: "#ffffff",
        scale: 1,
      };
      updateNode(node.id, next);
      requestAnimationFrame(() => fit([next]));
      return;
    }
    try {
      parseMindMap(node.text);
      const next = {
        ...node,
        type: "mindmap",
        variant: undefined,
        richText: undefined,
        autoFit: undefined,
        scale: 1,
        w: 900,
        h: 500,
        color: "#e1ebdd",
      } as Item;
      updateNode(node.id, next);
      requestAnimationFrame(() => fit([next]));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "메모의 들여쓰기를 확인해 주세요.",
      );
    }
  };
  useEffect(() => {
    if (panel !== "journey" || presentation) {
      setSceneRegionMode(false);
      setSceneRegion(null);
      if (drag.current?.type === "scene-region") drag.current = null;
    }
  }, [panel, presentation, activeBoardId]);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || panel !== "journey" || presentation) return;
    const clamp = () => {
      const width = journeyPanelRef.current?.offsetWidth || 336;
      setJourneyPosition((p) => {
        const x = Math.max(12, Math.min(canvas.clientWidth - width - 12, p.x)),
          y = Math.max(12, Math.min(canvas.clientHeight - 192, p.y));
        return x === p.x && y === p.y ? p : { x, y };
      });
    };
    clamp();
    const observer = new ResizeObserver(clamp);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [panel, presentation]);
  const viewportScene = () => {
    const el = canvasRef.current!;
    return captureViewport(viewRef.current, {
      w: el.clientWidth,
      h: el.clientHeight,
    });
  };
  const showScene = (index: number) => {
    if (presentation && !presentationJourney) return;
    const scenes = docRef.current.scenes || [];
    const next = Math.max(0, Math.min(scenes.length - 1, index)),
      scene = scenes[next],
      canvas = canvasRef.current;
    if (!scene || !canvas) return;
    drag.current = null;
    setSceneTransition(true);
    setSceneIndex(next);
    setView(
      sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight }),
    );
  };
  const startPresentation = (withJourney = false) => {
    setPresentationJourney(withJourney);
    beforePresentationView.current = { ...viewRef.current };
    setSceneIndex(0);
    setSelected([]);
    setEditing(null);
    setPathDraft([]);
    setPanel(null);
    setConnectFrom(null);
    setTool("select");
    setPresentation(true);
  };
  const exitPresentation = () => {
    setPresentation(false);
    if (beforePresentationView.current) setView(beforePresentationView.current);
    beforePresentationView.current = null;
  };
  useLayoutEffect(() => {
    if (!presentation) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const layout = () => {
      const scene = presentationJourney
        ? docRef.current.scenes?.[sceneIndex]
        : null;
      setSceneTransition(!!scene);
      if (scene)
        setView(
          sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight }),
        );
      else fit();
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [presentation, presentationJourney, sceneIndex]);
  useEffect(() => {
    setSceneIndex((i) =>
      Math.min(i, Math.max(0, (doc.scenes?.length || 0) - 1)),
    );
  }, [doc.scenes?.length, activeBoardId]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (contentEditorId || newChart) return;
      const editingTarget =
        e.target instanceof Element &&
        !!e.target.closest(
          'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]',
        );
      if ((e.isComposing || e.keyCode === 229) && editingTarget) return;
      const pressedKey = shortcutKey(e);
      if (aiPreview) {
        if (pressedKey === "Escape") {
          e.preventDefault();
          setAiPreview(null);
        }
        return;
      }
      if (pressedKey === "Escape" && presentation) {
        e.preventDefault();
        exitPresentation();
        return;
      }
      if (presentation) {
        if (
          [" ", "Enter"].includes(pressedKey) &&
          e.target instanceof Element &&
          e.target.closest(
            ".canvas-runtime-controls button,.embed-heading button,.embed-heading a",
          )
        )
          return;
        if (["+", "=", "-", "0"].includes(pressedKey)) {
          e.preventDefault();
          if (pressedKey === "0")
            presentationJourney && doc.scenes?.length
              ? showScene(sceneIndex)
              : fit();
          else
            zoomTo(viewRef.current.zoom * (pressedKey === "-" ? 1 / 1.2 : 1.2));
          return;
        }
        if (
          [
            "ArrowRight",
            "ArrowDown",
            "PageDown",
            " ",
            "ArrowLeft",
            "ArrowUp",
            "PageUp",
            "Home",
            "End",
          ].includes(pressedKey)
        ) {
          e.preventDefault();
          if (pressedKey === "Home") showScene(0);
          else if (pressedKey === "End")
            showScene((doc.scenes?.length || 1) - 1);
          else
            showScene(
              sceneIndex +
                (["ArrowLeft", "ArrowUp", "PageUp"].includes(pressedKey) ||
                (pressedKey === " " && e.shiftKey)
                  ? -1
                  : 1),
            );
        }
        return;
      }
      if (pressedKey === "Escape" && sceneRegionMode) {
        e.preventDefault();
        drag.current = null;
        setSceneRegionMode(false);
        setSceneRegion(null);
        return;
      }
      if (pressedKey === "Escape") {
        drag.current = null;
        setPathDraft([]);
        setMarquee(null);
        setPanel(null);
        setSelected([]);
        setEdgeSelection(null);
        setEditing(null);
        setConnectFrom(null);
        setPresentation(false);
        setTool("select");
        setHelp(false);
        setLayersOpen(false);
        setBoardSearchOpen(false);
        setExportOpen(false);
        setShareOpen(false);
        setTypographyOpen(false);
        setBoardModal(false);
        setDeleteBoardId(null);
        return;
      }

      if (
        deleteBoardId ||
        (e.target instanceof Element && e.target.closest(".ai-panel"))
      )
        return;
      // An editor still owns the keyboard after focus moves to its preview,
      // toolbar, or the page body. Never treat those keys as board commands.
      if (
        editingTarget ||
        editing ||
        boardModal ||
        shareOpen ||
        help ||
        (e.target instanceof Element &&
          e.target.closest('[role="dialog"],.modal-backdrop'))
      )
        return;
      if (sceneRegionMode) return;
      if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "f") {
        e.preventDefault();
        setBoardSearchOpen(true);
        setLayersOpen(false);
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLInputElement>(".board-search input")
            ?.focus(),
        );
        return;
      }
      if (tool === "path" && pressedKey === "Enter") {
        e.preventDefault();
        completePath(false);
        setTool("select");
        return;
      }
      if (
        tool === "path" &&
        pathDraft.length &&
        (["Backspace", "Delete"].includes(pressedKey) ||
          ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "z"))
      ) {
        e.preventDefault();
        setPathDraft((p) => p.slice(0, -1));
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        spaceRef.current = true;
      }
      if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "a") {
        e.preventDefault();
        setSelected(
          docRef.current.nodes
            .filter((n) => isItemEditable(docRef.current, n))
            .map((n) => n.id),
        );
        return;
      }
      if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "g") {
        e.preventDefault();
        e.shiftKey ? ungroupSelected() : groupSelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && pressedKey.toLowerCase() === "d") {
        e.preventDefault();
        duplicate();
        return;
      }
      if (pressedKey === "Delete" || pressedKey === "Backspace") {
        e.preventDefault();
        removeSelected();
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const keys: Record<string, Tool | "shape"> = {
        v: "select",
        h: "hand",
        t: "text",
        n: "sticky",
        s: "shape",
        c: "connect",
        p: "pen",
        b: "path",
      };
      const nextTool = keys[pressedKey.toLowerCase()];
      if (nextTool) {
        e.preventDefault();
        setConnectFrom(null);
        if (nextTool === "shape") {
          setTool("select");
          setPanel((current) => (current === "shapes" ? null : "shapes"));
        } else {
          setTool(nextTool);
          setPanel(null);
        }
      }
      if (pressedKey === "0" || (e.code === "Digit0" && e.shiftKey)) {
        e.preventDefault();
        fitViewport(e.shiftKey);
      }
      if (pressedKey === "+") zoomTo(viewRef.current.zoom * 1.15);
      if (pressedKey === "-") zoomTo(viewRef.current.zoom / 1.15);
      if (pressedKey === "?") setHelp(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") spaceRef.current = false;
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", up);
    };
  });
  useEffect(() => {
    const isEditing = (event: ClipboardEvent) =>
      !!contentEditorId ||
      newChart ||
      !!aiPreview ||
      (event.target instanceof Element &&
        !!event.target.closest(".ai-panel")) ||
      !!deleteBoardId ||
      shareOpen ||
      boardModal ||
      editing ||
      (event.target instanceof Element &&
        !!event.target.closest(
          'input,textarea,select,[contenteditable="true"]',
        ));
    const copy = (event: ClipboardEvent) => {
      if (
        isEditing(event) ||
        !selected.length ||
        !event.clipboardData ||
        presentation
      )
        return;
      const text = copyBoardSelection(docRef.current, selected);
      event.clipboardData.setData(BOARD_CLIPBOARD_TYPE, text);
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      pasteSequence.current = { text, count: 0 };
      if (event.type === "cut") removeSelected();
      notify(
        event.type === "cut"
          ? "선택 항목을 잘라냈어요."
          : "선택 항목을 복사했어요.",
      );
    };
    const paste = (event: ClipboardEvent) => {
      if (isEditing(event) || !event.clipboardData || presentation) return;
      const text =
        event.clipboardData.getData(BOARD_CLIPBOARD_TYPE) ||
        event.clipboardData.getData("text/plain");
      const html = event.clipboardData.getData("text/html");
      const files = Array.from(event.clipboardData.files).filter((f) =>
        f.type.startsWith("image/"),
      );
      try {
        let data: unknown;
        try {
          data = JSON.parse(text);
        } catch {}
        if (
          data &&
          typeof data === "object" &&
          "type" in data &&
          data.type === "whole-board/clipboard"
        ) {
          event.preventDefault();
          const count =
            pasteSequence.current.text === text
              ? pasteSequence.current.count + 1
              : 1;
          const result = pasteBoardSelection(text, docRef.current, 24 * count);
          if (!result) return;
          pasteSequence.current = { text, count };
          commit(() => result.doc);
          setSelected(result.ids);
          setTool("select");
          if (panel !== "journey") setPanel(null);
          notify(`${result.ids.length}개 항목을 붙여넣었어요.`);
          return;
        }
        if (!text && !html && !files.length) return;
        event.preventDefault();
        const boardId = activeBoardRef.current,
          anchor = center();
        void (async () => {
          try {
            const items: Item[] = [];
            if (files.length) {
              for (const file of files)
                items.push(await pastedImageItem(file, anchor));
            } else {
              const n = pastedTextItem(
                text,
                html,
                anchor,
                docRef.current.fontSize ?? 16,
                docRef.current.lineHeight ?? 1.8,
              );
              if (n) items.push(n);
            }
            if (!items.length) return;
            if (activeBoardRef.current !== boardId) {
              notify("보드가 바뀌어 붙여넣기를 취소했어요.");
              return;
            }
            if (docRef.current.nodes.length + items.length > 2000)
              throw Error("보드에는 최대 2,000개 항목을 추가할 수 있습니다.");
            const groupId = items.length > 1 ? uid() : undefined;
            let y = anchor.y - items[0].h / 2;
            for (const n of items) {
              n.x = anchor.x - n.w / 2;
              n.y = y;
              if (groupId) n.groupId = groupId;
              y += n.h + 24;
            }
            commit((d) => ({ ...d, nodes: [...d.nodes, ...items] }));
            setSelected(items.map((n) => n.id));
            setTool("select");
            const canvas = canvasRef.current,
              bounds = selectionBounds(items)!;
            if (
              canvas &&
              (bounds.w * viewRef.current.zoom > canvas.clientWidth * 0.9 ||
                bounds.h * viewRef.current.zoom > canvas.clientHeight * 0.9)
            )
              setTimeout(() => fit(items), 0);
            notify(
              files.length
                ? `${items.length}개 이미지를 붙여넣었어요.`
                : "클립보드 내용을 붙여넣었어요.",
            );
          } catch (e) {
            notify(
              e instanceof Error
                ? e.message
                : "클립보드 내용을 읽지 못했습니다.",
            );
          }
        })();
      } catch (e) {
        notify(e instanceof Error ? e.message : "붙여넣을 수 없습니다.");
      }
    };
    document.addEventListener("copy", copy);
    document.addEventListener("cut", copy);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", copy);
      document.removeEventListener("paste", paste);
    };
  });
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      // Canvas overlays own their native scrolling, including nested lists and
      // text editors. Preventing their wheel event would pan the board instead.
      if (
        e.target instanceof Element &&
        e.target.closest(
          '.canvas-overlay,.tree-memo-outliner,.data-sheet-scroll,input,textarea,select,[contenteditable="true"]',
        )
      )
        return;
      e.preventDefault();
      if (drag.current) return;
      setSceneTransition(false);
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect(),
          mx = e.clientX - r.left,
          my = e.clientY - r.top;
        setView((v) => {
          const z = clampZoom(v.zoom * Math.exp(-e.deltaY * 0.008));
          return {
            zoom: z,
            x: mx - ((mx - v.x) * z) / v.zoom,
            y: my - ((my - v.y) * z) / v.zoom,
          };
        });
      } else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [presentation, presentationJourney, sceneIndex]);
  useEffect(() => {
    const t = setTimeout(() => {
      const el = canvasRef.current;
      if (el && el.clientWidth < 1150 && !initialBoard.view) fit();
    }, 80);
    return () => clearTimeout(t);
  }, []);
  const toWorld = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - viewRef.current.x) / viewRef.current.zoom,
      y: (e.clientY - r.top - viewRef.current.y) / viewRef.current.zoom,
    };
  };
  const findConnectionTarget = (e: React.PointerEvent, source: string) => {
    const point = toWorld(e);
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const explicit = hit?.closest<HTMLElement>("[data-connection-port]");
    const hitId =
      explicit?.dataset.nodeId || hit?.closest(".board-node")?.id.slice(5);
    let best: { id: string; port: Port } | null = null;
    let distance = Infinity;
    for (const node of docRef.current.nodes) {
      if (node.id === source || !isItemEditable(docRef.current, node)) continue;
      for (const port of ["top", "right", "bottom", "left"] as Port[]) {
        const p = connectionPoint(node, port);
        const d = Math.hypot(point.x - p.x, point.y - p.y);
        if (
          explicit?.dataset.nodeId === node.id &&
          explicit.dataset.connectionPort === port
        )
          return { id: node.id, port };
        if (
          (node.id === hitId || d <= 18 / viewRef.current.zoom) &&
          d < distance
        ) {
          distance = d;
          best = { id: node.id, port };
        }
      }
    }
    return best;
  };
  const previewConnection = (e: React.PointerEvent, source: string) => {
    setConnectionPreview(toWorld(e));
    setConnectionTarget(findConnectionTarget(e, source));
  };
  const updateEdgeStyle = (
    patch: Partial<
      Pick<
        Edge,
        "color" | "strokeWidth" | "strokeStyle" | "startArrow" | "endArrow"
      >
    >,
  ) => {
    setEdgeStyle((style) => ({ ...style, ...patch }));
    if (activeEdge)
      commit((d) => ({
        ...d,
        edges: d.edges.map((edge) =>
          edge.id === activeEdge.id ? { ...edge, ...patch } : edge,
        ),
      }));
  };
  const finishConnection = (
    from: string,
    to: string,
    fromPort?: Port,
    toPort?: Port,
  ) => {
    if (from === to) return;
    commit((d) => ({
      ...d,
      edges: [
        ...d.edges,
        { id: uid(), from, to, fromPort, toPort, ...edgeStyle },
      ],
    }));
    setConnectFrom(null);
    setConnectFromPort(undefined);
    setConnectionPreview(null);
    setTool("select");
    setSelected([]);
  };
  const chooseConnectionPoint = (id: string, port?: Port) => {
    if (connectFrom && connectFrom !== id) {
      finishConnection(connectFrom, id, connectFromPort, port);
      return;
    }
    setConnectFrom(id);
    setConnectFromPort(port);
    setTool("connect");
    setSelected(expandEditableSelection(docRef.current.nodes, [id]));
  };
  const startPinch = () => {
    const gesture = touchGesture.current;
    const [a, b] = [...gesture.points.values()];
    if (!a || !b) return;
    gesture.start = {
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      view: { ...viewRef.current },
    };
  };
  const touchDownCapture = (e: React.PointerEvent) => {
    if (!touchGesture.current.points.size) suppressTouchClick.current = false;
    if (e.pointerType !== "touch") return;
    const gesture = touchGesture.current;
    // Once a board gesture starts, a second finger takes over for pinch even
    // if the newly opened properties panel is underneath that finger.
    if (
      !gesture.points.size &&
      e.target instanceof Element &&
      e.target.closest(
        '.canvas-overlay,.tree-memo-outliner,.data-sheet-scroll,button,input,textarea,select,iframe,[contenteditable="true"]',
      )
    )
      return;
    if (!gesture.points.size) {
      suppressTouchClick.current = false;
      // A first finger can begin an edit. Roll back that edit (and its undo
      // entry) if a second finger turns the gesture into navigation.
      const before = docRef.current;
      const undo = [...undoStack.current],
        redo = [...redoStack.current];
      const selection = selected,
        draft = pathDraftRef.current;
      const editor = editing,
        connection = connectFrom,
        port = connectFromPort;
      gesture.restore = () => {
        setDoc(before);
        undoStack.current = undo;
        redoStack.current = redo;
        setHistoryVersion((v) => v + 1);
        setSelected(selection);
        setEditing(editor);
        setPathDraft(draft);
        setConnectFrom(connection);
        setConnectFromPort(port);
        setTool(tool);
      };
    }
    gesture.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.points.size < 2 && !gesture.pinching) return;
    e.preventDefault();
    e.stopPropagation();
    if (!gesture.pinching) {
      gesture.restore?.();
      gesture.restore = null;
      gesture.pinching = true;
      suppressTouchClick.current = true;
      suppressDoubleClick.current = true;
      drag.current = null;
      setMarquee(null);
      setSceneRegion(null);
      setConnectionPreview(null);
      setAssetDropActive(false);
      setSceneTransition(false);
    }
    if (gesture.points.size === 2) startPinch();
    for (const id of gesture.points.keys())
      canvasRef.current?.setPointerCapture(id);
  };
  const touchMoveCapture = (e: React.PointerEvent) => {
    const gesture = touchGesture.current;
    if (e.pointerType !== "touch" || !gesture.points.has(e.pointerId)) return;
    gesture.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture.pinching) return;
    e.preventDefault();
    e.stopPropagation();
    const [a, b] = [...gesture.points.values()];
    const start = gesture.start;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!a || !b || !start || !rect) return;
    const zoom = clampZoom(
      (start.view.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / start.distance,
    );
    setView({
      zoom,
      x:
        (a.x + b.x) / 2 -
        rect.left -
        ((start.x - rect.left - start.view.x) * zoom) / start.view.zoom,
      y:
        (a.y + b.y) / 2 -
        rect.top -
        ((start.y - rect.top - start.view.y) * zoom) / start.view.zoom,
    });
  };
  const touchUpCapture = (e: React.PointerEvent) => {
    const gesture = touchGesture.current;
    if (e.pointerType !== "touch" || !gesture.points.delete(e.pointerId))
      return;
    if (gesture.pinching) {
      e.preventDefault();
      e.stopPropagation();
      if (canvasRef.current?.hasPointerCapture(e.pointerId))
        canvasRef.current.releasePointerCapture(e.pointerId);
      // Consume the remaining finger until it lifts; it must not resume editing.
      gesture.start = null;
      if (gesture.points.size >= 2) startPinch();
    }
    if (!gesture.points.size) {
      gesture.pinching = false;
      gesture.restore = null;
      gesture.start = null;
    }
  };
  const pointerDown = (e: React.PointerEvent, id?: string) => {
    // Interactive frames own their pointer input; capturing it here prevents iframe interaction.
    if (e.target instanceof HTMLIFrameElement) {
      e.stopPropagation();
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;
    if (presentation) {
      e.preventDefault();
      setSceneTransition(false);
      drag.current = {
        type: "pan",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...viewRef.current },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    setEdgeSelection(null);
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest(".ai-panel")
    )
      document.activeElement.blur();
    if (sceneRegionMode) {
      e.preventDefault();
      e.stopPropagation();
      window.getSelection()?.removeAllRanges();
      const p = toWorld(e);
      setSelected([]);
      setEditing(null);
      setSceneRegion({ ...p, w: 0, h: 0 });
      drag.current = {
        type: "scene-region",
        startX: p.x,
        startY: p.y,
        view: { ...viewRef.current },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if ((e.target as HTMLElement).closest("textarea")) return;
    if (id) e.stopPropagation();
    if (tool === "hand" || spaceRef.current || e.button === 1) {
      e.preventDefault();
      drag.current = {
        type: "pan",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (["path", "pen", "text", "sticky"].includes(tool) && !insertionLayer) {
      notify("요소를 추가하려면 레이어의 잠금을 해제하고 표시해 주세요.");
      return;
    }
    if (
      id &&
      !docRef.current.nodes.some(
        (node) => node.id === id && isItemEditable(docRef.current, node),
      )
    )
      return;
    if (tool === "path") {
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      const point = toWorld(e),
        last = pathDraftRef.current.at(-1);
      const duplicate =
        last &&
        Math.hypot(point.x - last.x, point.y - last.y) <
          2 / viewRef.current.zoom;
      const index = duplicate
        ? pathDraftRef.current.length - 1
        : pathDraftRef.current.length;
      if (!duplicate) setPathDraft((p) => [...p, point]);
      drag.current = {
        type: "path-anchor",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: [],
        pointIndex: index,
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "pen") {
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      setSelected([]);
      setEditing(null);
      const p = toWorld(e),
        id = uid();
      record();
      setDoc((d) => ({
        ...d,
        nodes: [
          ...d.nodes,
          {
            id,
            type: "pen",
            layerId: insertionLayer!.id,
            ...p,
            w: 1,
            h: 1,
            text: "",
            ...drawingStyle,
            points: [[0, 0]],
          },
        ],
      }));
      drag.current = {
        type: "pen",
        startX: p.x,
        startY: p.y,
        view: { ...view },
        nodes: [],
        id,
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (id) {
      setInspectorVisible(true);
      if (tool === "connect") {
        const target = connectFrom
          ? findConnectionTarget(e, connectFrom)
          : null;
        chooseConnectionPoint(id, target?.id === id ? target.port : undefined);
        return;
      }
      const members = expandEditableSelection(docRef.current.nodes, [id]);
      const memberIds = new Set(members);
      const ids = e.shiftKey
        ? selected.includes(id)
          ? selected.filter((item) => !memberIds.has(item))
          : expandEditableSelection(docRef.current.nodes, [
              ...selected,
              ...members,
            ])
        : selected.includes(id)
          ? expandEditableSelection(docRef.current.nodes, selected)
          : members;
      setSelected(ids);
      drag.current = {
        type: "node",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: structuredClone(docRef.current.nodes),
        ids,
      };
      // Capturing on the canvas retargets click/dblclick to the background.
      // Keep node gestures on the node; move/up still bubble to the canvas.
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (!e.shiftKey) setSelected([]);
    setEditing(null);
    if (tool === "text" || tool === "sticky") {
      e.preventDefault();
      const n = addNode(tool, {}, toWorld(e));
      if (tool === "text") setEditing(n.id);
      return;
    }
    if (tool === "connect") {
      setConnectFrom(null);
      return;
    }
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    drag.current = {
      type: "marquee",
      startX: e.clientX,
      startY: e.clientY,
      view: { ...view },
      nodes: docRef.current.nodes,
      ids: e.shiftKey ? selected : [],
    };
    canvasRef.current?.setPointerCapture(e.pointerId);
  };
  const pointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) {
      if (tool === "connect" && connectFrom) previewConnection(e, connectFrom);
      return;
    }
    if (d.type === "scene-region") {
      const p = toWorld(e);
      d.moved = true;
      setSceneRegion({
        x: Math.min(p.x, d.startX),
        y: Math.min(p.y, d.startY),
        w: Math.abs(p.x - d.startX),
        h: Math.abs(p.y - d.startY),
      });
      return;
    }
    if (d.type === "connect") {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4)
        d.moved = true;
      if (d.id) previewConnection(e, d.id);
      return;
    }
    if (d.type === "path-anchor" && d.pointIndex !== undefined) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 3) return;
      const p = toWorld(e);
      d.moved = true;
      setPathDraft((points) =>
        points.map((a, i) =>
          i === d.pointIndex
            ? { ...a, out: p, in: { x: 2 * a.x - p.x, y: 2 * a.y - p.y } }
            : a,
        ),
      );
      return;
    }
    if (d.type === "path-edit" && d.id && d.pointIndex !== undefined) {
      const original = d.nodes.find((n) => n.id === d.id);
      if (!original?.path) return;
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const p = worldToPathPoint(original, toWorld(e));
      const path = original.path.map((a, i) => {
        if (i !== d.pointIndex) return a;
        if (d.pathPart === "anchor") {
          const dx = p.x - a.x,
            dy = p.y - a.y;
          return {
            ...a,
            x: p.x,
            y: p.y,
            ...(a.in ? { in: { x: a.in.x + dx, y: a.in.y + dy } } : {}),
            ...(a.out ? { out: { x: a.out.x + dx, y: a.out.y + dy } } : {}),
          };
        }
        const other = d.pathPart === "in" ? "out" : "in";
        return {
          ...a,
          [d.pathPart!]: p,
          ...(e.altKey
            ? {}
            : { [other]: { x: 2 * a.x - p.x, y: 2 * a.y - p.y } }),
        };
      });
      setDoc((current) => ({
        ...current,
        nodes: current.nodes.map((n) => (n.id === d.id ? { ...n, path } : n)),
      }));
      return;
    }
    if (d.type === "marquee") {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4
      )
        return;
      d.moved = true;
      const bounds = canvasRef.current!.getBoundingClientRect();
      const sx = (d.startX - bounds.left - d.view.x) / d.view.zoom;
      const sy = (d.startY - bounds.top - d.view.y) / d.view.zoom;
      const p = toWorld(e);
      const box = {
        x: Math.min(sx, p.x),
        y: Math.min(sy, p.y),
        w: Math.abs(p.x - sx),
        h: Math.abs(p.y - sy),
      };
      setMarquee(box);
      const hits = d.nodes
        .filter((n) => {
          const b = itemBounds(n);
          return (
            isItemEditable(docRef.current, n) &&
            b.x < box.x + box.w &&
            b.x + b.w > box.x &&
            b.y < box.y + box.h &&
            b.y + b.h > box.y
          );
        })
        .map((n) => n.id);
      setSelected(
        expandEditableSelection(d.nodes, [...(d.ids || []), ...hits]),
      );
      return;
    }
    if (d.type === "pan") {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4)
        d.moved = true;
      setView({
        ...d.view,
        x: d.view.x + e.clientX - d.startX,
        y: d.view.y + e.clientY - d.startY,
      });
      return;
    }
    if (d.type === "rotate" && d.pivot && d.ids && d.startAngle !== undefined) {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const point = toWorld(e);
      let degrees = normalizeAngle(
        ((Math.atan2(point.y - d.pivot.y, point.x - d.pivot.x) - d.startAngle) *
          180) /
          Math.PI,
      );
      if (e.shiftKey) {
        const base =
          d.ids.length === 1
            ? itemRotation(d.nodes.find((n) => n.id === d.ids![0])!)
            : 0;
        degrees = Math.round((base + degrees) / 15) * 15 - base;
      }
      setDoc((current) => ({
        ...current,
        nodes: rotateSelection(d.nodes, d.ids!, d.pivot!, degrees),
      }));
      return;
    }
    if (d.type === "group-resize" && d.bounds && d.ids) {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const multiplier = e.altKey ? 2 : 1;
      const corner =
        resizeCorners.find((corner) => corner.id === d.corner) ||
        resizeCorners[3];
      const dx =
          ((e.clientX - d.startX) / d.view.zoom) * multiplier * corner.sx,
        dy = ((e.clientY - d.startY) / d.view.zoom) * multiplier * corner.sy;
      const { w, h } = d.bounds;
      const factor = Math.max(
        0.05,
        ((w + dx) * w + (h + dy) * h) / (w * w + h * h),
      );
      const origin = e.altKey
        ? { ...d.bounds, x: d.bounds.x + w / 2, y: d.bounds.y + h / 2 }
        : {
            ...d.bounds,
            x: d.bounds.x + (corner.sx < 0 ? w : 0),
            y: d.bounds.y + (corner.sy < 0 ? h : 0),
          };
      const scaled = scaleSelection(d.nodes, d.ids, origin, factor).map((n) =>
        d.ids!.includes(n.id) ? { ...n, autoFit: undefined } : n,
      );
      setDoc((current) => ({ ...current, nodes: scaled }));
      return;
    }
    if (d.type === "resize") {
      const original = d.nodes.find((n) => n.id === d.id);
      if (!original) return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const dx = (e.clientX - d.startX) / d.view.zoom,
        dy = (e.clientY - d.startY) / d.view.zoom,
        r = (itemRotation(original) * Math.PI) / 180;
      const corner =
        resizeCorners.find((corner) => corner.id === d.corner) ||
        resizeCorners[3];
      let localDx = (dx * Math.cos(r) + dy * Math.sin(r)) * corner.sx,
        localDy = (-dx * Math.sin(r) + dy * Math.cos(r)) * corner.sy;
      if (e.metaKey || e.ctrlKey) {
        if (!d.resizeAxis && Math.hypot(dx, dy) * d.view.zoom >= 2)
          d.resizeAxis = Math.abs(localDx) >= Math.abs(localDy) ? "x" : "y";
        if (d.resizeAxis === "x") localDy = 0;
        else if (d.resizeAxis === "y") localDx = 0;
        else localDx = localDy = 0;
      } else d.resizeAxis = undefined;
      if (e.altKey) {
        localDx *= 2;
        localDy *= 2;
      }
      let w = Math.max(40, original.w + localDx),
        h = Math.max(30, original.h + localDy);
      if (d.resizeAxis === "x") h = original.h;
      if (d.resizeAxis === "y") w = original.w;
      // An explicit axis constraint takes precedence over aspect locking.
      if (e.shiftKey && !(e.metaKey || e.ctrlKey)) {
        const factor = Math.max(
          40 / original.w,
          30 / original.h,
          ((original.w + localDx) * original.w +
            (original.h + localDy) * original.h) /
            (original.w * original.w + original.h * original.h),
        );
        w = original.w * factor;
        h = original.h * factor;
      }
      const dw = e.altKey ? 0 : (corner.sx * (w - original.w)) / 2,
        dh = e.altKey ? 0 : (corner.sy * (h - original.h)) / 2;
      const x =
        original.x +
        original.w / 2 +
        dw * Math.cos(r) -
        dh * Math.sin(r) -
        w / 2;
      const y =
        original.y +
        original.h / 2 +
        dw * Math.sin(r) +
        dh * Math.cos(r) -
        h / 2;
      const fx = w / original.w,
        fy = h / original.h;
      const scalePoint = (point: { x: number; y: number }) => ({
        x: point.x * fx,
        y: point.y * fy,
      });
      const drawing =
        original.type === "path"
          ? {
              path: original.path?.map((point) => ({
                ...point,
                ...scalePoint(point),
                ...(point.in ? { in: scalePoint(point.in) } : {}),
                ...(point.out ? { out: scalePoint(point.out) } : {}),
              })),
            }
          : original.type === "pen"
            ? { points: original.points?.map(([px, py]) => [px * fx, py * fy]) }
            : {};
      setDoc((v) => ({
        ...v,
        nodes: v.nodes.map((n) =>
          n.id === d.id
            ? { ...n, ...drawing, w, h, x, y, autoFit: undefined }
            : n,
        ),
      }));
      return;
    }
    if (d.type === "node") {
      setAssetDropActive(
        !!document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".sidebar-assets"),
      );
      const dx = (e.clientX - d.startX) / view.zoom,
        dy = (e.clientY - d.startY) / view.zoom;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > 3) {
        record();
        d.moved = true;
      }
      if (d.moved)
        setDoc((v) => ({
          ...v,
          nodes: v.nodes.map((n) => {
            const start = d.nodes.find((a) => a.id === n.id);
            return d.ids?.includes(n.id) && start
              ? { ...n, x: start.x + dx, y: start.y + dy }
              : n;
          }),
        }));
      return;
    }
    if (d.type === "pen") {
      const p = toWorld(e);
      setDoc((v) => ({
        ...v,
        nodes: v.nodes.map((n) =>
          n.id === d.id
            ? {
                ...n,
                points: [...(n.points || []), [p.x - d.startX, p.y - d.startY]],
                w: Math.max(n.w, p.x - d.startX, 1),
                h: Math.max(n.h, p.y - d.startY, 1),
              }
            : n,
        ),
      }));
    }
  };
  const pointerUp = (e: React.PointerEvent) => {
    const current = drag.current;
    setAssetDropActive(false);
    if (
      current?.type === "node" &&
      current.moved &&
      e.type !== "pointercancel" &&
      document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest(".sidebar-assets")
    ) {
      saveAssetFrom(
        { ...docRef.current, nodes: current.nodes },
        current.ids || [],
      );
      setDoc((doc) => ({
        ...doc,
        nodes: doc.nodes.map((n) =>
          current.ids?.includes(n.id)
            ? current.nodes.find((original) => original.id === n.id) || n
            : n,
        ),
      }));
      undoStack.current.pop();
      setHistoryVersion((value) => value + 1);
    }
    suppressDoubleClick.current = !!current?.moved;
    if (current?.type === "scene-region") {
      const p = toWorld(e),
        bounds = {
          x: Math.min(p.x, current.startX),
          y: Math.min(p.y, current.startY),
          w: Math.abs(p.x - current.startX),
          h: Math.abs(p.y - current.startY),
        };
      if (
        e.type !== "pointercancel" &&
        bounds.w * current.view.zoom >= 12 &&
        bounds.h * current.view.zoom >= 12
      ) {
        const count = docRef.current.scenes?.length || 0;
        if (count < 100) {
          const scene = { id: uid(), title: `장면 ${count + 1}`, ...bounds };
          commit((d) => ({ ...d, scenes: [...(d.scenes || []), scene] }));
          setSceneIndex(count);
          notify("지정한 영역을 발표 장면으로 저장했어요.");
        }
        setSceneRegionMode(false);
      } else if (e.type !== "pointercancel")
        notify("가로·세로 12px 이상의 영역을 드래그해 주세요.");
      setSceneRegion(null);
    }
    if (current?.type === "connect" && current.moved && current.id) {
      const target =
        e.type === "pointercancel" ? null : findConnectionTarget(e, current.id);
      if (target)
        finishConnection(current.id, target.id, current.port, target.port);
      else {
        setConnectFrom(null);
        setConnectFromPort(undefined);
        setConnectionPreview(null);
        setTool("select");
      }
    }
    if (current?.type === "path-edit" && current.moved)
      setDoc((d) => ({
        ...d,
        nodes: d.nodes.map((n) =>
          n.id === current.id ? normalizePathItem(n) : n,
        ),
      }));
    if (current?.type === "pen") {
      setDoc((d) => ({
        ...d,
        nodes: d.nodes.map((n) => {
          if (n.id !== current.id || !n.points?.length) return n;
          const xs = n.points.map((p) => p[0]),
            ys = n.points.map((p) => p[1]),
            minX = Math.min(...xs),
            minY = Math.min(...ys);
          return {
            ...n,
            x: n.x + minX,
            y: n.y + minY,
            w: Math.max(3, Math.max(...xs) - minX),
            h: Math.max(3, Math.max(...ys) - minY),
            points: n.points.map((p) => [p[0] - minX, p[1] - minY]),
          };
        }),
      }));
    }
    drag.current = null;
    setMarquee(null);
    const captureTarget = e.target;
    if (
      captureTarget instanceof Element &&
      captureTarget.hasPointerCapture(e.pointerId)
    )
      captureTarget.releasePointerCapture(e.pointerId);
  };
  const fitSelectedText = (
    mode: "both" | "height" | "width" = "both",
    ids = selected,
  ) => {
    const patches = new Map<
      string,
      {
        w: number;
        h: number;
        x: number;
        y: number;
        autoFit: "both" | "height" | "width";
      }
    >();
    for (const node of docRef.current.nodes.filter((n) => ids.includes(n.id))) {
      const size = measureTextFit(node, mode);
      if (size)
        patches.set(node.id, {
          ...size,
          x: mode !== "both" ? node.x : node.x + (node.w - size.w) / 2,
          y: mode !== "both" ? node.y : node.y + (node.h - size.h) / 2,
          autoFit: mode,
        });
    }
    if (patches.size)
      commit((d) => ({
        ...d,
        nodes: d.nodes.map((n) => ({ ...n, ...patches.get(n.id) })),
      }));
  };
  const rotateSelected = (degrees: number) => {
    const bounds = selectionBounds(
      docRef.current.nodes.filter((n) => selected.includes(n.id)),
    );
    if (!bounds) return;
    commit((d) => ({
      ...d,
      nodes: rotateSelection(
        d.nodes,
        selected,
        { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 },
        degrees,
      ),
    }));
  };
  const openPanel = (p: Panel) => {
    if (p === "journey") {
      setJourneyOpen(true);
      setPanel("journey");
    } else setPanel(panel === p ? null : p);
    setSearch("");
    setSelected([]);
    setExportOpen(false);
  };
  const addTemplate = (id: string) => {
    const p = center();
    const t = templateDoc(id, p.x - 350, p.y - 260);
    commit((d) => ({
      ...d,
      nodes: [...d.nodes, ...t.nodes],
      edges: [...d.edges, ...t.edges],
    }));
    setPanel(null);
    setTool("select");
    setSelected(t.nodes.map((n) => n.id));
    setTimeout(() => fit(t.nodes), 0);
    notify("템플릿 전체를 선택했어요. 드래그해 함께 옮겨 보세요.");
  };
  const download = (name: string, body: string, type: string) => {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportUrl = async () => {
    setExportOpen(false);
    setShareOpen(true);
    setShareBusy(true);
    setShareUrl("");
    try {
      setShareUrl(await createShareUrl(docRef.current));
    } catch (e) {
      notify(
        e instanceof Error && e.message === "too-large"
          ? "URL로 담기에는 보드가 너무 큽니다. JSON 파일로 내보내 주세요."
          : "공유 URL을 만들지 못했습니다. 다시 시도하거나 JSON으로 내보내 주세요.",
      );
      setShareOpen(false);
    } finally {
      setShareBusy(false);
    }
  };
  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("보드 URL을 복사했어요.");
    } catch {
      shareInputRef.current?.focus();
      shareInputRef.current?.select();
      notify("URL을 선택했어요. 복사 단축키로 복사해 주세요.");
    }
  };
  useEffect(() => {
    if (
      shareImportStarted.current ||
      !new URLSearchParams(location.hash.slice(1)).has("board")
    )
      return;
    shareImportStarted.current = true;
    const hash = location.hash;
    void (async () => {
      try {
        const data = await readShareHash(hash);
        if (!validDoc(data)) throw new Error("invalid-board");
        const entry: StoredBoard = { id: uid(), doc: data };
        if (!activateBoard(entry.id, [...boardsRef.current, entry])) return;
        const remaining = new URLSearchParams(location.hash.slice(1));
        remaining.delete("board");
        history.replaceState(
          null,
          "",
          location.pathname +
            location.search +
            (remaining.size ? `#${remaining}` : ""),
        );
        setTimeout(() => fit(data.nodes), 80);
        notify("공유 링크의 보드를 새 보드로 가져왔어요.");
      } catch {
        notify(
          "공유 링크가 올바르지 않거나 손상되었습니다. 링크 전체를 확인해 주세요.",
        );
      }
    })();
  }, []);
  const exportJson = () => {
    download(
      doc.title + ".json",
      JSON.stringify(doc, null, 2),
      "application/json",
    );
    setExportOpen(false);
    notify("보드를 JSON 파일로 내보냈어요.");
  };
  const exportSvg = () => {
    const nodes = orderedLayerItems(docRef.current).filter((node) =>
      isItemVisible(docRef.current, node),
    );
    if (!nodes.length) {
      notify("먼저 보드에 요소를 추가해 주세요.");
      return;
    }
    const bounds = selectionBounds(nodes)!;
    const minX = bounds.x - 40,
      minY = bounds.y - 40,
      maxX = bounds.x + bounds.w + 40,
      maxY = bounds.y + bounds.h + 40;
    const esc = (v: string) =>
      v.replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&apos;",
          })[c]!,
      );
    const nodeBodies = nodes
      .map((n) => {
        const scale = n.scale ?? 1,
          w = n.w / scale,
          h = n.h / scale;
        const transform = `translate(${n.x},${n.y}) rotate(${itemRotation(n)},${n.w / 2},${n.h / 2}) scale(${scale})`;
        if (n.type === "text" && n.variant === "tree") {
          const original = document
            .getElementById("node-" + n.id)
            ?.querySelector<HTMLElement>(".tree-memo-content");
          if (original) {
            const clone = original.cloneNode(true) as HTMLElement;
            clone
              .querySelectorAll(
                "button,.tree-memo-toggle-spacer,.tree-memo-count",
              )
              .forEach((el) => el.remove());
            clone
              .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
                "input,textarea",
              )
              .forEach((el) =>
                el.replaceWith(document.createTextNode(el.value)),
              );
            Object.assign(clone.style, {
              fontFamily: fontFamily(n.font || doc.font),
              fontSize: `${n.fontSize ?? doc.fontSize ?? 16}px`,
              lineHeight: String(itemLineHeight(n, doc)),
              color: getComputedStyle(original).color,
              padding: "8px",
            });
            return `<g transform="${transform}"><rect width="${w}" height="${h}" fill="${esc(textBackgroundColor(n))}"/><foreignObject width="${w}" height="${h}">${new XMLSerializer().serializeToString(clone)}</foreignObject></g>`;
          }
        }
        if (n.type === "image")
          return `<g transform="${transform}"><image width="${w}" height="${h}" href="${esc(n.imageSrc || "")}" opacity="${n.opacity ?? 1}" preserveAspectRatio="xMidYMid meet"/></g>`;
        if (n.type === "chart") {
          const sheet = document
            .getElementById("node-" + n.id)
            ?.querySelector<HTMLElement>(".data-sheet-view");
          if (sheet) {
            const clone = sheet.cloneNode(true) as HTMLElement;
            clone
              .querySelectorAll<HTMLTextAreaElement>("textarea")
              .forEach((input) => {
                const value = document.createElement("div");
                value.style.cssText = input.style.cssText;
                value.textContent = input.value;
                input.replaceWith(value);
              });
            clone
              .querySelectorAll<HTMLElement>(".data-sheet-scroll")
              .forEach((el) => {
                el.style.overflow = "hidden";
              });
            clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
            clone.style.background = paintColor(n.color, n.opacity);
            clone.style.width = `${w}px`;
            clone.style.height = `${h}px`;
            return `<g transform="${transform}"><foreignObject width="${w}" height="${h}">${new XMLSerializer().serializeToString(clone)}</foreignObject></g>`;
          }
          const svg = document
            .getElementById("node-" + n.id)
            ?.querySelector("svg.data-chart");
          return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="12" fill="${esc(paintColor(n.color, n.opacity))}"/>${svg ? `<svg width="${w}" height="${h}" viewBox="${esc(svg.getAttribute("viewBox") || "0 0 720 430")}" font-family="sans-serif">${svg.innerHTML}</svg>` : ""}</g>`;
        }
        if (n.type === "mindmap") {
          const svg = document
            .getElementById("node-" + n.id)
            ?.querySelector("svg.mindmap-content");
          return `<g transform="${transform}">${svg ? `<svg width="${w}" height="${h}" viewBox="${esc(svg.getAttribute("viewBox") || "0 0 900 500")}" opacity="${n.opacity ?? 1}" color="${esc(getComputedStyle(svg).color)}">${svg.innerHTML}</svg>` : `<text x="16" y="32">${esc(n.text)}</text>`}</g>`;
        }
        if (n.type === "embed")
          return `<g transform="${transform}"><rect width="${w}" height="${h}" fill="#f6f8f3" stroke="#dce5d5"/><a href="${esc(embedUrl(n.text) || "")}" target="_blank"><text x="16" y="32" font-family="sans-serif" font-size="14" fill="#344b3c">${esc(n.text || "외부 콘텐츠")}</text></a></g>`;
        if (n.type === "icon" && n.emoji)
          return `<g transform="${transform}"><text x="${w / 2}" y="${h / 2}" text-anchor="middle" dominant-baseline="central" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif" font-size="${Math.min(w, h) * 0.82}" opacity="${n.opacity ?? 1}">${esc(n.emoji)}</text>${n.text.trim() ? `<text x="${w / 2}" y="${h + 22}" text-anchor="middle" font-family="sans-serif" font-size="${n.fontSize ?? doc.fontSize ?? 16}" fill="#344b3c">${esc(n.text)}</text>` : ""}</g>`;
        if (n.type === "icon" && vectorById.get(n.icon || "")?.technical) {
          const icon = document
            .getElementById("node-" + n.id)
            ?.querySelector(".technical-icon svg");
          const size = Math.min(w, h) * 0.84;
          return `<g transform="${transform}" color="${esc(paintColor(n.color, n.opacity))}">${icon ? `<svg x="${(w - size) / 2}" y="${(h - size) / 2}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n.strokeWidth ?? 1.5}" stroke-linecap="round" stroke-linejoin="round">${icon.innerHTML}</svg>` : ""}${n.text.trim() ? `<text x="${w / 2}" y="${h + 22}" text-anchor="middle" font-family="sans-serif" font-size="${n.fontSize ?? doc.fontSize ?? 16}" fill="#344b3c">${esc(n.text)}</text>` : ""}</g>`;
        }
        if (n.richText !== undefined)
          return `<g transform="${transform}">${n.type === "text" ? `<rect width="${w}" height="${h}" fill="${esc(textBackgroundColor(n))}"/>` : ""}<foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:${n.type === "text" ? textBackgroundInk(n, doc.background?.color) : "#344b3c"};font-family:sans-serif;font-size:${n.fontSize ?? docRef.current.fontSize ?? 16}px;line-height:${n.lineHeight ?? docRef.current.lineHeight ?? 1.8};overflow-wrap:anywhere">${richHtmlForSvg(n.richText)}</div></foreignObject></g>`;
        const el = document.getElementById("node-" + n.id);
        const text = el?.innerText || n.text;
        const graph = el?.querySelector("svg.graph-svg");
        const mermaid =
          n.type === "mermaid"
            ? el?.querySelector(".mermaid-content svg")
            : null;
        const icon =
          n.type === "icon" ? el?.querySelector(".visual-icon svg") : null;
        const drawing = ["pen", "path"].includes(n.type)
          ? el?.querySelector("svg")
          : null;
        const embedded = mermaid || graph || icon || drawing;
        return `<g transform="translate(${n.x},${n.y}) rotate(${itemRotation(n)},${n.w / 2},${n.h / 2}) scale(${scale})"><rect width="${w}" height="${h}" rx="${n.type === "ellipse" ? n.w / 2 : 10}" fill="${esc(n.type === "text" ? textBackgroundColor(n) : paintColor(n.color, n.opacity))}" stroke="${n.type === "text" ? "none" : "#d6ddd4"}"/>${embedded ? `<svg x="15" y="${n.type === "graph" ? 70 : 15}" width="${w - 30}" height="${h - 50}" viewBox="${embedded.getAttribute("viewBox") || `0 0 ${w} ${h}`}">${embedded.innerHTML}</svg>` : ""}${text
          .split("\n")
          .slice(0, embedded ? 2 : 12)
          .map(
            (line, i) =>
              `<text x="${n.textAlign === "right" ? w - 20 : n.textAlign === "center" ? w / 2 : 20}" text-anchor="${n.textAlign === "right" ? "end" : n.textAlign === "center" ? "middle" : "start"}" y="${32 + i * 25}" font-family="sans-serif" font-size="${n.fontSize ?? docRef.current.fontSize ?? 16}" fill="${n.type === "text" ? textBackgroundInk(n, doc.background?.color) : "#344b3c"}">${esc(line)}</text>`,
          )
          .join("")}</g>`;
      })
      .map((body, index) => ({
        z: itemZIndex(docRef.current, nodes[index]),
        body: `<g opacity="${layerOpacity(docRef.current, nodes[index])}">${body}</g>`,
      }));
    const edgeBodies = doc.edges.map((e) => {
      const a = nodes.find((n) => n.id === e.from),
        b = nodes.find((n) => n.id === e.to);
      if (!a || !b) return null;
      const right = b.x + b.w / 2 >= a.x + a.w / 2,
        start = connectionPoint(a, e.fromPort ?? right),
        end = connectionPoint(b, e.toPort ?? !right);
      const length = Math.max(
        45,
        Math.hypot(end.x - start.x, end.y - start.y) / 2,
      );
      const path = `M${start.x} ${start.y} C${start.x + start.dx * length} ${start.y + start.dy * length},${end.x + end.dx * length} ${end.y + end.dy * length},${end.x} ${end.y}`;
      return {
        z: edgeZIndex(doc, a, b),
        body: `<g opacity="${Math.min(layerOpacity(doc, a), layerOpacity(doc, b))}"><defs>${arrowMarkerSvg("export-start-" + e.id, e.startArrow ?? "none", e.color, e.strokeWidth ?? 1.5)}${arrowMarkerSvg("export-end-" + e.id, e.endArrow ?? "open", e.color, e.strokeWidth ?? 1.5)}${shaftMaskSvg("export-mask-" + e.id, path, e.startArrow ?? "none", e.endArrow ?? "open", e.strokeWidth ?? 1.5)}</defs><path d="M${start.x} ${start.y} C${start.x + start.dx * length} ${start.y + start.dy * length},${end.x + end.dx * length} ${end.y + end.dy * length},${end.x} ${end.y}" fill="none" stroke="${esc(e.color)}" stroke-width="${e.strokeWidth ?? 1.5}" stroke-dasharray="${edgeDash(e) ?? "none"}" stroke-linecap="round" mask="${shaftMaskSvg("export-mask-" + e.id, path, e.startArrow ?? "none", e.endArrow ?? "open", e.strokeWidth ?? 1.5) ? `url(#export-mask-${esc(e.id)})` : "none"}"/><path d="${path}" fill="none" stroke="none" marker-start="${(e.startArrow ?? "none") === "none" ? "none" : `url(#export-start-${esc(e.id)})`}" marker-end="${(e.endArrow ?? "open") === "none" ? "none" : `url(#export-end-${esc(e.id)})`}"/></g>`,
      };
    });
    const body = [
      ...nodeBodies,
      ...edgeBodies.filter((entry) => entry !== null),
    ]
      .sort((a, b) => a.z - b.z)
      .map((entry) => entry.body)
      .join("");
    download(
      doc.title + ".svg",
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10" fill="none" stroke="#82907f"/></marker></defs>${backgroundSvg(doc.background, { x: minX, y: minY, w: maxX - minX, h: maxY - minY })}${body}</svg>`,
      "image/svg+xml",
    );
    setExportOpen(false);
    notify("SVG 파일로 내보냈어요.");
  };
  const importJson = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw Error();
      const data = JSON.parse(await file.text());
      if (!validDoc(data)) throw Error();
      commit(() => data, "replace");
      setChosenLayerId("default");
      setEditing(null);
      setEdgeSelection(null);
      setSelected([]);
      setTimeout(() => fit(data.nodes), 50);
      notify("보드를 불러왔어요.");
    } catch {
      notify("올바른 Whole Board JSON 파일을 선택해 주세요.");
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const selectedItems = doc.nodes.filter((n) => selected.includes(n.id));
  const selectedGroupIds = new Set(
    selectedItems.flatMap((n) => (n.groupId ? [n.groupId] : [])),
  );
  const onlyGroupId =
    selectedGroupIds.size === 1 ? [...selectedGroupIds][0] : undefined;
  const isSingleGroup =
    selectedItems.length > 1 &&
    !!onlyGroupId &&
    selectedItems.every((n) => n.groupId === onlyGroupId) &&
    doc.nodes.filter((n) => n.groupId === onlyGroupId).length ===
      selectedItems.length;
  const groupBounds =
    selectedItems.length > 1 ? selectionBounds(selectedItems) : null;
  const activeNode =
    selected.length === 1 ? doc.nodes.find((n) => n.id === selected[0]) : null;
  const activeSheet = useMemo(() => {
    try {
      return activeNode?.type === "chart" ? readChart(activeNode.text) : null;
    } catch {
      return null;
    }
  }, [activeNode?.type, activeNode?.text]);
  const activeTreeMemo =
    activeNode?.type === "text" && activeNode.variant === "tree";
  const contentEditorNode = doc.nodes.find((n) => n.id === contentEditorId);
  const editingNode = doc.nodes.find((n) => n.id === editing);
  const editingTreeMemo =
    editingNode?.type === "text" && editingNode.variant === "tree";
  useLayoutEffect(() => {
    const el = inspectorRef.current,
      canvas = canvasRef.current;
    if (!el || !canvas) return;
    const measure = () => {
      const next = {
        w: el.offsetWidth,
        h: Math.max(el.scrollHeight + 2, el.offsetHeight),
        canvasW: canvas.clientWidth,
        canvasH: Math.max(
          1,
          Math.min(
            canvas.clientHeight,
            (window.visualViewport?.offsetTop ?? 0) +
              (window.visualViewport?.height ?? window.innerHeight) -
              canvas.getBoundingClientRect().top,
          ),
        ),
      };
      setInspectorMetrics((old) =>
        Object.keys(next).every(
          (k) => old[k as keyof typeof old] === next[k as keyof typeof next],
        )
          ? old
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(canvas);
    const changes = new MutationObserver(measure);
    changes.observe(el, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "hidden"],
    });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      changes.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [activeNode?.id, inspectorVisible, panel, editing, contentEditorId, tool]);
  useLayoutEffect(() => {
    const menu = selectionMenuRef.current,
      canvas = canvasRef.current;
    if (!menu || !canvas) return;
    const measure = () => {
      const next = {
        w: menu.offsetWidth,
        h: menu.offsetHeight,
        canvasW: canvas.clientWidth,
        canvasH: canvas.clientHeight,
      };
      setSelectionMenuMetrics((old) =>
        Object.keys(next).every(
          (k) => old[k as keyof typeof old] === next[k as keyof typeof next],
        )
          ? old
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(menu);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [selected.length, isSingleGroup, sidebar]);
  const selectionMenuPosition = groupBounds
    ? inspectorPlacement(
        {
          x: view.x + groupBounds.x * view.zoom,
          y: view.y + groupBounds.y * view.zoom - 58,
          w: groupBounds.w * view.zoom,
          h: groupBounds.h * view.zoom,
        },
        {
          w: selectionMenuMetrics.canvasW,
          h: Math.max(80, selectionMenuMetrics.canvasH - 58),
        },
        selectionMenuMetrics,
        doc.nodes
          .filter((n) => !selected.includes(n.id))
          .map((n) => {
            const b = itemBounds(n);
            return {
              x: view.x + b.x * view.zoom,
              y: view.y + b.y * view.zoom - 58,
              w: b.w * view.zoom,
              h: b.h * view.zoom,
              weight: n.type === "frame" ? 0.1 : 1,
            };
          }),
      )
    : null;
  const inspectorAnchor = activeNode ? itemBounds(activeNode) : null;
  const inspectorPosition = inspectorAnchor
    ? inspectorMetrics.canvasW <= 600
      ? {
          x: Math.max(12, inspectorMetrics.canvasW - inspectorMetrics.w - 12),
          y: Math.min(104, Math.max(12, inspectorMetrics.canvasH - 132)),
          h: Math.max(
            1,
            inspectorMetrics.canvasH -
              Math.min(104, Math.max(12, inspectorMetrics.canvasH - 132)) -
              12,
          ),
        }
      : inspectorPlacement(
          {
            x: view.x + inspectorAnchor.x * view.zoom,
            y: view.y + inspectorAnchor.y * view.zoom,
            w: inspectorAnchor.w * view.zoom,
            h: inspectorAnchor.h * view.zoom,
          },
          { w: inspectorMetrics.canvasW, h: inspectorMetrics.canvasH },
          inspectorMetrics,
          doc.nodes
            .filter((n) => n.id !== activeNode?.id)
            .map((n) => {
              const b = itemBounds(n);
              return {
                x: view.x + b.x * view.zoom,
                y: view.y + b.y * view.zoom,
                w: b.w * view.zoom,
                h: b.h * view.zoom,
                weight: n.type === "frame" ? 0.1 : n.type === "text" ? 0.3 : 1,
              };
            }),
        )
    : null;
  const toolItems: {
    id: Tool | "shape";
    icon: LucideIcon;
    label: string;
    key: string;
  }[] = [
    { id: "select", icon: MousePointer2, label: "선택", key: "V" },
    { id: "hand", icon: Hand, label: "이동", key: "H" },
    { id: "text", icon: Type, label: "텍스트", key: "T" },
    { id: "sticky", icon: StickyNote, label: "스티키 노트", key: "N" },
    { id: "shape", icon: Shapes, label: "도형", key: "S" },
    { id: "connect", icon: MoveUpRight, label: "연결선", key: "C" },
    { id: "pen", icon: Pencil, label: "펜", key: "P" },
    { id: "path", icon: PenTool, label: "패스", key: "B" },
  ];
  void historyVersion;
  return (
    <div
      className={
        "app " +
        (!sidebar ? "sidebar-hidden " : "") +
        (presentation ? "presentation" : "")
      }
      {...textLinkHandlers}
    >
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => importJson(e.target.files?.[0])}
      />
      {!presentation && (
        <>
          <aside
            className="sidebar"
            inert={
              !!aiPreview ||
              !!contentEditorId ||
              newChart ||
              ["canvas", "mermaid", "chart"].includes(editingNode?.type ?? "")
            }
          >
            <a
              title="Whole Board — 모든 생각을 펼치는 하나의 보드"
              className="brand"
              href="#"
              onClick={(e) => {
                e.preventDefault();
                fit();
              }}
            >
              <span className="brand-symbol">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>
                Whole Board<span className="brand-dot">.</span>
              </span>
            </a>
            <div className="workspace-switch">
              <span className="workspace-symbol">S</span>
              <div>
                <strong>나의 생각 공간</strong>
                <span>Personal workspace</span>
              </div>
              <LockKeyhole size={13} />
            </div>
            <div className="side-nav">
              <button
                className={
                  !panel || panel === "boards"
                    ? "nav-button active"
                    : "nav-button"
                }
                data-panel-trigger
                onClick={() => openPanel("boards")}
              >
                <LayoutGrid size={17} />
                <span>나의 보드</span>
                <span className="nav-count">{boards.length}</span>
              </button>
              <button
                className={
                  "nav-button " + (panel === "templates" ? "active" : "")
                }
                data-panel-trigger
                onClick={() => openPanel("templates")}
              >
                <Shapes size={17} />
                <span>템플릿 라이브러리</span>
                <span className="new-dot" />
              </button>
            </div>
            <div className="side-section-label">
              MY BOARDS
              <button
                className="tiny-button"
                title="새 보드 만들기"
                onClick={() => {
                  setBoardModal(true);
                  setDraftTitle("새로운 생각");
                }}
              >
                <Plus size={15} />
              </button>
            </div>
            <div className="board-list" aria-label="저장된 보드">
              {boards.map((board) => (
                <div className="saved-board-row" key={board.id}>
                  <button
                    className={
                      "board-nav " +
                      (board.id === activeBoardId ? "active" : "")
                    }
                    aria-current={
                      board.id === activeBoardId ? "page" : undefined
                    }
                    onClick={() => {
                      if (board.id === activeBoardId) {
                        setPanel(null);
                        fit();
                      } else activateBoard(board.id);
                    }}
                  >
                    <span className="board-preview">
                      <span />
                      <span />
                      <span />
                    </span>
                    <span>
                      {board.id === activeBoardId ? doc.title : board.doc.title}
                    </span>
                    {board.id === activeBoardId && <Check size={13} />}
                  </button>
                  <button
                    className="delete-board-button"
                    aria-label={`${board.id === activeBoardId ? doc.title : board.doc.title} 보드 삭제`}
                    title="보드 삭제"
                    onClick={() => setDeleteBoardId(board.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <button
              className="new-board"
              onClick={() => {
                setBoardModal(true);
                setDraftTitle("새로운 생각");
              }}
            >
              <Plus size={15} />새 보드 만들기
            </button>
            <section
              className={
                "sidebar-assets" + (assetDropActive ? " asset-drop-active" : "")
              }
              aria-label="내 에셋 보관함"
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes(ASSET_SELECTION_TYPE)) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                }
              }}
              onDrop={(e) => {
                if (e.dataTransfer.types.includes(ASSET_SELECTION_TYPE)) {
                  e.preventDefault();
                  saveSelectionAsset();
                }
              }}
            >
              <div className="sidebar-assets-heading">
                <button
                  data-panel-trigger
                  onClick={() => openPanel("saved-assets")}
                >
                  <Box size={13} />내 에셋 <span>{savedAssets.length}</span>
                </button>
                <button
                  disabled={!selected.length}
                  title="선택 항목을 내 에셋에 저장"
                  aria-label="선택 항목을 내 에셋에 저장"
                  onClick={saveSelectionAsset}
                >
                  저장
                </button>
              </div>
              {savedAssets.slice(0, 5).map((asset) => (
                <div className="sidebar-asset-row" key={asset.id}>
                  <button
                    className="sidebar-asset"
                    title={`${asset.name} 에셋 추가`}
                    onClick={() => addSavedAsset(asset)}
                  >
                    <SavedAssetIcon asset={asset} />
                    <span>{asset.name || "이름 없는 에셋"}</span>
                  </button>
                  <button
                    className="sidebar-asset-rename"
                    aria-label={`${asset.name} 에셋 이름 수정`}
                    title="에셋 이름 수정"
                    data-panel-trigger
                    onClick={() => {
                      setPanel("saved-assets");
                      setRenameAssetId(asset.id);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    className="sidebar-asset-delete"
                    aria-label={`${asset.name} 에셋 삭제`}
                    title="에셋 삭제"
                    onClick={() =>
                      storeAssets(
                        readSavedAssets().filter(
                          (item) => item.id !== asset.id,
                        ),
                      )
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              {(!savedAssets.length || !!selected.length) && (
                <p>
                  {assetDropActive
                    ? "놓아서 내 에셋에 저장"
                    : "선택 항목을 끌어 놓거나 저장"}
                </p>
              )}
              {savedAssets.length > 5 && (
                <button
                  className="sidebar-assets-more"
                  data-panel-trigger
                  onClick={() => openPanel("saved-assets")}
                >
                  모두 보기
                </button>
              )}
            </section>
            <div className="sidebar-bottom">
              <button
                className="storage-info"
                onClick={() =>
                  notify(
                    "서버 없이 동작합니다. 보드는 이 브라우저에 저장되며 JSON으로 백업할 수 있어요.",
                  )
                }
              >
                <span className="status-dot" />
                <span>이 기기에 안전하게 저장</span>
                <CircleHelp size={13} />
              </button>
              <button
                className="sidebar-footer"
                title="도움말"
                onClick={() => setHelp(true)}
              >
                <span>Whole Board</span>
                <span>
                  Made for your mind <ArrowUpRight size={11} />
                </span>
              </button>
            </div>
          </aside>
        </>
      )}
      <main
        className="main"
        inert={
          !!contentEditorId ||
          newChart ||
          ["canvas", "mermaid", "chart"].includes(editingNode?.type ?? "")
        }
      >
        {!presentation && (
          <section className="board-header">
            <div className="board-heading" inert={!!aiPreview}>
              <div className="board-title-row">
                <button
                  className="collapse-button"
                  title={sidebar ? "사이드바 접기" : "사이드바 펼치기"}
                  onClick={() => setSidebar(!sidebar)}
                >
                  {sidebar ? <PanelLeftClose size={18} /> : <Menu size={18} />}
                </button>
                <input
                  aria-label="보드 이름"
                  value={doc.title}
                  onFocus={() => record()}
                  onChange={(e) =>
                    setDoc((d) => ({ ...d, title: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="board-actions">
              <div className="board-action-controls" inert={!!aiPreview}>
                <BackgroundSettings
                  value={doc.background}
                  onStart={record}
                  onChange={(background, history = true) => {
                    if (history) commit((d) => ({ ...d, background }));
                    else setDoc((d) => ({ ...d, background }));
                  }}
                />
                <div className="typography-control">
                  <button
                    className="board-font-picker"
                    title="보드 기본 글자 설정"
                    aria-expanded={typographyOpen}
                    onClick={() => setTypographyOpen(!typographyOpen)}
                  >
                    <Type size={14} />
                    <span>
                      {
                        WEB_FONTS.find(
                          (f) => f.id === (doc.font || "noto-sans"),
                        )?.label
                      }
                    </span>
                    <ChevronDown size={11} />
                  </button>
                  {typographyOpen && (
                    <div className="typography-menu">
                      <strong>보드 기본 글자</strong>
                      <label>
                        글꼴
                        <select
                          aria-label="보드 기본 글꼴"
                          value={doc.font || "noto-sans"}
                          onChange={(e) =>
                            commit((d) => ({
                              ...d,
                              font: e.target.value as FontId,
                            }))
                          }
                        >
                          <FontOptions />
                        </select>
                      </label>
                      <div>
                        <label>
                          글자 크기
                          <NumberInput
                            aria-label="보드 기본 글자 크기"
                            type="number"
                            min="8"
                            max="96"
                            value={doc.fontSize ?? 16}
                            onFocus={record}
                            onChange={(e) =>
                              setDoc((d) => ({
                                ...d,
                                fontSize: Math.max(
                                  8,
                                  Math.min(96, Number(e.target.value)),
                                ),
                              }))
                            }
                          />
                        </label>
                        <label>
                          줄 간격 비율
                          <NumberInput
                            aria-label="보드 기본 줄 간격"
                            type="number"
                            min="1"
                            max="3"
                            step="0.1"
                            value={doc.lineHeight ?? 1.8}
                            onFocus={record}
                            onChange={(e) =>
                              setDoc((d) => ({
                                ...d,
                                lineHeight: Math.max(
                                  1,
                                  Math.min(3, Number(e.target.value)),
                                ),
                              }))
                            }
                          />
                        </label>
                      </div>
                      <p>따로 지정하지 않은 항목에 적용됩니다.</p>
                    </div>
                  )}
                </div>
                <div className="presentation-control">
                  <button
                    className="secondary-button presentation-button"
                    onClick={() => startPresentation(false)}
                  >
                    <Presentation size={15} />
                    발표 모드
                  </button>
                  <button
                    className="journey-trigger secondary-button"
                    title="발표 여정 설계"
                    aria-label="발표 여정 설계"
                    data-panel-trigger
                    onClick={() => openPanel("journey")}
                  >
                    <ChevronDown size={13} />
                  </button>
                </div>
                <div className="export-wrap">
                  <button
                    className="primary-button"
                    onClick={() => setExportOpen(!exportOpen)}
                  >
                    <ArrowDownToLine size={15} />
                    내보내기
                    <ChevronDown size={13} />
                  </button>
                  {exportOpen && (
                    <div className="dropdown export-menu">
                      <span className="dropdown-label">
                        아이디어를 간직하세요
                      </span>
                      <button onClick={exportUrl}>
                        <Link size={16} />
                        <div>
                          URL로 내보내기<span>링크로 보드 사본 공유</span>
                        </div>
                        <Copy size={14} />
                      </button>
                      <button onClick={exportJson}>
                        <FileJson size={16} />
                        <div>
                          JSON 파일<span>다시 편집할 수 있는 보드 원본</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <button onClick={exportSvg}>
                        <Image size={16} />
                        <div>
                          SVG 이미지<span>벡터 이미지로 저장</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <div className="dropdown-separator" />
                      <button
                        onClick={() => {
                          fileRef.current?.click();
                          setExportOpen(false);
                        }}
                      >
                        <Upload size={16} />
                        <div>
                          보드 가져오기<span>JSON 파일에서 복원</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {aiEnabled && (
                <button
                  className="secondary-button ai-launcher"
                  aria-label="AI 작성·수정"
                  aria-expanded={aiOpen}
                  onClick={() => {
                    if (aiPreview) {
                      setAiPreview(null);
                      setAiOpen(true);
                    } else setAiOpen((open) => !open);
                    setPanel(null);
                  }}
                >
                  <Sparkles size={15} />
                  <span>AI</span>
                </button>
              )}
            </div>
          </section>
        )}
        <div className="board-workspace">
          <div
            className={
              "canvas tool-" +
              tool +
              (sceneRegionMode ? " scene-region-mode" : "")
            }
            ref={canvasRef}
            tabIndex={-1}
            style={backgroundStyle(doc.background, view)}
            onPointerDownCapture={touchDownCapture}
            onPointerMoveCapture={touchMoveCapture}
            onPointerUpCapture={touchUpCapture}
            onPointerCancelCapture={touchUpCapture}
            onClickCapture={(e) => {
              if (suppressTouchClick.current && e.detail !== 0) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onPointerDown={(e) => pointerDown(e)}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
            onDoubleClick={(e) => {
              if (tool === "path") {
                e.stopPropagation();
                completePath(false);
                setTool("select");
                return;
              }
              if (
                e.target !== e.currentTarget ||
                suppressDoubleClick.current ||
                tool !== "select" ||
                presentation ||
                spaceRef.current
              )
                return;
              const n = addNode("text", {}, toWorld(e));
              setEditing(n.id);
            }}
          >
            {!presentation && boardSearchOpen && (
              <BoardSearch
                doc={doc}
                query={boardQuery}
                types={boardSearchTypes}
                onQueryChange={setBoardQuery}
                onTypesChange={setBoardSearchTypes}
                onClose={closeBoardSearch}
                onSelect={(item) => {
                  setTool("select");
                  setEditing(null);
                  setEdgeSelection(null);
                  setConnectFrom(null);
                  setSelected(isItemEditable(doc, item) ? [item.id] : []);
                  fit([item]);
                  closeBoardSearch();
                }}
              />
            )}
            {!presentation && layersOpen && (
              <LayersPanel
                doc={doc}
                activeId={activeLayer.id}
                selectedCount={selected.length}
                onActivate={setChosenLayerId}
                onAdd={addLayer}
                onChange={changeLayer}
                onChangeStart={record}
                onSolo={showOnlyLayer}
                onUnlockOnly={unlockOnlyLayer}
                onReorder={reorderLayer}
                onDelete={deleteLayer}
                onMergeDown={mergeLayerDown}
                onMoveSelection={moveSelectionToLayer}
                onClose={() => setLayersOpen(false)}
              />
            )}
            {!presentation && (
              <>
                <div
                  className="canvas-top-label canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span className="live-dot" />
                  자유롭게 생각하세요
                  <span className="label-divider" />
                  INFINITE CANVAS
                </div>
                <div
                  className="canvas-top-right canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span>{doc.nodes.length}개의 요소</span>
                  <button
                    title="보드 검색 (⌘/Ctrl+F)"
                    aria-label="보드 검색"
                    aria-expanded={boardSearchOpen}
                    onClick={() => {
                      setBoardSearchOpen(!boardSearchOpen);
                      setLayersOpen(false);
                    }}
                  >
                    <Search size={15} />
                  </button>
                  <button
                    className="layer-panel-trigger"
                    title="레이어"
                    aria-label="레이어"
                    aria-describedby="active-layer-name"
                    aria-expanded={layersOpen}
                    onClick={() => {
                      setLayersOpen(!layersOpen);
                      setBoardSearchOpen(false);
                    }}
                  >
                    <Layers size={15} />
                    <span
                      id="active-layer-name"
                      className="current-layer-name"
                      title={activeLayer.name}
                    >
                      {activeLayer.name}
                    </span>
                  </button>
                  <button
                    title={fullscreen ? "전체 화면 나가기" : "전체 화면 보기"}
                    aria-label={
                      fullscreen ? "전체 화면 나가기" : "전체 화면 보기"
                    }
                    aria-pressed={fullscreen}
                    onClick={toggleFullscreen}
                  >
                    {fullscreen ? <Minimize size={15} /> : <Expand size={15} />}
                  </button>
                </div>
                <div
                  className="floating-toolbar canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {toolItems.map((t, i) => (
                    <React.Fragment key={t.id}>
                      {i === 2 && <span className="toolbar-divider" />}
                      <button
                        className={
                          "tool-button " +
                          ((
                            t.id === "shape"
                              ? panel === "shapes"
                              : tool === t.id && panel !== "shapes"
                          )
                            ? "selected"
                            : "")
                        }
                        title={`${t.label} (${t.key})`}
                        aria-label={t.label}
                        data-panel-trigger={t.id === "shape" ? true : undefined}
                        onClick={() => {
                          setConnectFrom(null);
                          if (t.id === "shape") {
                            setTool("select");
                            setPanel(panel === "shapes" ? null : "shapes");
                          } else {
                            setTool(t.id);
                            setPanel(null);
                          }
                        }}
                      >
                        <t.icon size={20} strokeWidth={1.7} />
                        <span className="tooltip">
                          {t.label}
                          <kbd>{t.key}</kbd>
                        </span>
                        {(t.id === "shape"
                          ? panel === "shapes"
                          : tool === t.id && panel !== "shapes") && (
                          <span className="tool-active-dot" />
                        )}
                      </button>
                    </React.Fragment>
                  ))}
                  <span className="toolbar-divider" />
                  <button
                    className={
                      "tool-button " + (panel === "icons" ? "selected" : "")
                    }
                    title="벡터 에셋"
                    data-panel-trigger
                    onClick={() => openPanel("icons")}
                  >
                    <Sticker size={19} strokeWidth={1.7} />
                    <span className="tooltip">벡터·이모지 에셋</span>
                  </button>
                  <button
                    className="tool-button"
                    title="데이터 시트 추가"
                    aria-label="데이터 시트 추가"
                    onClick={() => {
                      setPanel(null);
                      setEditing(null);
                      setNewChart(true);
                    }}
                  >
                    <Table2 size={20} strokeWidth={1.7} />
                    <span className="tooltip">데이터 시트</span>
                  </button>
                  <button
                    className={
                      "tool-button " + (panel === "math" ? "selected" : "")
                    }
                    title="수식과 그래프"
                    data-panel-trigger
                    onClick={() => openPanel("math")}
                  >
                    <Sigma size={21} strokeWidth={1.7} />
                    <span className="tooltip">수식 & 그래프</span>
                  </button>
                  <button
                    className={
                      "tool-button " + (panel === "mermaid" ? "selected" : "")
                    }
                    title="Mermaid 다이어그램"
                    data-panel-trigger
                    onClick={() => openPanel("mermaid")}
                  >
                    <GitBranch size={20} strokeWidth={1.7} />
                    <span className="tooltip">Mermaid</span>
                  </button>
                  <button
                    className="tool-button"
                    title="JavaScript Canvas 추가"
                    aria-label="JavaScript Canvas 추가"
                    onClick={() =>
                      addNode("canvas", {
                        w: 440,
                        h: 300,
                        text: CANVAS_EXAMPLE,
                        color: "#ffffff",
                      })
                    }
                  >
                    <Code2 size={18} />
                    <span className="tooltip">JS Canvas</span>
                  </button>
                  <button
                    className="tool-button"
                    title="외부 콘텐츠 추가"
                    aria-label="외부 콘텐츠 추가"
                    onClick={() =>
                      addNode("embed", { text: "", color: "#ffffff" })
                    }
                  >
                    <PanelsTopLeft size={18} />
                    <span className="tooltip">유튜브·웹페이지</span>
                  </button>
                  <button
                    className="tool-button"
                    title="마인드맵 추가"
                    aria-label="마인드맵 추가"
                    onClick={() => {
                      const node = addNode("mindmap", {
                        color: "#e1ebdd",
                      });
                      requestAnimationFrame(() => fit([node]));
                    }}
                  >
                    <Network size={19} />
                    <span className="tooltip">트리 메모 → 마인드맵</span>
                  </button>
                </div>
                {["pen", "path"].includes(tool) && (
                  <DrawingPresets
                    style={drawingStyle}
                    custom={drawingSettings.custom}
                    onChange={(style) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        style: drawingStyleOnly(style),
                      }))
                    }
                    onSave={(name) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        custom: [
                          ...s.custom,
                          { ...s.style, id: uid(), name },
                        ].slice(0, 16),
                      }))
                    }
                    onDelete={(id) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        custom: s.custom.filter((p) => p.id !== id),
                      }))
                    }
                  />
                )}
              </>
            )}
            <div
              className={"world" + (sceneTransition ? " scene-transition" : "")}
              style={{
                transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
              }}
            >
              <svg
                className="edges"
                width="1"
                height="1"
                style={{ zIndex: 500 }}
              >
                <defs>
                  <marker
                    id="arrowhead"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="5"
                    orient="auto"
                  >
                    <path
                      d="M2 2L8 5L2 8"
                      fill="none"
                      stroke="#8a9787"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </marker>
                </defs>
                <defs>
                  <ArrowMarker
                    id="preview-arrow-start"
                    type={edgeStyle.startArrow ?? "none"}
                    color={edgeStyle.color}
                    width={edgeStyle.strokeWidth ?? 1.5}
                  />
                  <ArrowMarker
                    id="preview-arrow-end"
                    type={edgeStyle.endArrow ?? "open"}
                    color={edgeStyle.color}
                    width={edgeStyle.strokeWidth ?? 1.5}
                  />
                </defs>
                {tool === "connect" &&
                  connectFrom &&
                  connectionPreview &&
                  (() => {
                    const n = doc.nodes.find((n) => n.id === connectFrom);
                    if (!n) return null;
                    const targetNode = doc.nodes.find(
                        (node) => node.id === connectionTarget?.id,
                      ),
                      p = connectionPoint(
                        n,
                        connectFromPort ??
                          (targetNode
                            ? targetNode.x + targetNode.w / 2
                            : connectionPreview.x) >=
                            n.x + n.w / 2,
                      ),
                      q =
                        targetNode && connectionTarget
                          ? connectionPoint(targetNode, connectionTarget.port)
                          : { ...connectionPreview, dx: 0, dy: 0 },
                      length = Math.max(
                        45,
                        Math.hypot(q.x - p.x, q.y - p.y) / 2,
                      );
                    return (
                      <EdgePath
                        preview
                        edge={{ id: "preview", from: "", to: "", ...edgeStyle }}
                        markerId="preview-arrow"
                        d={`M${p.x} ${p.y} C${p.x + p.dx * length} ${p.y + p.dy * length},${q.x + q.dx * length} ${q.y + q.dy * length},${q.x} ${q.y}`}
                      />
                    );
                  })()}
              </svg>
              {doc.edges.map((e) => {
                const a = doc.nodes.find((n) => n.id === e.from),
                  b = doc.nodes.find((n) => n.id === e.to);
                if (
                  !a ||
                  !b ||
                  !isItemVisible(doc, a) ||
                  !isItemVisible(doc, b)
                )
                  return null;
                const editable =
                  isItemEditable(doc, a) && isItemEditable(doc, b);
                const right = b.x + b.w / 2 >= a.x + a.w / 2;
                const start = connectionPoint(a, e.fromPort ?? right),
                  end = connectionPoint(b, e.toPort ?? !right);
                const length = Math.max(
                  45,
                  Math.hypot(end.x - start.x, end.y - start.y) / 2,
                );
                return (
                  <svg
                    className="edges"
                    width="1"
                    height="1"
                    key={e.id}
                    style={{ zIndex: edgeZIndex(doc, a, b) }}
                  >
                    <EdgePath
                      edge={e}
                      markerId={`edge-arrow-${e.id}`}
                      opacity={Math.min(
                        layerOpacity(doc, a),
                        layerOpacity(doc, b),
                      )}
                      selected={activeEdge?.id === e.id}
                      d={`M${start.x} ${start.y} C${start.x + start.dx * length} ${start.y + start.dy * length},${end.x + end.dx * length} ${end.y + end.dy * length},${end.x} ${end.y}`}
                      onPointerDown={
                        presentation
                          ? undefined
                          : (ev) => {
                              ev.stopPropagation();
                              if (presentation || !editable || ev.button !== 0)
                                return;
                              const box =
                                canvasRef.current!.getBoundingClientRect();
                              setEdgeSelection({
                                id: e.id,
                                x: Math.max(
                                  8,
                                  Math.min(
                                    box.width - 276,
                                    ev.clientX - box.left + 12,
                                  ),
                                ),
                                y: Math.max(
                                  8,
                                  Math.min(
                                    box.height - 150,
                                    ev.clientY - box.top + 12,
                                  ),
                                ),
                              });
                              setSelected([]);
                              setEditing(null);
                              setTool("select");
                            }
                      }
                    />
                  </svg>
                );
              })}
              {orderedLayerItems(doc)
                .filter((n) => isItemVisible(doc, n))
                .map((n) => (
                  <div
                    id={"node-" + n.id}
                    data-auto-fit={n.autoFit}
                    data-layer-id={itemLayer(doc, n).id}
                    inert={
                      !linkModifier &&
                      (presentation
                        ? !["canvas", "embed"].includes(n.type)
                        : !isItemEditable(doc, n))
                    }
                    key={n.id}
                    className={`board-node node-${n.type} ${selected.includes(n.id) && !presentation ? "node-selected" : ""} ${connectFrom === n.id ? "connect-source" : ""}`}
                    style={
                      {
                        left: n.x,
                        top: n.y,
                        width: n.w / (n.scale ?? 1),
                        height: n.h / (n.scale ?? 1),
                        transform: `translate(${n.w / 2}px, ${n.h / 2}px) rotate(${itemRotation(n)}deg) translate(${-n.w / 2}px, ${-n.h / 2}px) scale(${n.scale ?? 1})`,
                        transformOrigin: "0 0",
                        background:
                          n.type === "text"
                            ? textBackgroundColor(n)
                            : n.type === "mindmap"
                              ? "transparent"
                              : n.type === "pen" ||
                                  n.type === "path" ||
                                  n.type === "diamond"
                                ? "transparent"
                                : paintColor(n.color, n.opacity),
                        "--node-color": paintColor(n.color, n.opacity),
                        "--item-font": fontFamily(n.font || doc.font),
                        "--item-font-size": `${n.fontSize ?? doc.fontSize ?? 16}px`,
                        "--item-line-height": itemLineHeight(n, doc),
                        "--item-text-align": n.textAlign,
                        "--item-vertical-align":
                          n.verticalAlign === "top"
                            ? "flex-start"
                            : n.verticalAlign === "bottom"
                              ? "flex-end"
                              : n.verticalAlign === "middle"
                                ? "center"
                                : undefined,
                        textAlign: n.textAlign,
                        fontFamily: fontFamily(n.font || doc.font),
                        color:
                          n.type === "text"
                            ? textBackgroundInk(n, doc.background?.color)
                            : n.color === "#243e35" && (n.opacity ?? 1) > 0.6
                              ? "#fff"
                              : undefined,
                        zIndex: itemZIndex(doc, n),
                        opacity: layerOpacity(doc, n),
                        pointerEvents: linkModifier
                          ? "auto"
                          : presentation
                            ? ["canvas", "embed"].includes(n.type)
                              ? "auto"
                              : "none"
                            : isItemEditable(doc, n)
                              ? undefined
                              : "none",
                      } as React.CSSProperties
                    }
                    onPointerDown={(e) => pointerDown(e, n.id)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (
                        presentation ||
                        !isItemEditable(doc, n) ||
                        suppressDoubleClick.current ||
                        spaceRef.current ||
                        ["hand", "connect", "pen", "path"].includes(tool) ||
                        (e.target as Element).closest(
                          "textarea,button,.resize-handle",
                        )
                      )
                        return;
                      if (
                        !["icon", "pen", "path", "image", "embed"].includes(
                          n.type,
                        )
                      ) {
                        setTool("select");
                        setEditing(n.id);
                        setSelected(
                          expandEditableSelection(docRef.current.nodes, [n.id]),
                        );
                      }
                    }}
                  >
                    <NodeContent
                      node={n}
                      onSheetChange={
                        !presentation && isItemEditable(doc, n)
                          ? (id, text) => updateNode(id, { text })
                          : undefined
                      }
                      defaultFont={doc.font}
                      defaultFontSize={doc.fontSize}
                      boardColor={doc.background?.color}
                      onTreeEditStart={() => {
                        record();
                        setTool("select");
                      }}
                      onTreeChange={(id, text) =>
                        updateNode(id, { text }, false)
                      }
                      onTaskToggle={(id, offset, checked) => {
                        const original = docRef.current.nodes.find(
                          (item) => item.id === id,
                        );
                        if (!original) return;
                        const text = toggleMarkdownTask(
                          original.text,
                          offset,
                          checked,
                        );
                        if (text !== original.text) updateNode(id, { text });
                      }}
                    />
                    {selected.includes(n.id) &&
                      selected.length === 1 &&
                      !presentation &&
                      resizeCorners.map((corner) => {
                        const unit = 1 / (view.zoom * (n.scale ?? 1));
                        return (
                          <button
                            key={corner.id}
                            className={`selection-corner corner-resize-handle ${corner.id}${corner.id === "br" ? " resize-handle" : ""}`}
                            data-resize-corner={corner.id}
                            aria-label={
                              corner.id === "br"
                                ? "크기 조절"
                                : `${corner.label} 크기 조절`
                            }
                            title={`${corner.label} 크기 조절 · Shift: 비율 고정 · Cmd/Ctrl: 한 축 조절 · Alt/Option: 중심 기준`}
                            style={{
                              width: 10 * unit,
                              height: 10 * unit,
                              borderWidth: unit,
                              [corner.sx < 0 ? "left" : "right"]:
                                (n.type === "path" ? -11 : -5) * unit,
                              [corner.sy < 0 ? "top" : "bottom"]:
                                (n.type === "path" ? -11 : -5) * unit,
                              cursor: resizeCornerCursor(
                                corner,
                                itemRotation(n),
                              ),
                            }}
                            onContextMenu={(e) => e.preventDefault()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => {
                              if (e.button !== 0) return;
                              e.preventDefault();
                              e.stopPropagation();
                              drag.current = {
                                type: "resize",
                                corner: corner.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                view: { ...view },
                                nodes: structuredClone(docRef.current.nodes),
                                id: n.id,
                              };
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                          />
                        );
                      })}
                    {editing === n.id &&
                      n.variant !== "tree" &&
                      [
                        "text",
                        "sticky",
                        "rect",
                        "ellipse",
                        "diamond",
                        "frame",
                      ].includes(n.type) &&
                      (n.richText !== undefined ? (
                        <RichTextEditor
                          html={n.richText}
                          onStart={record}
                          onCommit={(richText, text) => {
                            updateNode(n.id, { richText, text }, false);
                            setEditing(null);
                          }}
                        />
                      ) : (
                        <textarea
                          className="inline-editor"
                          aria-label="Markdown 텍스트 편집"
                          title="Markdown 원문 편집 · ⌘/Ctrl + Enter로 완료"
                          spellCheck={false}
                          autoFocus
                          value={n.text}
                          style={{
                            fontSize: n.fontSize ?? doc.fontSize ?? 16,
                            lineHeight: itemLineHeight(n, doc),
                          }}
                          onFocus={(e) => {
                            record();
                            e.target.select();
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            updateNode(n.id, { text: e.target.value }, false)
                          }
                          onBlur={() => setEditing(null)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (
                              e.key === "Escape" ||
                              (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                            )
                              setEditing(null);
                          }}
                        />
                      ))}
                  </div>
                ))}
              {!presentation &&
                !editing &&
                doc.nodes
                  .filter(
                    (n) =>
                      tool === "connect" ||
                      (selected.length === 1 &&
                        selected[0] === n.id &&
                        n.type !== "path"),
                  )
                  .map((n) => (
                    <div
                      key={"ports-" + n.id}
                      className={
                        "connection-ports" +
                        (connectionTarget?.id === n.id ? " target-ports" : "")
                      }
                      style={{
                        left: n.x,
                        top: n.y,
                        width: n.w,
                        height: n.h,
                        transform: `rotate(${itemRotation(n)}deg)`,
                      }}
                    >
                      {(["top", "right", "bottom", "left"] as Port[]).map(
                        (port, index) => (
                          <button
                            key={port}
                            className={
                              "connection-port port-" +
                              port +
                              (connectFrom === n.id && connectFromPort === port
                                ? " active"
                                : "") +
                              (connectionTarget?.id === n.id &&
                              connectionTarget.port === port
                                ? " connection-target"
                                : "")
                            }
                            aria-label={
                              ["위쪽", "오른쪽", "아래쪽", "왼쪽"][index] +
                              " 연결점"
                            }
                            title={
                              ["위쪽", "오른쪽", "아래쪽", "왼쪽"][index] +
                              " 연결점"
                            }
                            data-node-id={n.id}
                            data-connection-port={port}
                            style={{
                              width: 16 / view.zoom,
                              height: 16 / view.zoom,
                            }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              if (connectFrom && connectFrom !== n.id) {
                                chooseConnectionPoint(n.id, port);
                                return;
                              }
                              setEdgeSelection(null);
                              chooseConnectionPoint(n.id, port);
                              setConnectionPreview(null);
                              setConnectionTarget(null);
                              drag.current = {
                                type: "connect",
                                startX: e.clientX,
                                startY: e.clientY,
                                view: { ...view },
                                nodes: [],
                                id: n.id,
                                port,
                              };
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onClick={(e) => {
                              if (e.detail === 0)
                                chooseConnectionPoint(n.id, port);
                            }}
                          />
                        ),
                      )}
                    </div>
                  ))}
              {pathDraft.length > 0 && (
                <>
                  <svg className="path-draft-svg" width="1" height="1">
                    <path
                      d={pathData(pathDraft)}
                      fill="none"
                      stroke={paintColor(
                        drawingStyle.color,
                        drawingStyle.opacity,
                      )}
                      strokeWidth={drawingStyle.strokeWidth}
                      strokeLinecap="round"
                    />
                  </svg>
                  <PathHandles
                    draft
                    points={pathDraft}
                    zoom={view.zoom}
                    toWorld={(p) => p}
                    onClose={() => {
                      completePath(true);
                      setTool("select");
                    }}
                  />
                </>
              )}
              {activeNode?.type === "path" && !presentation && (
                <PathHandles
                  points={activeNode.path || []}
                  zoom={view.zoom}
                  toWorld={(p) => pathPointToWorld(activeNode, p)}
                  onDown={(e, index, part) => {
                    e.stopPropagation();
                    drag.current = {
                      type: "path-edit",
                      startX: e.clientX,
                      startY: e.clientY,
                      view: { ...view },
                      nodes: structuredClone(docRef.current.nodes),
                      id: activeNode.id,
                      pointIndex: index,
                      pathPart: part,
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onSmooth={(index) => {
                    const path = activeNode.path?.map((p, i) =>
                      i === index
                        ? {
                            ...p,
                            in: { x: p.x - 30, y: p.y },
                            out: { x: p.x + 30, y: p.y },
                          }
                        : p,
                    );
                    updateNode(activeNode.id, { path });
                  }}
                />
              )}
              {groupBounds && !presentation && !editing && (
                <div
                  className={
                    "group-selection " + (isSingleGroup ? "is-group" : "")
                  }
                  style={{
                    left: groupBounds.x,
                    top: groupBounds.y,
                    width: groupBounds.w,
                    height: groupBounds.h,
                    borderWidth: 1 / view.zoom,
                  }}
                >
                  {isSingleGroup && (
                    <span
                      className="group-label"
                      style={{
                        top: -23 / view.zoom,
                        fontSize: 9 / view.zoom,
                        padding: `${3 / view.zoom}px ${6 / view.zoom}px`,
                      }}
                    >
                      <Group
                        style={{
                          width: 10 / view.zoom,
                          height: 10 / view.zoom,
                        }}
                      />
                      그룹
                    </span>
                  )}
                  {resizeCorners.map((corner) => (
                    <button
                      key={corner.id}
                      className={`selection-corner group-corner-resize-handle ${corner.id}${corner.id === "br" ? " group-resize-handle" : ""}`}
                      data-resize-corner={corner.id}
                      aria-label={
                        corner.id === "br"
                          ? "선택 전체 크기 조절"
                          : `선택 전체 ${corner.label} 크기 조절`
                      }
                      title={`${corner.label}에서 비율을 유지하며 전체 크기 조절 · Alt/Option: 중심 기준`}
                      style={{
                        width: 12 / view.zoom,
                        height: 12 / view.zoom,
                        [corner.sx < 0 ? "left" : "right"]: -6 / view.zoom,
                        [corner.sy < 0 ? "top" : "bottom"]: -6 / view.zoom,
                        cursor: resizeCornerCursor(corner),
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        drag.current = {
                          type: "group-resize",
                          corner: corner.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          view: { ...view },
                          nodes: structuredClone(docRef.current.nodes),
                          ids: [...selected],
                          bounds: { ...groupBounds },
                        };
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                    />
                  ))}
                </div>
              )}
              {selectedItems.length > 0 &&
                !presentation &&
                !editing &&
                (() => {
                  const single =
                    selectedItems.length === 1 ? selectedItems[0] : null;
                  const box = single
                    ? { x: single.x, y: single.y, w: single.w, h: single.h }
                    : groupBounds!;
                  return (
                    <div
                      className="rotation-overlay"
                      style={{
                        left: box.x,
                        top: box.y,
                        width: box.w,
                        height: box.h,
                        transform: `rotate(${single ? itemRotation(single) : 0}deg)`,
                      }}
                    >
                      <span
                        className="rotation-stem"
                        style={{ height: 24 / view.zoom, top: -24 / view.zoom }}
                      />
                      <button
                        aria-label="선택 항목 회전"
                        title="드래그하여 회전 · Shift로 15° 간격"
                        className="rotation-handle"
                        style={{
                          width: 20 / view.zoom,
                          height: 20 / view.zoom,
                          top: -40 / view.zoom,
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const pivot = {
                              x: box.x + box.w / 2,
                              y: box.y + box.h / 2,
                            },
                            point = toWorld(e);
                          drag.current = {
                            type: "rotate",
                            startX: e.clientX,
                            startY: e.clientY,
                            view: { ...view },
                            nodes: structuredClone(docRef.current.nodes),
                            ids: [...selected],
                            pivot,
                            startAngle: Math.atan2(
                              point.y - pivot.y,
                              point.x - pivot.x,
                            ),
                          };
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                      >
                        <RotateCw
                          style={{
                            width: 12 / view.zoom,
                            height: 12 / view.zoom,
                          }}
                        />
                      </button>
                    </div>
                  );
                })()}
              {sceneRegion && (
                <div
                  className="scene-region-selection"
                  style={{
                    left: sceneRegion.x,
                    top: sceneRegion.y,
                    width: sceneRegion.w,
                    height: sceneRegion.h,
                    borderWidth: 2 / view.zoom,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11 / view.zoom,
                      top: -26 / view.zoom,
                      padding: `${3 / view.zoom}px ${6 / view.zoom}px`,
                    }}
                  >
                    새 발표 장면
                  </span>
                </div>
              )}
              {marquee && (
                <div
                  className="selection-marquee"
                  style={{
                    left: marquee.x,
                    top: marquee.y,
                    width: marquee.w,
                    height: marquee.h,
                    borderWidth: 1 / view.zoom,
                  }}
                />
              )}
              {doc.nodes.length === 0 && (
                <div
                  className="empty-board"
                  style={{ left: center().x - 180, top: center().y - 80 }}
                >
                  <Sparkles size={32} />
                  <h2>모든 생각의 시작은, 빈 공간.</h2>
                  <p>더블클릭하거나 도구를 골라 시작하세요.</p>
                </div>
              )}
            </div>
            {panel && !presentation && (
              <section
                ref={journeyPanelRef}
                style={
                  panel === "journey"
                    ? {
                        left: journeyPosition.x,
                        top: journeyPosition.y,
                        bottom: "auto",
                        maxHeight: Math.min(
                          720,
                          Math.max(
                            180,
                            (canvasRef.current?.clientHeight || 800) -
                              journeyPosition.y -
                              12,
                          ),
                        ),
                      }
                    : undefined
                }
                className={"library-panel canvas-overlay panel-" + panel}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div
                  className={
                    "panel-header" +
                    (panel === "journey" ? " journey-move-handle" : "")
                  }
                  onPointerDown={(e) => {
                    if (
                      panel !== "journey" ||
                      e.button !== 0 ||
                      (e.target as Element).closest("button")
                    )
                      return;
                    e.preventDefault();
                    e.stopPropagation();
                    journeyMove.current = {
                      x: e.clientX,
                      y: e.clientY,
                      left: journeyPosition.x,
                      top: journeyPosition.y,
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const m = journeyMove.current,
                      canvas = canvasRef.current,
                      el = journeyPanelRef.current;
                    if (!m || !canvas || !el) return;
                    e.stopPropagation();
                    setJourneyPosition({
                      x: Math.max(
                        12,
                        Math.min(
                          canvas.clientWidth - el.offsetWidth - 12,
                          m.left + e.clientX - m.x,
                        ),
                      ),
                      y: Math.max(
                        12,
                        Math.min(
                          canvas.clientHeight - 192,
                          m.top + e.clientY - m.y,
                        ),
                      ),
                    });
                  }}
                  onPointerUp={(e) => {
                    if (journeyMove.current) {
                      e.stopPropagation();
                      journeyMove.current = null;
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    journeyMove.current = null;
                  }}
                >
                  <div>
                    {panel !== "journey" && (
                      <span className="eyebrow">YOUR NEXT POSSIBILITY</span>
                    )}
                    <h2>
                      {panel === "templates"
                        ? "시작을 도와줄 템플릿"
                        : panel === "saved-assets"
                          ? "내 에셋"
                          : panel === "icons"
                            ? "생각을 표현하는 모양"
                            : panel === "math"
                              ? "수식과 그래프"
                              : panel === "mermaid"
                                ? "코드로 그리는 다이어그램"
                                : panel === "journey"
                                  ? "발표 여정"
                                  : panel === "boards"
                                    ? "나의 보드"
                                    : "기본 도형"}
                    </h2>
                  </div>
                  <button
                    className="icon-button"
                    title="닫기"
                    onClick={() => {
                      if (panel === "journey") setJourneyOpen(false);
                      setPanel(null);
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
                {panel === "journey" && (
                  <PresentationJourney
                    scenes={doc.scenes || []}
                    doc={doc}
                    renderNode={(node) => (
                      <NodeContent
                        node={node}
                        defaultFont={doc.font}
                        defaultFontSize={doc.fontSize}
                        boardColor={doc.background?.color}
                        onTaskToggle={() => {}}
                      />
                    )}
                    current={sceneIndex}
                    regionMode={sceneRegionMode}
                    onRegionCapture={() => {
                      setSceneRegionMode((v) => !v);
                      setSceneRegion(null);
                      setPathDraft([]);
                      setTool("select");
                      setSelected([]);
                    }}
                    onCapture={() => {
                      const scene = {
                        id: uid(),
                        title: `장면 ${(doc.scenes?.length || 0) + 1}`,
                        ...viewportScene(),
                      };
                      commit((d) => ({
                        ...d,
                        scenes: [...(d.scenes || []), scene],
                      }));
                      setSceneIndex(doc.scenes?.length || 0);
                    }}
                    onPreview={showScene}
                    onRenameStart={record}
                    onRename={(id, title) =>
                      setDoc((d) => ({
                        ...d,
                        scenes: d.scenes?.map((s) =>
                          s.id === id ? { ...s, title } : s,
                        ),
                      }))
                    }
                    onMove={(index, delta) => {
                      const scenes = [...(doc.scenes || [])];
                      const [moved] = scenes.splice(index, 1);
                      scenes.splice(index + delta, 0, moved);
                      commit((d) => ({ ...d, scenes }));
                      setSceneIndex(index + delta);
                    }}
                    onDelete={(id) =>
                      commit((d) => ({
                        ...d,
                        scenes: d.scenes?.filter((s) => s.id !== id),
                      }))
                    }
                    onStart={() => startPresentation(true)}
                  />
                )}
                {panel === "boards" && (
                  <div className="saved-boards-panel">
                    <p className="panel-description">
                      {boards.length}개의 보드 · 이 브라우저에 저장됨
                    </p>
                    {boards.map((board) => (
                      <div className="saved-board-row" key={board.id}>
                        <button
                          className={board.id === activeBoardId ? "active" : ""}
                          onClick={() => {
                            if (board.id === activeBoardId) setPanel(null);
                            else activateBoard(board.id);
                          }}
                        >
                          <LayoutGrid size={18} />
                          <span>
                            {board.id === activeBoardId
                              ? doc.title
                              : board.doc.title}
                            <small>
                              {
                                (board.id === activeBoardId ? doc : board.doc)
                                  .nodes.length
                              }
                              개의 요소
                            </small>
                          </span>
                          {board.id === activeBoardId && <Check size={14} />}
                        </button>
                        <button
                          className="delete-board-button"
                          title="보드 삭제"
                          aria-label={`${board.id === activeBoardId ? doc.title : board.doc.title} 보드 삭제`}
                          onClick={() => setDeleteBoardId(board.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    <button
                      className="create-board-action"
                      onClick={() => {
                        setPanel(null);
                        setDraftTitle("새로운 생각");
                        setBoardModal(true);
                      }}
                    >
                      <Plus size={16} />새 보드 만들기
                    </button>
                  </div>
                )}
                {panel === "saved-assets" && (
                  <SavedAssetLibrary
                    editingId={renameAssetId}
                    assets={savedAssets}
                    selectedCount={selected.length}
                    onSave={saveSelectionAsset}
                    onInsert={addSavedAsset}
                    onRename={(id, name) =>
                      storeAssets(
                        readSavedAssets().map((a) =>
                          a.id === id ? { ...a, name } : a,
                        ),
                      )
                    }
                    onDelete={(id) =>
                      storeAssets(readSavedAssets().filter((a) => a.id !== id))
                    }
                    renderNode={(node) => (
                      <NodeContent
                        node={node}
                        defaultFont={doc.font}
                        defaultFontSize={doc.fontSize}
                        boardColor={doc.background?.color}
                        onTaskToggle={() => {}}
                      />
                    )}
                  />
                )}
                {panel === "templates" && (
                  <>
                    <p className="panel-description">
                      빈 캔버스가 막막할 때, 좋은 출발점이 되어 줄게요.
                    </p>
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        placeholder="템플릿 검색"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      <kbd>⌕</kbd>
                    </div>
                    <div className="filter-tabs">
                      {["전체", "아이디어", "계획", "분석"].map((f) => (
                        <button
                          className={templateFilter === f ? "active" : ""}
                          key={f}
                          onClick={() => setTemplateFilter(f)}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <div className="template-grid">
                      {templates
                        .filter(
                          (t) =>
                            (templateFilter === "전체" ||
                              t.category === templateFilter) &&
                            (t.name + t.desc).includes(search),
                        )
                        .map((t) => (
                          <button
                            className="template-card"
                            key={t.id}
                            onClick={() => addTemplate(t.id)}
                          >
                            <div
                              className={"template-preview preview-" + t.id}
                              style={{ background: t.color }}
                            >
                              <TemplatePreview id={t.id} />
                              <span className="template-add">
                                <Plus size={17} />
                              </span>
                            </div>
                            <strong>{t.name}</strong>
                            <span>{t.desc}</span>
                          </button>
                        ))}
                    </div>
                    <p className="panel-hint">
                      <Plus size={13} />
                      템플릿을 선택하면 현재 보드에 추가됩니다.
                    </p>
                  </>
                )}
                {panel === "icons" && (
                  <AssetLibrary
                    onOpenSaved={() => setPanel("saved-assets")}
                    colors={palette.slice(1, 7)}
                    color={color}
                    onColor={setColor}
                    onAdd={(asset, label) => {
                      addNode("icon", {
                        ...asset,
                        text: "",
                        color: asset.emoji ? "#ffffff" : (asset.color ?? color),
                      });
                      notify(label + " 에셋을 추가했어요.");
                    }}
                  />
                )}
                {panel === "shapes" && (
                  <>
                    <p className="panel-description">
                      모양을 한 번 선택하면 보드 중앙에 추가됩니다.
                    </p>
                    <div className="shape-grid">
                      {(
                        [
                          { id: "rect", icon: Square, label: "사각형" },
                          { id: "ellipse", icon: Circle, label: "원" },
                          { id: "diamond", icon: Diamond, label: "마름모" },
                        ] as { id: Kind; icon: LucideIcon; label: string }[]
                      ).map((s) => (
                        <button
                          key={s.id}
                          aria-label={s.label + " 추가"}
                          title={s.label + " 추가"}
                          onClick={() => {
                            addNode(s.id);
                            setPanel(null);
                          }}
                        >
                          <s.icon size={30} strokeWidth={1.3} />
                          <span>{s.label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="field-label">채우기 색상</p>
                    <div className="color-palette">
                      {palette.map((c) => (
                        <button
                          key={c}
                          style={{ background: c }}
                          title={c}
                          className={color === c ? "chosen" : ""}
                          onClick={() => setColor(c)}
                        >
                          {color === c && <Check size={14} />}
                        </button>
                      ))}
                    </div>
                    <p className="panel-hint">
                      <MoveUpRight size={13} />C 키로 요소 사이를 연결할 수
                      있어요.
                    </p>
                  </>
                )}
                {panel === "math" && (
                  <>
                    <p className="panel-description">
                      복잡한 생각도, 간단한 수식 한 줄에서.
                    </p>
                    <label className="field-label" htmlFor="math-input">
                      수식 또는 함수
                    </label>
                    <FormulaInput
                      id="math-input"
                      value={mathInput}
                      onChange={setMathInput}
                    />
                    <div className="formula-input-help">
                      <span className="formula-typing-hint">
                        함수·단위 자동완성 · ↑↓ · Tab
                      </span>
                      <button
                        onClick={(e) =>
                          e.currentTarget
                            .closest(".library-panel")
                            ?.querySelector(".math-reference")
                            ?.scrollIntoView({
                              block: "nearest",
                              behavior: "smooth",
                            })
                        }
                      >
                        <BookOpen size={11} />
                        함수·단위 찾아보기
                      </button>
                    </div>
                    <div className="example-chips">
                      {[
                        "sin(x)",
                        "x^2 / 5",
                        "cos(x) * x",
                        "sqrt(144)",
                        "2 inch to cm",
                      ].map((s) => (
                        <button key={s} onClick={() => setMathInput(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                    <div className="math-preview">
                      {isGraphExpression(mathInput) ? (
                        <>
                          <div className="mini-label">LIVE PREVIEW</div>
                          <Graph expression={mathInput} />
                        </>
                      ) : (
                        <>
                          <span className="mini-label">CALCULATED RESULT</span>
                          <div className="live-result">
                            <MathResult value={mathInput} />
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      className="primary-button full-width"
                      onClick={() => {
                        addNode(
                          isGraphExpression(mathInput) ? "graph" : "math",
                          {
                            text: mathInput,
                          },
                        );
                        setPanel(null);
                      }}
                    >
                      <Plus size={15} />
                      {isGraphExpression(mathInput) ? "그래프" : "계산 결과"}를
                      보드에 추가
                    </button>
                    <p className="panel-hint">
                      <Sigma size={13} />
                      삼각함수, 단위 변환, 행렬 계산을 지원해요.
                    </p>
                    <MathReference
                      onUse={(value) => {
                        setMathInput(value);
                        requestAnimationFrame(() => {
                          const input = document.getElementById("math-input");
                          input?.scrollIntoView({
                            block: "nearest",
                            behavior: "smooth",
                          });
                          input?.focus({ preventScroll: true });
                        });
                      }}
                    />
                    <div className="info-callout">
                      함수에는 <code>x</code>를 사용하세요. 그래프 범위는 x:
                      −6~6입니다. 곱셈은 <code>*</code>, 거듭제곱은{" "}
                      <code>^</code>로 표현해요.
                    </div>
                  </>
                )}
                {panel === "mermaid" && (
                  <>
                    <p className="panel-description">
                      구조는 코드로, 아이디어는 한눈에.
                    </p>
                    <div className="example-chips">
                      {["플로차트", "시퀀스", "마인드맵"].map((s, i) => (
                        <button
                          key={s}
                          onClick={() =>
                            setMermaidInput(
                              [
                                mermaidDefault,
                                "sequenceDiagram\n  사용자->>앱: 아이디어 기록\n  앱->>브라우저: 자동 저장\n  브라우저-->>사용자: 저장 완료",
                                "mindmap\n  root((새로운 생각))\n    발견\n      관찰\n      질문\n    연결\n    실행",
                              ][i],
                            )
                          }
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="code-editor"
                      aria-label="Mermaid 코드"
                      value={mermaidInput}
                      onChange={(e) => setMermaidInput(e.target.value)}
                      spellCheck={false}
                    />
                    <div className="mermaid-preview">
                      <MermaidView
                        source={mermaidInput}
                        font={doc.font}
                        fontSize={doc.fontSize}
                      />
                    </div>
                    <button
                      className="primary-button full-width"
                      onClick={() => {
                        addNode("mermaid", { text: mermaidInput });
                        setPanel(null);
                      }}
                    >
                      <Plus size={15} />
                      다이어그램 추가
                    </button>
                    <p className="panel-hint">
                      <Code2 size={13} />
                      Mermaid 문법으로 자유롭게 표현하세요.
                    </p>
                  </>
                )}
              </section>
            )}
            {!presentation && !panel && (activeEdge || tool === "connect") && (
              <div
                className="edge-inspector canvas-overlay"
                role="group"
                aria-label="연결선 속성"
                style={
                  activeEdge && edgeSelection
                    ? { left: edgeSelection.x, top: edgeSelection.y }
                    : { left: 12, top: 76 }
                }
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="edge-inspector-heading">
                  <strong>{activeEdge ? "연결선" : "새 연결선"}</strong>
                  {activeEdge && (
                    <button aria-label="연결선 삭제" onClick={removeSelected}>
                      <Trash2 size={13} />
                    </button>
                  )}
                  {activeEdge && (
                    <button
                      aria-label="연결선 속성 닫기"
                      onClick={() => setEdgeSelection(null)}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <div className="edge-style-controls">
                  <label>
                    색상
                    <input
                      type="color"
                      aria-label="연결선 색상"
                      value={(activeEdge || edgeStyle).color}
                      onChange={(ev) =>
                        updateEdgeStyle({ color: ev.target.value })
                      }
                    />
                  </label>
                  <label>
                    스타일
                    <select
                      aria-label="연결선 스타일"
                      value={(activeEdge || edgeStyle).strokeStyle ?? "solid"}
                      onChange={(ev) =>
                        updateEdgeStyle({
                          strokeStyle: ev.target.value as Edge["strokeStyle"],
                        })
                      }
                    >
                      <option value="solid">실선</option>
                      <option value="dashed">파선</option>
                      <option value="dotted">점선</option>
                    </select>
                  </label>
                  <label>
                    두께
                    <NumberInput
                      type="number"
                      min="0.5"
                      max="32"
                      step="0.5"
                      aria-label="연결선 두께"
                      value={(activeEdge || edgeStyle).strokeWidth ?? 1.5}
                      onChange={(ev) => {
                        const width = Number(ev.target.value);
                        if (
                          Number.isFinite(width) &&
                          width >= 0.5 &&
                          width <= 32
                        )
                          updateEdgeStyle({ strokeWidth: width });
                      }}
                    />
                  </label>
                </div>
                <div className="edge-arrow-controls">
                  {(
                    [
                      ["startArrow", "시작 화살촉", "none"],
                      ["endArrow", "끝 화살촉", "open"],
                    ] as const
                  ).map(([field, label, fallback]) => (
                    <label key={field}>
                      {label}
                      <select
                        aria-label={label}
                        value={(activeEdge || edgeStyle)[field] ?? fallback}
                        onChange={(ev) =>
                          updateEdgeStyle({
                            [field]: ev.target.value as ArrowHead,
                          })
                        }
                      >
                        {arrowHeads.map(([value, name]) => (
                          <option key={value} value={value}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}
            {activeNode &&
              inspectorVisible &&
              !marquee &&
              tool !== "connect" &&
              tool !== "path" &&
              !panel &&
              !editing &&
              !contentEditorId &&
              !presentation && (
                <div
                  className="inspector canvas-overlay"
                  ref={inspectorRef}
                  style={
                    inspectorPosition
                      ? {
                          left: inspectorPosition.x,
                          top: inspectorPosition.y,
                          right: "auto",
                          maxHeight: inspectorPosition.h,
                          overflowY: "auto",
                        }
                      : undefined
                  }
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div className="inspector-header">
                    {["text", "sticky", "rect", "ellipse", "diamond"].includes(
                      activeNode.type,
                    ) &&
                      !activeTreeMemo && (
                        <label className="element-type-select">
                          유형
                          <select
                            aria-label="요소 종류"
                            value={activeNode.type}
                            onChange={(e) =>
                              changeNodeType(
                                activeNode.id,
                                e.target.value as Kind,
                              )
                            }
                          >
                            <option value="text">텍스트</option>
                            <option value="sticky">스티키 노트</option>
                            <option value="rect">사각형</option>
                            <option value="ellipse">원·타원</option>
                            <option value="diamond">마름모</option>
                          </select>
                        </label>
                      )}
                    {(![
                      "text",
                      "sticky",
                      "rect",
                      "ellipse",
                      "diamond",
                    ].includes(activeNode.type) ||
                      activeTreeMemo) && (
                      <strong>
                        {
                          (
                            {
                              text: activeTreeMemo ? "트리 메모" : "텍스트",
                              sticky: "스티키 노트",
                              rect: "사각형",
                              ellipse: "원",
                              diamond: "마름모",
                              icon: "비주얼 에셋",
                              chart: "데이터 시트",
                              mermaid: "Mermaid",
                              math: "수식",
                              graph: "함수 그래프",
                              frame: "아이디어 카드",
                              pen: "자유 곡선",
                              path: "벡터 패스",
                              image: "이미지",
                              canvas: "JavaScript Canvas",
                              embed: "외부 콘텐츠",
                              mindmap: "마인드맵",
                            } as Record<Kind, string>
                          )[activeNode.type]
                        }
                      </strong>
                    )}

                    <div>
                      <button
                        title="선택 항목을 내 에셋에 저장"
                        aria-label="선택 항목을 내 에셋에 저장"
                        draggable
                        onDragStart={assetDrag}
                        onClick={saveSelectionAsset}
                      >
                        <Box size={14} />
                      </button>
                      <button title="복제 (⌘D)" onClick={duplicate}>
                        <Copy size={14} />
                      </button>
                      <button title="삭제" onClick={removeSelected}>
                        <Trash2 size={14} />
                      </button>
                      <button title="닫기" onClick={() => setSelected([])}>
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                  {!["pen", "path", "image", "embed"].includes(
                    activeNode.type,
                  ) && (
                    <div className="inspector-content-actions">
                      <button
                        className="inspector-content-launcher"
                        aria-label={
                          activeNode.type === "mindmap" || activeTreeMemo
                            ? "트리 메모 크게 편집"
                            : activeNode.type === "canvas"
                              ? "JavaScript 코드 편집"
                              : activeNode.type === "chart"
                                ? "데이터 시트 편집"
                                : "내용 편집"
                        }
                        onClick={() => {
                          if (
                            [
                              "chart",
                              "canvas",
                              "mindmap",
                              "math",
                              "graph",
                              "mermaid",
                            ].includes(activeNode.type) ||
                            activeTreeMemo
                          )
                            setEditing(activeNode.id);
                          else setContentEditorId(activeNode.id);
                        }}
                      >
                        <Pencil size={14} />
                        편집
                      </button>
                      {activeSheet && (
                        <button
                          className="inspector-convert-button"
                          title={
                            activeSheet.type === "table"
                              ? "차트로 전환"
                              : "시트로 전환"
                          }
                          aria-label={
                            activeSheet.type === "table"
                              ? "차트로 전환"
                              : "시트로 전환"
                          }
                          onClick={() => convertSheet(activeNode)}
                        >
                          {activeSheet.type === "table" ? (
                            <ChartColumn size={16} />
                          ) : (
                            <Table2 size={16} />
                          )}
                        </button>
                      )}
                      {["text", "sticky", "mindmap"].includes(
                        activeNode.type,
                      ) && (
                        <button
                          className="inspector-convert-button"
                          title={
                            activeNode.type === "mindmap"
                              ? "트리 메모로 전환"
                              : "마인드맵으로 변환"
                          }
                          aria-label={
                            activeNode.type === "mindmap"
                              ? "트리 메모로 전환"
                              : "마인드맵으로 변환"
                          }
                          onClick={() => convertMindMap(activeNode)}
                        >
                          {activeNode.type === "mindmap" ? (
                            <ListTree size={16} />
                          ) : (
                            <Network size={16} />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                  {activeNode.type === "chart" && (
                    <SheetInspector
                      key={activeNode.id}
                      text={activeNode.text}
                      onChange={(text) => updateNode(activeNode.id, { text })}
                    />
                  )}
                  {activeNode.type === "embed" && (
                    <EmbedUrlEditor
                      key={activeNode.id + activeNode.text}
                      url={activeNode.text}
                      onApply={(text) => updateNode(activeNode.id, { text })}
                    />
                  )}
                  {!["pen", "path", "image", "canvas", "embed"].includes(
                    activeNode.type,
                  ) && (
                    <section className="inspector-section inspector-typography">
                      <div className="inspector-section-heading">
                        <span>텍스트</span>
                        <button
                          title="보드 기본 글자 설정으로 되돌리기"
                          aria-label="보드 기본값 사용"
                          onClick={() =>
                            updateNode(activeNode.id, {
                              font: undefined,
                              fontSize: undefined,
                              lineHeight: undefined,
                            })
                          }
                        >
                          기본값
                        </button>
                      </div>
                      <div className="inspector-typography-grid">
                        <label className="element-font-select">
                          글꼴
                          <select
                            aria-label="항목 글꼴"
                            value={activeNode.font || ""}
                            onChange={(e) =>
                              updateNode(activeNode.id, {
                                font: (e.target.value || undefined) as
                                  FontId | undefined,
                              })
                            }
                          >
                            <option value="">보드 기본값</option>
                            <FontOptions />
                          </select>
                        </label>
                        {[
                          "text",
                          "sticky",
                          "rect",
                          "ellipse",
                          "diamond",
                          "mindmap",
                          "mermaid",
                        ].includes(activeNode.type) && (
                          <label>
                            크기
                            <NumberInput
                              aria-label="글자"
                              type="number"
                              min="2"
                              max="300"
                              step="0.1"
                              value={Number(
                                (
                                  (activeNode.fontSize ?? doc.fontSize ?? 16) *
                                  (activeNode.scale ?? 1)
                                ).toFixed(1),
                              )}
                              onFocus={() => record()}
                              onChange={(e) =>
                                updateNode(
                                  activeNode.id,
                                  {
                                    fontSize:
                                      Math.max(
                                        2,
                                        Math.min(300, Number(e.target.value)),
                                      ) / (activeNode.scale ?? 1),
                                  },
                                  false,
                                )
                              }
                            />
                          </label>
                        )}
                        {!["mindmap", "mermaid"].includes(activeNode.type) && (
                          <label>
                            줄 간격
                            <NumberInput
                              aria-label="항목 줄 간격"
                              type="number"
                              min="1"
                              max="3"
                              step="0.1"
                              value={itemLineHeight(activeNode, doc)}
                              onFocus={record}
                              onChange={(e) =>
                                updateNode(
                                  activeNode.id,
                                  {
                                    lineHeight: Math.max(
                                      1,
                                      Math.min(3, Number(e.target.value)),
                                    ),
                                  },
                                  false,
                                )
                              }
                            />
                          </label>
                        )}
                      </div>
                      {[
                        "text",
                        "sticky",
                        "rect",
                        "ellipse",
                        "diamond",
                        "icon",
                        "frame",
                      ].includes(activeNode.type) && (
                        <div className="alignment-controls">
                          <div
                            className="text-alignment"
                            role="group"
                            aria-label="텍스트 좌우 정렬"
                          >
                            <span>좌우</span>
                            {(
                              [
                                ["left", "왼쪽 정렬", AlignLeft],
                                ["center", "가운데 정렬", AlignCenter],
                                ["right", "오른쪽 정렬", AlignRight],
                              ] as const
                            ).map(([value, label, Icon]) => (
                              <button
                                key={value}
                                aria-label={label}
                                title={label}
                                aria-pressed={
                                  (activeNode.textAlign ??
                                    ([
                                      "rect",
                                      "ellipse",
                                      "diamond",
                                      "icon",
                                    ].includes(activeNode.type)
                                      ? "center"
                                      : "left")) === value
                                }
                                onClick={() =>
                                  updateNode(activeNode.id, {
                                    textAlign: value,
                                  })
                                }
                              >
                                <Icon size={16} />
                              </button>
                            ))}
                          </div>
                          <div
                            className="text-alignment vertical-alignment"
                            role="group"
                            aria-label="텍스트 상하 정렬"
                          >
                            <span>상하</span>
                            {(
                              [
                                ["top", "위쪽 정렬"],
                                ["middle", "상하 가운데 정렬"],
                                ["bottom", "아래쪽 정렬"],
                              ] as const
                            ).map(([value, label]) => (
                              <button
                                key={value}
                                aria-label={label}
                                title={label}
                                aria-pressed={
                                  (activeNode.verticalAlign ??
                                    (["text", "sticky", "frame"].includes(
                                      activeNode.type,
                                    )
                                      ? "top"
                                      : "middle")) === value
                                }
                                onClick={() =>
                                  updateNode(activeNode.id, {
                                    verticalAlign: value,
                                  })
                                }
                              >
                                <TextPlacementIcon position={value} />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                  <section className="inspector-section inspector-appearance">
                    {["pen", "path"].includes(activeNode.type) && (
                      <label className="stroke-width-control">
                        선 두께
                        <NumberInput
                          aria-label="선택한 선 두께"
                          type="number"
                          min="0.5"
                          max="256"
                          step="0.5"
                          value={Number(
                            (
                              (activeNode.strokeWidth ??
                                (activeNode.type === "pen" ? 3 : 2.5)) *
                              (activeNode.scale ?? 1)
                            ).toFixed(2),
                          )}
                          onFocus={record}
                          onChange={(e) => {
                            const v = e.target.valueAsNumber;
                            if (v >= 0.5 && v <= 256)
                              updateNode(
                                activeNode.id,
                                { strokeWidth: v / (activeNode.scale ?? 1) },
                                false,
                              );
                          }}
                        />
                        <span>px</span>
                      </label>
                    )}
                    {activeNode.type === "path" && (
                      <label className="path-closed-toggle">
                        <input
                          type="checkbox"
                          checked={activeNode.closed ?? false}
                          onChange={(e) =>
                            updateNode(activeNode.id, {
                              closed: e.target.checked,
                            })
                          }
                        />
                        닫힌 패스
                      </label>
                    )}
                    {!activeNode.emoji && (
                      <>
                        <label className="field-label">색상</label>
                        <div className="color-palette">
                          {(activeNode.type === "icon" &&
                          !activeNode.emoji &&
                          vectorById.get(activeNode.icon || "")?.technical
                            ? [
                                "#355344",
                                "#243e35",
                                "#2563eb",
                                "#b45309",
                                "#9333ea",
                                "#dc2626",
                                "#ffffff",
                              ]
                            : palette
                          ).map((c) => (
                            <button
                              key={c}
                              style={{ background: c }}
                              title={c}
                              className={activeNode.color === c ? "chosen" : ""}
                              onClick={() =>
                                updateNode(activeNode.id, {
                                  color: c,
                                  ...(activeNode.type === "text"
                                    ? { textBackground: true }
                                    : {}),
                                })
                              }
                            >
                              {activeNode.color === c && <Check size={13} />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {activeNode.type === "icon" &&
                      !activeNode.emoji &&
                      vectorById.get(activeNode.icon || "")?.technical && (
                        <label className="stroke-width-control">
                          선 두께
                          <NumberInput
                            aria-label="아이콘 선 두께"
                            type="number"
                            min="0.5"
                            max="4"
                            step="0.25"
                            value={activeNode.strokeWidth ?? 1.5}
                            onChange={(e) => {
                              const width = e.target.valueAsNumber;
                              if (width >= 0.5 && width <= 4)
                                updateNode(activeNode.id, {
                                  strokeWidth: width,
                                });
                            }}
                          />
                        </label>
                      )}
                    <label className="opacity-control">
                      <span>불투명도</span>
                      <input
                        aria-label="색상 불투명도"
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round((activeNode.opacity ?? 1) * 100)}
                        onPointerDown={record}
                        onKeyDown={(e) => {
                          if (
                            [
                              "ArrowLeft",
                              "ArrowRight",
                              "ArrowUp",
                              "ArrowDown",
                              "Home",
                              "End",
                              "PageUp",
                              "PageDown",
                            ].includes(e.key)
                          )
                            record();
                        }}
                        onChange={(e) =>
                          updateNode(
                            activeNode.id,
                            { opacity: Number(e.target.value) / 100 },
                            false,
                          )
                        }
                      />
                      <output>
                        {Math.round((activeNode.opacity ?? 1) * 100)}%
                      </output>
                    </label>
                  </section>
                  <section className="inspector-section inspector-geometry">
                    <div className="inspector-section-heading">
                      <span>크기 · 회전</span>
                      <div className="inspector-geometry-tools">
                        {supportsTextFit(activeNode) && (
                          <div
                            className="auto-fit-control"
                            role="group"
                            aria-label="내용 자동 맞춤"
                          >
                            <div className="auto-fit-buttons">
                              {(
                                [
                                  [
                                    "width",
                                    "가로",
                                    "높이를 유지하고 가로만 내용에 맞춤",
                                    MoveHorizontal,
                                  ],
                                  [
                                    "height",
                                    "높이",
                                    "폭을 유지하고 높이만 내용에 맞춤",
                                    MoveVertical,
                                  ],
                                  [
                                    "both",
                                    "가로·높이",
                                    "가로와 높이를 모두 내용에 맞춤",
                                    Maximize,
                                  ],
                                ] as const
                              ).map(([mode, label, hint, Icon]) => (
                                <button
                                  key={mode}
                                  aria-label={`${label} 맞춤`}
                                  aria-pressed={activeNode.autoFit === mode}
                                  title={`${hint} · 다시 누르면 해제`}
                                  onClick={() => {
                                    if (activeNode.autoFit === mode)
                                      updateNode(activeNode.id, {
                                        autoFit: undefined,
                                      });
                                    else fitSelectedText(mode);
                                  }}
                                >
                                  <Icon size={14} />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        <button
                          title="회전 초기화"
                          onClick={() =>
                            updateNode(activeNode.id, { rotation: 0 })
                          }
                        >
                          <RotateCw size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="inspector-geometry-grid">
                      <div className="size-fields">
                        <label>
                          너비
                          <NumberInput
                            type="number"
                            min="40"
                            max="2000"
                            value={Math.round(activeNode.w)}
                            onFocus={() => record()}
                            onChange={(e) =>
                              updateNode(
                                activeNode.id,
                                {
                                  w: Math.max(
                                    40,
                                    Math.min(2000, Number(e.target.value)),
                                  ),
                                },
                                false,
                              )
                            }
                          />
                        </label>
                        <label>
                          높이
                          <NumberInput
                            type="number"
                            min="30"
                            max="2000"
                            value={Math.round(activeNode.h)}
                            onFocus={() => record()}
                            onChange={(e) =>
                              updateNode(
                                activeNode.id,
                                {
                                  h: Math.max(
                                    30,
                                    Math.min(2000, Number(e.target.value)),
                                  ),
                                },
                                false,
                              )
                            }
                          />
                        </label>
                      </div>
                      <div className="geometry-actions">
                        <label>
                          회전
                          <NumberInput
                            aria-label="회전 각도"
                            type="number"
                            step="1"
                            value={Number(itemRotation(activeNode).toFixed(1))}
                            onFocus={record}
                            onChange={(e) =>
                              updateNode(
                                activeNode.id,
                                {
                                  rotation: normalizeAngle(
                                    Number(e.target.value),
                                  ),
                                },
                                false,
                              )
                            }
                          />
                          <span>°</span>
                        </label>
                      </div>
                    </div>
                  </section>
                  {activeNode.groupId && (
                    <button
                      className="fit-content-button"
                      onClick={ungroupSelected}
                    >
                      <Ungroup size={14} />
                      그룹 해제
                    </button>
                  )}
                  <p className="inspector-hint">
                    더블클릭하여 바로 편집할 수 있어요.
                  </p>
                </div>
              )}
            {selected.length > 1 && !presentation && (
              <div
                className="multiselect-bar canvas-overlay"
                ref={selectionMenuRef}
                style={
                  selectionMenuPosition
                    ? {
                        left: selectionMenuPosition.x,
                        top: selectionMenuPosition.y + 58,
                        bottom: "auto",
                        transform: "none",
                        visibility: marquee ? "hidden" : undefined,
                      }
                    : undefined
                }
                onPointerDown={(e) => e.stopPropagation()}
              >
                <strong>
                  {isSingleGroup ? "그룹 · " : ""}
                  {selected.length}개 선택
                </strong>
                <button
                  title="선택 항목을 내 에셋에 저장"
                  aria-label="선택 항목을 내 에셋에 저장"
                  draggable
                  onDragStart={assetDrag}
                  onClick={saveSelectionAsset}
                >
                  <Box size={14} />
                  보관
                </button>
                {!isSingleGroup && (
                  <button title="그룹화 (⌘/Ctrl+G)" onClick={groupSelected}>
                    <Group size={14} />
                    그룹화
                  </button>
                )}
                {selectedGroupIds.size > 0 && (
                  <button
                    title="그룹 해제 (⌘/Ctrl+Shift+G)"
                    onClick={ungroupSelected}
                  >
                    <Ungroup size={14} />
                    그룹 해제
                  </button>
                )}
                <button
                  title="선택 전체 90° 회전"
                  onClick={() => rotateSelected(90)}
                >
                  <RotateCw size={14} />
                  회전
                </button>
                <button onClick={duplicate}>
                  <Copy size={14} />
                  복제
                </button>
                <button onClick={removeSelected}>
                  <Trash2 size={14} />
                  삭제
                </button>
                <button onClick={() => setSelected([])}>
                  <X size={14} />
                </button>
              </div>
            )}
            {!presentation && (
              <>
                <div
                  className="bottom-left canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <button
                    className="mobile-boards-button icon-button"
                    title="보드 목록"
                    data-panel-trigger
                    onClick={() => openPanel("boards")}
                  >
                    <LayoutGrid size={17} />
                  </button>
                  <div className="history-controls">
                    <button
                      disabled={!undoStack.current.length}
                      title="실행 취소 (⌘Z)"
                      onClick={undo}
                    >
                      <Undo2 size={17} />
                    </button>
                    <button
                      disabled={!redoStack.current.length}
                      title="다시 실행 (⌘⇧Z)"
                      onClick={redo}
                    >
                      <Redo2 size={17} />
                    </button>
                  </div>
                  <span className="canvas-tip">
                    <MousePointer2 size={12} />
                    {tool === "path"
                      ? "클릭: 직선 · 드래그: 곡선 · Enter: 완료"
                      : tool === "connect"
                        ? "요소를 차례로 클릭해 연결"
                        : tool === "pen"
                          ? "드래그해서 자유롭게 그리기"
                          : tool === "text"
                            ? "클릭해서 텍스트 추가"
                            : tool === "sticky"
                              ? "클릭해서 노트 추가"
                              : "드래그로 영역 선택 · Space로 이동"}
                  </span>
                </div>
                <div className="canvas-signature">
                  a place for <span>your next big idea.</span>
                  <Sparkles size={13} />
                </div>
              </>
            )}
            {presentation && presentationJourney && !!doc.scenes?.length && (
              <div
                className="presentation-navigation canvas-overlay"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  aria-label="이전 장면"
                  title="이전 장면 (←)"
                  disabled={sceneIndex === 0}
                  onClick={() => showScene(sceneIndex - 1)}
                >
                  <ChevronRight className="previous-scene-icon" size={18} />
                </button>
                <div>
                  <span className="scene-counter">
                    {sceneIndex + 1} / {doc.scenes.length}
                  </span>
                  <strong>{doc.scenes[sceneIndex]?.title}</strong>
                </div>
                <button
                  aria-label="다음 장면"
                  title="다음 장면 (→ · Space)"
                  disabled={sceneIndex === doc.scenes.length - 1}
                  onClick={() => showScene(sceneIndex + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
            <div
              className="bottom-right canvas-overlay"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="zoom-controls">
                <button title="축소" onClick={() => zoomTo(view.zoom / 1.2)}>
                  <Minus size={16} />
                </button>
                <button
                  className="zoom-value"
                  title="100%로 보기"
                  onClick={() => zoomTo(1)}
                >
                  {Math.round(view.zoom * 100)}
                  <span>%</span>
                </button>
                <button title="확대" onClick={() => zoomTo(view.zoom * 1.2)}>
                  <Plus size={16} />
                </button>
                <span />
                <button
                  title={
                    presentation && presentationJourney && doc.scenes?.length
                      ? "현재 장면에 맞추기 (0)"
                      : !presentation &&
                          selectedItems.some((node) => isItemVisible(doc, node))
                        ? "선택 항목 화면에 맞추기 (0) · Shift+클릭: 전체 보드"
                        : "화면에 맞추기 (0)"
                  }
                  onClick={(event) => {
                    if (
                      presentation &&
                      presentationJourney &&
                      doc.scenes?.length
                    )
                      showScene(sceneIndex);
                    else if (presentation) fit();
                    else fitViewport(event.shiftKey);
                  }}
                >
                  <Maximize size={16} />
                </button>
              </div>
            </div>
            {aiEnabled && aiPreview && aiPreviewResult && (
              <AIBoardPreview
                before={doc}
                after={aiPreviewResult.doc}
                conflicts={aiPreviewResult.conflicts.length}
                initialView={view}
                renderNode={(node) => (
                  <NodeContent
                    node={node}
                    defaultFont={doc.font}
                    defaultFontSize={doc.fontSize}
                    boardColor={doc.background?.color}
                    onTaskToggle={() => {}}
                  />
                )}
                onCancel={() => setAiPreview(null)}
                onApply={() => {
                  const merged = applyLayerEdit(
                    docRef.current,
                    mergeAIProposal(
                      aiPreview.proposal,
                      aiPreview.original,
                      docRef.current,
                    ).doc,
                    activeLayer.id,
                  );
                  if (!validDoc(merged)) {
                    notify(
                      "AI 결과를 적용할 수 없습니다. 보드의 항목 수와 내용을 확인해 주세요.",
                    );
                    return;
                  }
                  if (!commit(() => merged)) return;
                  setSelected(aiPreview.proposal.ids);
                  setTool("select");
                  aiPreview.onApplied();
                  setAiPreview(null);
                  setTimeout(
                    () =>
                      fit(
                        merged.nodes.filter((node) =>
                          aiPreview.proposal.ids.includes(node.id),
                        ),
                      ),
                    50,
                  );
                  notify("AI 결과를 적용했어요. 실행 취소로 되돌릴 수 있어요.");
                }}
              />
            )}
          </div>
          {aiEnabled && aiOpen && (
            <AIAssistant
              key={activeBoardId}
              doc={doc}
              selected={selected}
              getInsertionPoint={() => ({
                x: -viewRef.current.x / viewRef.current.zoom,
                y: -viewRef.current.y / viewRef.current.zoom,
              })}
              previewing={!!aiPreview}
              onClose={() => setAiOpen(false)}
              renderNode={(node) => (
                <NodeContent
                  node={node}
                  defaultFont={doc.font}
                  defaultFontSize={doc.fontSize}
                  boardColor={doc.background?.color}
                  onTaskToggle={() => {}}
                />
              )}
              onPreview={(proposal, original, onApplied) =>
                setAiPreview({ proposal, original, onApplied })
              }
            />
          )}
        </div>
      </main>
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(false)}>
          <div className="help-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close icon-button"
              title="닫기"
              onClick={() => setHelp(false)}
            >
              <X size={20} />
            </button>
            <span className="modal-symbol">
              <Keyboard size={25} />
            </span>
            <span className="eyebrow">LESS CLICKING, MORE THINKING</span>
            <h2>생각의 속도로, 자유롭게.</h2>
            <p>자주 쓰는 단축키를 알아두면 더 편리해요.</p>
            <div className="shortcut-grid">
              {[
                ...toolItems.map((t) => [t.label, t.key]),
                ["이동하기", "Space + 드래그"],
                ["영역 선택", "선택 도구 + 드래그"],
                ["실행 취소", "⌘ / Ctrl + Z"],
                ["복제", "⌘ / Ctrl + D"],
                ["복사 / 붙여넣기", "⌘ / Ctrl + C / V"],
                ["잘라내기", "⌘ / Ctrl + X"],
                ["그룹화", "⌘ / Ctrl + G"],
                ["그룹 해제", "⌘ / Ctrl + Shift + G"],
                ["전체 선택", "⌘ / Ctrl + A"],
                ["선택 추가", "Shift + 클릭"],
                ["요소 삭제", "Delete"],
                ["화면 맞춤 (선택 우선)", "0"],
                ["전체 보드 맞춤", "Shift + 0"],
                ["확대 / 축소", "⌘ / Ctrl + 스크롤"],
                ["선택 해제 / 닫기", "Esc"],
                ["현재 날짜 입력", "!날짜 + 공백 / Enter / Tab"],
                ["현재 시간 입력", "!시간 + 공백 / Enter / Tab"],
                ["현재 날짜와 시간 입력", "!현재 + 공백 / Enter / Tab"],
              ].map(([label, key]) => (
                <div key={label}>
                  <span>{label}</span>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </div>
            <div className="help-note">
              <Cloud size={18} />
              <p>
                모든 기록은 이 브라우저에 자동 저장됩니다.
                <br />
                기기를 옮기거나 브라우저 데이터를 지우기 전 JSON으로 백업하세요.
              </p>
            </div>
            <button
              className="primary-button full-width"
              onClick={() => setHelp(false)}
            >
              이제 생각을 펼쳐 볼까요? <ArrowRight size={15} />
            </button>
            <p className="panel-hint">
              <a
                href="./licenses/fonts/index.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                글꼴 저작권·라이선스
              </a>
            </p>
          </div>
        </div>
      )}
      {deleteBoardId &&
        (() => {
          const target =
            deleteBoardId === activeBoardId
              ? doc
              : boards.find((b) => b.id === deleteBoardId)?.doc;
          if (!target) return null;
          return (
            <div
              className="modal-backdrop"
              onClick={() => setDeleteBoardId(null)}
            >
              <div
                className="new-board-modal delete-board-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-board-title"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="modal-close icon-button"
                  aria-label="보드 삭제 창 닫기"
                  onClick={() => setDeleteBoardId(null)}
                >
                  <X size={19} />
                </button>
                <h2 id="delete-board-title">보드를 삭제할까요?</h2>
                <p>
                  <strong>{target.title || "제목 없는 보드"}</strong>
                  <br />
                  {target.nodes.length}개의 항목과 {target.edges.length}개의
                  연결선이 삭제됩니다.
                </p>
                <p>
                  삭제 후에는 복구할 수 없습니다. 보관하려면 먼저 JSON으로
                  내보내 주세요.
                </p>
                <div className="delete-board-actions">
                  <button
                    className="secondary-button"
                    onClick={() => setDeleteBoardId(null)}
                  >
                    취소
                  </button>
                  <button
                    className="primary-button danger-button"
                    onClick={deleteBoard}
                  >
                    보드 삭제
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {shareOpen && (
        <div className="modal-backdrop" onClick={() => setShareOpen(false)}>
          <div
            className="new-board-modal share-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="공유 창 닫기"
              onClick={() => setShareOpen(false)}
            >
              <X size={19} />
            </button>
            <span className="modal-symbol">
              <Link size={25} />
            </span>
            <h2 id="share-title">URL로 보드 공유</h2>
            <p>
              현재 보드의 사본을 링크에 담았습니다. 링크를 열면 새 보드로 가져와
              편집할 수 있습니다.
            </p>
            <textarea
              ref={shareInputRef}
              aria-label="보드 공유 URL"
              readOnly
              value={shareUrl}
              placeholder={shareBusy ? "공유 URL을 만드는 중…" : ""}
              onFocus={(e) => e.target.select()}
            />
            <button
              className="primary-button full-width"
              disabled={!shareUrl || shareBusy}
              onClick={copyShareUrl}
            >
              <Copy size={15} />
              URL 복사
            </button>
            <p className="share-note">
              복사 시점의 내용이며 이후 수정은 반영되지 않습니다. 링크를 가진
              사람은 보드 내용을 볼 수 있습니다.
            </p>
            {shareUrl.length > 8000 && (
              <p className="share-warning">
                링크가 길어 일부 메신저에서 잘릴 수 있습니다. 큰 보드는 JSON
                파일 공유를 권장합니다.
              </p>
            )}
            {/^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(location.hostname) && (
              <p className="share-warning">
                현재는 로컬 주소입니다. 다른 기기에서 열려면 앱을 접근 가능한 웹
                주소에 배포한 뒤 링크를 만들어 주세요.
              </p>
            )}
          </div>
        </div>
      )}
      {boardModal && (
        <div className="modal-backdrop" onClick={() => setBoardModal(false)}>
          <div className="new-board-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close icon-button"
              title="닫기"
              onClick={() => setBoardModal(false)}
            >
              <X size={19} />
            </button>
            <span className="modal-symbol">
              <Leaf size={25} />
            </span>
            <h2>새로운 생각을 위한 공간</h2>
            <p>
              보드마다 생각을 나누어 기록하세요. 기존 보드도 그대로 보관됩니다.
            </p>
            <label className="field-label">보드 이름</label>
            <input
              className="formula-input"
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="어떤 생각을 펼쳐 볼까요?"
            />
            <button className="primary-button full-width" onClick={createBoard}>
              <Plus size={16} />새 보드 시작
            </button>
            <span className="modal-footnote">
              보드는 이 브라우저에 각각 자동 저장됩니다.
            </span>
          </div>
        </div>
      )}
      {(newChart || editingNode?.type === "chart") && (
        <ChartEditor
          key={newChart ? "new-chart" : editingNode!.id}
          text={newChart ? undefined : editingNode!.text}
          background={
            newChart
              ? "#ffffff"
              : paintColor(editingNode!.color, editingNode!.opacity)
          }
          ink={
            newChart
              ? undefined
              : textBackgroundInk(
                  { ...editingNode!, textBackground: true },
                  doc.background?.color,
                )
          }
          onClose={() => {
            setNewChart(false);
            setEditing(null);
          }}
          onApply={(text) => {
            if (newChart) addNode("chart", { text, color: "#ffffff" });
            else if (editingNode && text !== editingNode.text)
              updateNode(editingNode.id, { text });
            setNewChart(false);
            setEditing(null);
          }}
        />
      )}
      {contentEditorNode && (
        <ItemContentEditor
          key={contentEditorNode.id}
          item={contentEditorNode}
          fontFamily={fontFamily(contentEditorNode.font || doc.font)}
          fontSize={contentEditorNode.fontSize ?? doc.fontSize ?? 16}
          lineHeight={contentEditorNode.lineHeight ?? doc.lineHeight ?? 1.8}
          onClose={closeContentEditor}
          onApply={(text, richText) => {
            updateNode(contentEditorNode.id, { text, richText });
            closeContentEditor();
          }}
        />
      )}
      {editingNode &&
        (editingNode.type === "canvas" || editingNode.type === "mermaid") && (
          <CodeItemEditor
            key={editingNode.id}
            code={editingNode.text}
            kind={editingNode.type}
            renderPreview={(code) =>
              editingNode.type === "canvas" ? (
                <JavaScriptCanvas code={code} />
              ) : (
                <MermaidView
                  source={code}
                  font={editingNode.font || doc.font}
                  fontSize={editingNode.fontSize ?? doc.fontSize}
                />
              )
            }
            onClose={() => setEditing(null)}
            onApply={(text) => {
              if (text !== editingNode.text)
                updateNode(editingNode.id, { text });
              setEditing(null);
            }}
          />
        )}
      {editingNode &&
        (["math", "graph", "mindmap"].includes(editingNode.type) ||
          editingTreeMemo) && (
          <div className="modal-backdrop" onClick={() => setEditing(null)}>
            <div
              className={`edit-code-modal${editingNode.type === "mindmap" || editingTreeMemo ? ` tree-editor-modal${editingTreeMemo ? " tree-editor-only" : ""}` : ""}`}
              role="dialog"
              aria-modal="true"
              aria-label={
                editingNode.type === "mindmap" || editingTreeMemo
                  ? "트리 메모 크게 편집"
                  : "항목 편집"
              }
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  setEditing(null);
                }
              }}
            >
              <div className="panel-header">
                <h2>
                  {editingNode.type === "mindmap" || editingTreeMemo
                    ? "마인드맵 · 트리 메모 편집"
                    : "수식 편집"}
                </h2>
                <button
                  className="icon-button"
                  title="닫기"
                  onClick={() => setEditing(null)}
                >
                  <X size={19} />
                </button>
              </div>
              {editingNode.type === "mindmap" || editingTreeMemo ? (
                <TreeMemoEditor
                  key={editingNode.id}
                  sourceLabel="마인드맵 트리 메모 편집"
                  text={editingNode.text}
                  onEditStart={record}
                  onTextChange={(text) =>
                    updateNode(editingNode.id, { text }, false)
                  }
                />
              ) : (
                <div className="math-edit-input">
                  <FormulaInput
                    autoFocus
                    value={editingNode.text}
                    onFocus={record}
                    onChange={(value) =>
                      updateNode(editingNode.id, { text: value }, false)
                    }
                  />
                </div>
              )}
              {!editingTreeMemo && (
                <div className="edit-preview">
                  {editingNode.type === "mindmap" ? (
                    <MindMap
                      text={editingNode.text}
                      color={editingNode.color}
                      font={editingNode.font || doc.font}
                      fontSize={editingNode.fontSize ?? doc.fontSize}
                    />
                  ) : editingNode.type === "graph" ? (
                    <Graph expression={editingNode.text} />
                  ) : (
                    <div className="live-result">
                      <MathResult value={editingNode.text} />
                    </div>
                  )}
                </div>
              )}
              {(editingNode.type === "mindmap" || editingTreeMemo) && (
                <p className="panel-hint">
                  항목을 클릭해 바로 입력하세요. Enter: 다음 항목 · Tab /
                  Shift+Tab: 단계 변경 · Shift+↑/↓: 가지 이동 · ⌘/Ctrl+Enter:
                  입력 완료. 화살표로 접거나 펼칠 수 있습니다. 들여쓴 메모를 한
                  번에 붙여 넣으려면 원문 편집을 사용하세요.
                </p>
              )}
              {!editingTreeMemo && editingNode.type !== "mindmap" && (
                <MathReference
                  onUse={(value) => updateNode(editingNode.id, { text: value })}
                />
              )}
              <button
                className="primary-button full-width"
                onClick={() => setEditing(null)}
              >
                <Check size={16} />
                완료
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
function TemplatePreview({ id }: { id: string }) {
  return (
    <div className={"template-drawing drawing-" + id}>
      {id === "brainstorm" ? (
        <>
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : id === "mindmap" ? (
        <>
          <svg viewBox="0 0 180 100">
            <path
              d="M90 50L30 20M90 50L150 20M90 50L30 80M90 50L150 80"
              fill="none"
              stroke="#b0a5c6"
            />
          </svg>
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : id === "kanban" ? (
        <>
          <div>
            <b />
            <i />
            <i />
          </div>
          <div>
            <b />
            <i />
          </div>
          <div>
            <b />
            <i />
            <i />
          </div>
        </>
      ) : id === "swot" ? (
        <>
          <i>S</i>
          <i>W</i>
          <i>O</i>
          <i>T</i>
        </>
      ) : id === "journey" ? (
        <>
          <svg viewBox="0 0 180 100">
            <path d="M15 40H165" stroke="#9fbbca" />
          </svg>
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : (
        <>
          <span>ƒ(x) = sin(x)</span>
          <svg viewBox="0 0 180 70">
            <path d="M0 35H180M90 0V70" stroke="#d2cbbb" />
            <path
              d="M0 35Q22 -5 45 35T90 35T135 35T180 35"
              fill="none"
              stroke="#83917a"
              strokeWidth="2"
            />
          </svg>
        </>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
