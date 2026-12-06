import {
  DEFAULT_BOARD_FONT,
  DEFAULT_BOARD_FONT_SIZE,
} from "../lib/board-defaults";
import { LinkText } from "./LinkText";
import { findTextLinks } from "../lib/text-links";
import type { MindMapBox } from "../lib/mindmap";
import { mindMapEdgePath } from "../lib/mindmap-edge";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fontFamily, loadWebFont } from "../lib/fonts";
import type { TextareaHTMLAttributes } from "react";
import {
  indentMindMap,
  newlineMindMap,
  layoutMindMap,
  parseMindMap,
  moveMindMap,
} from "../lib/mindmap";

const colors = [
  "#7e9c6b",
  "#ad91b5",
  "#799eb4",
  "#c29a6b",
  "#b7818f",
  "#6caaa0",
];

function connectionWidths(depth: number, unit: number) {
  return {
    start: Math.max(5, 14 * 0.72 ** (depth - 1)) * unit,
    end: Math.max(1.4, 4.8 * (2 / 3) ** (depth - 1)) * unit,
  };
}

function MindMapLabel({
  box,
  lineHeight,
}: {
  box: MindMapBox;
  lineHeight: number;
}) {
  const links = findTextLinks(box.text);
  let offset = 0;
  return (
    <>
      {box.lines.map((line, index) => {
        const start = box.text.indexOf(line, offset);
        offset = start + line.length;
        return (
          <tspan
            key={index}
            x={box.x}
            y={
              box.y -
              ((box.lines.length - 1) * lineHeight) / 2 +
              index * lineHeight
            }
            // Keep an alphabetic baseline for nested link tspans. A central
            // baseline makes SVG underline placement differ between browsers.
            dy="0.35em"
          >
            <LinkText text={line} svg links={links} offset={start} />
          </tspan>
        );
      })}
    </>
  );
}

