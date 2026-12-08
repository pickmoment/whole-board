import { CalendarItem } from "./CalendarItem";
import { TodoList } from "./TodoList";
import { Flashcard } from "./Flashcard";
import { MathItemContent } from "./MathItemContent";
import { memo } from "react";
import { Lightbulb, Sparkles } from "lucide-react";
import type { Item } from "../lib/board-types";
import { paintColor, textBackgroundInk } from "../lib/colors";
import { emojiName } from "../lib/emoji-catalog";
import { iconMap, vectorById } from "../lib/vector-assets";
import { pathData } from "../lib/vector-path";
import { DataChart } from "./DataChart";
import { Graph } from "./DeferredContent";
import { EmbeddedContent } from "./EmbeddedContent";
import { JavaScriptCanvas } from "./JavaScriptCanvas";
import { LinkText } from "./LinkText";
import { MarkdownText } from "./MarkdownText";
import { MermaidView } from "./MermaidView";
import { MindMap, TreeMemo } from "./MindMap";
import { RichText } from "./RichText";
export const NodeContent = memo(function NodeContent({
  node: n,
  onTaskToggle,
  onTreeChange,
  onTreeEditStart,
  onSheetChange,
  presentation = false,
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
  onSheetChange?: (id: string, text: string, history?: boolean) => void;
  presentation?: boolean;
}) {
  const renderMarkdown = (text = n.text, sourceOffset = 0) => (
    <MarkdownText
      text={text}
      sourceOffset={sourceOffset}
      onTaskToggle={(offset, checked) => onTaskToggle(n.id, offset, checked)}
    />
  );
  if (n.type === "calendar")
    return (
      <CalendarItem
        text={n.text}
        fontSize={n.fontSize ?? defaultFontSize}
        onChange={
          onSheetChange
            ? (text, history) => onSheetChange(n.id, text, history)
            : undefined
        }
      />
    );
  if (n.type === "todo")
    return (
      <TodoList
        text={n.text}
        onChange={
          onSheetChange ? (text) => onSheetChange(n.id, text) : undefined
        }
      />
    );
  if (n.type === "flashcard")
    return <Flashcard key={n.text} text={n.text} progressKey={n.id} />;
  if (n.type === "chart")
    return (
      <DataChart
        fontSize={n.fontSize ?? defaultFontSize}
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
      <MathItemContent
        key={presentation ? "presentation" : "board"}
        text={n.text}
        explore={presentation}
        onChange={
          onSheetChange
            ? (text, history) => onSheetChange(n.id, text, history)
            : undefined
        }
      />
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
          fill={
            n.fillColor && n.fillColor !== "none"
              ? paintColor(n.fillColor, n.opacity)
              : "none"
          }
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
});