export function MindMap({
  text,
  color = "#e1ebdd",
  opacity = 1,
  font = DEFAULT_BOARD_FONT,
  fontSize = DEFAULT_BOARD_FONT_SIZE,
}: {
  text: string;
  color?: string;
  opacity?: number;
  font?: string;
  fontSize?: number;
}) {
  const family = fontFamily(font);
  const unit = fontSize / 16;
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) setFontRevision((value) => value + 1);
    };
    const loaded = (event: FontFaceSetLoadEvent) => {
      const primary = family.split(",")[0].trim().replaceAll('"', "");
      if (
        event.fontfaces.some(
          (face) => face.family.replaceAll('"', "") === primary,
        )
      )
        refresh();
    };
    document.fonts.addEventListener("loadingdone", loaded);
    void loadWebFont(font, fontSize, text).then(refresh);
    return () => {
      active = false;
      document.fonts.removeEventListener("loadingdone", loaded);
    };
  }, [font, fontSize, text, family]);
  const layout = useMemo(() => {
    try {
      const ctx = document.createElement("canvas").getContext("2d");
      return {
        ...layoutMindMap(parseMindMap(text), {
          fontSize,
          measureText: ctx
            ? (label, bold) => {
                ctx.font = `${bold ? 650 : 400} ${fontSize}px ${family}`;
                return ctx.measureText(label).width;
              }
            : undefined,
        }),
        error: "",
      };
    } catch (error) {
      return {
        boxes: [],
        viewBox: "",
        error: error instanceof Error ? error.message : "내용을 확인해 주세요.",
      };
    }
  }, [text, fontSize, family, fontRevision]);
  if (layout.error)
    return (
      <div className="mindmap-error" role="status">
        {layout.error}
      </div>
    );
  const boxes = new Map(layout.boxes.map((box) => [box.id, box]));
  const depths = new Map<number, number>();
  for (const box of layout.boxes)
    depths.set(box.id, box.parent === null ? 0 : depths.get(box.parent)! + 1);
  const outlineOpacity = (id: number) =>
    Math.max(0.22, 0.72 ** depths.get(id)!);
  const rootColor = color === "#e1ebdd" ? colors[0] : color;
  return (
    <svg
      className="mindmap-content"
      viewBox={layout.viewBox}
      role="img"
      aria-label={`마인드맵: ${layout.boxes[0].text}`}
      style={{ opacity, color: "var(--board-ink, #354b3b)" }}
    >
      {layout.boxes
        .filter((box) => box.parent !== null)
        .map((box) => {
          const parent = boxes.get(box.parent!)!,
            start = parent.x + (box.side * parent.w) / 2,
            // Leave room for the first-level circle badge before the box.
            end =
              box.x -
              (box.side * box.w) / 2 -
              (depths.get(box.id) === 1 ? box.side * 32 * unit : 0);
          return (
            <path
              key={box.id}
              data-mindmap-edge={box.id}
              d={mindMapEdgePath(
                { x: start, y: parent.y },
                { x: end, y: box.y },
                connectionWidths(depths.get(box.id)!, unit),
              )}
              fill={colors[box.branch % colors.length]}
              fillOpacity={outlineOpacity(box.id)}
              stroke="none"
            />
          );
        })}
      {layout.boxes.map((box) => (
        <g key={box.id} data-mindmap-node={box.id}>
          <rect
            x={box.x - box.w / 2}
            y={box.y - box.h / 2}
            width={box.w}
            height={box.h}
            rx={(box.parent === null ? 16 : 10) * unit}
            fill={
              box.parent === null
                ? rootColor
                : colors[box.branch % colors.length]
            }
            fillOpacity={Math.max(0.025, 0.42 * 0.55 ** depths.get(box.id)!)}
            stroke={
              box.parent === null
                ? rootColor
                : colors[box.branch % colors.length]
            }
            strokeWidth={(box.parent === null ? 2 : 1.5) * unit}
            strokeOpacity={outlineOpacity(box.id)}
          />
          <text
            textAnchor="middle"
            fill="currentColor"
            fontSize={fontSize}
            fontFamily={family}
            fontWeight={box.parent === null ? 650 : 400}
          >
            <MindMapLabel box={box} lineHeight={fontSize * 1.375} />
          </text>
        </g>
      ))}
      {layout.boxes
        .filter((box) => depths.get(box.id) === 1)
        .map((box) => {
          const edge = box.x - (box.side * box.w) / 2;
          const x = edge - box.side * 20 * unit,
            number = box.branch + 1;
          const branchColor = colors[box.branch % colors.length];
          return (
            <g key={box.id} data-mindmap-order={number}>
              <path
                d={`M${x + box.side * 12 * unit} ${box.y} L${edge} ${box.y}`}
                fill="none"
                stroke={branchColor}
                strokeOpacity={outlineOpacity(box.id)}
                strokeWidth={connectionWidths(1, unit).end}
              />
              <circle
                cx={x}
                cy={box.y}
                r={12 * unit}
                fill="#ffffff"
                stroke={branchColor}
                strokeOpacity={outlineOpacity(box.id)}
                strokeWidth={1.5 * unit}
              />
              <text
                x={x}
                y={box.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#354b3b"
                fontFamily={family}
                fontSize={(number >= 100 ? 10 : number >= 10 ? 11 : 13) * unit}
                fontWeight="650"
              >
                {number}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

export function MindMapEditor({
  onTextChange,
  ...props
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> & {
  onTextChange: (text: string) => void;
}) {
  const restoreSelection = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const restore = restoreSelection.current;
    restoreSelection.current = null;
    restore?.();
  });
  return (
    <textarea
      {...props}
      spellCheck={false}
      onChange={(event) => onTextChange(event.target.value)}
      onKeyDown={(event) => {
        const move =
          event.shiftKey &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.nativeEvent.isComposing &&
          (event.key === "ArrowUp" || event.key === "ArrowDown");
        if (
          move ||
          event.key === "Tab" ||
          (event.key === "Enter" &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.altKey &&
            !event.nativeEvent.isComposing)
        ) {
          event.preventDefault();
          event.stopPropagation();
          const el = event.currentTarget,
            next = move
              ? moveMindMap(
                  el.value,
                  el.selectionStart,
                  el.selectionEnd,
                  event.key === "ArrowUp" ? -1 : 1,
                )
              : event.key === "Enter"
                ? newlineMindMap(el.value, el.selectionStart, el.selectionEnd)
                : indentMindMap(
                    el.value,
                    el.selectionStart,
                    el.selectionEnd,
                    event.shiftKey,
                  );
          const restore = () => {
            if (el.isConnected) {
              el.setSelectionRange(next.start, next.end);
              if (move) {
                const style = getComputedStyle(el),
                  lineHeight = parseFloat(style.lineHeight) || 20;
                const top =
                  (next.text.slice(0, next.start).split("\n").length - 1) *
                    lineHeight +
                  parseFloat(style.paddingTop || "0");
                if (top < el.scrollTop) el.scrollTop = top;
                else if (top + lineHeight > el.scrollTop + el.clientHeight)
                  el.scrollTop = top + lineHeight - el.clientHeight;
              }
            }
          };
          // Restore with the controlled value update, before another keystroke.
          if (next.text !== el.value) {
            restoreSelection.current = restore;
            onTextChange(next.text);
          } else restore();
        } else props.onKeyDown?.(event);
      }}
    />
  );
}

export { TreeMemo } from "./TreeMemo";
