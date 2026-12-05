import { itemLineHeight } from "../lib/typography";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ArrowLeft, ArrowRight, Minus, Plus, Maximize } from "lucide-react";
import type { Doc, Item, View } from "../lib/board-types";
import { backgroundStyle } from "../lib/board-background";
import {
  itemBounds,
  itemRotation,
  selectionBounds,
  connectionPoint,
} from "../lib/selection-geometry";
import type { Bounds } from "../lib/selection-geometry";
import { fontFamily } from "../lib/fonts";
import {
  paintColor,
  textBackgroundColor,
  textBackgroundInk,
} from "../lib/colors";
import { EdgePath } from "./EdgePath";

type ChangeKind = "added" | "modified" | "removed";
const labels = { added: "추가", modified: "수정", removed: "삭제" };
const colors = { added: "#328260", modified: "#b47720", removed: "#bd574f" };

function changes<T extends { id: string }>(before: T[], after: T[]) {
  const old = new Map(before.map((item) => [item.id, item]));
  const next = new Map(after.map((item) => [item.id, item]));
  const result = new Map<string, ChangeKind>();
  for (const item of after) {
    if (!old.has(item.id)) result.set(item.id, "added");
    else if (JSON.stringify(old.get(item.id)) !== JSON.stringify(item))
      result.set(item.id, "modified");
  }
  for (const item of before)
    if (!next.has(item.id)) result.set(item.id, "removed");
  return result;
}

export function AIBoardPreview({
  before,
  after,
  conflicts,
  initialView,
  renderNode,
  onCancel,
  onApply,
}: {
  before: Doc;
  after: Doc;
  conflicts: number;
  initialView: View;
  renderNode: (node: Item) => ReactNode;
  onCancel: () => void;
  onApply: () => void;
}) {
  const root = useRef<HTMLDivElement>(null),
    toolbar = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"before" | "after">("after");
  const [view, setView] = useState(initialView);
  const [size, setSize] = useState({ w: 0, h: 0, top: 110 });
  const drag = useRef<{ x: number; y: number; view: View } | null>(null);
  const [focusIndex, setFocusIndex] = useState(-1);
  const nodeChanges = useMemo(
    () => changes(before.nodes, after.nodes),
    [before, after],
  );
  const edgeChanges = useMemo(
    () => changes(before.edges, after.edges),
    [before, after],
  );
  const targets = useMemo(() => {
    const entries: { key: string; kind: ChangeKind; bounds: Bounds }[] = [];
    for (const [id, kind] of nodeChanges) {
      const nodes = [...before.nodes, ...after.nodes].filter(
        (node) => node.id === id,
      );
      entries.push({
        key: "node:" + id,
        kind,
        bounds: selectionBounds(nodes)!,
      });
    }
    for (const [id, kind] of edgeChanges) {
      const edges = [...before.edges, ...after.edges].filter(
        (edge) => edge.id === id,
      );
      const ids = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
      const nodes = [...before.nodes, ...after.nodes].filter((node) =>
        ids.has(node.id),
      );
      const bounds = selectionBounds(nodes);
      if (bounds) entries.push({ key: "edge:" + id, kind, bounds });
    }
    return entries;
  }, [before, after, nodeChanges, edgeChanges]);
  const doc = mode === "before" ? before : after;
  const removedNodes =
    mode === "after"
      ? before.nodes.filter((node) => nodeChanges.get(node.id) === "removed")
      : [];
  const nodes = [...doc.nodes, ...removedNodes];
  const edges = [
    ...doc.edges,
    ...(mode === "after"
      ? before.edges.filter((edge) => edgeChanges.get(edge.id) === "removed")
      : []),
  ];
  const fitBounds = (bounds: Bounds | null) => {
    if (!bounds || !size.w || !size.h) return;
    const zoom = Math.max(
      0.15,
      Math.min(
        1.2,
        (size.w - 100) / Math.max(1, bounds.w),
        (size.h - size.top - 100) / Math.max(1, bounds.h),
      ),
    );
    setView({
      zoom,
      x: size.w / 2 - (bounds.x + bounds.w / 2) * zoom,
      y: size.top + (size.h - size.top) / 2 - (bounds.y + bounds.h / 2) * zoom,
    });
  };
  const allChangesBounds =
    selectionBounds(
      targets.map((target) => ({ ...target.bounds, id: target.key })),
    ) || selectionBounds([...before.nodes, ...after.nodes]);
  useLayoutEffect(() => {
    const measure = () =>
      setSize({
        w: root.current!.clientWidth,
        h: root.current!.clientHeight,
        top: toolbar.current!.offsetHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root.current!);
    observer.observe(toolbar.current!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    fitBounds(
      focusIndex >= 0
        ? targets[focusIndex]?.bounds || allChangesBounds
        : allChangesBounds,
    );
  }, [size.w, size.h, size.top, focusIndex, targets]);
  useEffect(() => {
    root.current?.focus();
  }, []);
  useEffect(() => {
    const el = root.current!;
    const wheel = (event: WheelEvent) => {
      if (
        (event.target as Element).closest(".ai-review-toolbar,.ai-review-zoom")
      )
        return;
      const outline = (event.target as Element).closest<HTMLElement>(
        ".tree-memo-outliner",
      );
      if (
        !(event.ctrlKey || event.metaKey) &&
        outline &&
        (outline.scrollHeight > outline.clientHeight + 1 ||
          outline.scrollWidth > outline.clientWidth + 1)
      ) {
        // Read long tree notes locally; a wheel event must not move the review
        // camera, including when the note reaches either end of its scroll.
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        const box = el.getBoundingClientRect(),
          x = event.clientX - box.left,
          y = event.clientY - box.top;
        setView((old) => {
          const zoom = Math.max(
            0.15,
            Math.min(3, old.zoom * Math.exp(-event.deltaY * 0.008)),
          );
          return {
            zoom,
            x: x - ((x - old.x) * zoom) / old.zoom,
            y: y - ((y - old.y) * zoom) / old.zoom,
          };
        });
      } else
        setView((old) => ({
          ...old,
          x: old.x - event.deltaX,
          y: old.y - event.deltaY,
        }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const zoomTo = (factor: number) =>
    setView((old) => {
      const zoom = Math.max(0.15, Math.min(3, old.zoom * factor));
      return {
        zoom,
        x: size.w / 2 - ((size.w / 2 - old.x) * zoom) / old.zoom,
        y: size.h / 2 - ((size.h / 2 - old.y) * zoom) / old.zoom,
      };
    });
  return (
    <div
      ref={root}
      className="ai-board-review canvas-overlay"
      role="region"
      aria-label="AI 보드 변경 미리보기"
      tabIndex={-1}
      style={backgroundStyle(doc.background, view)}
      onPointerDown={(event) => {
        event.stopPropagation();
        if (
          event.button !== 0 ||
          (event.target as Element).closest(
            ".ai-review-toolbar,.ai-review-zoom,.tree-memo-outliner",
          )
        )
          return;
        event.preventDefault();
        drag.current = { x: event.clientX, y: event.clientY, view };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        event.stopPropagation();
        if (drag.current)
          setView({
            ...drag.current.view,
            x: drag.current.view.x + event.clientX - drag.current.x,
            y: drag.current.view.y + event.clientY - drag.current.y,
          });
      }}
      onPointerUp={(event) => {
        event.stopPropagation();
        drag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <header ref={toolbar} className="ai-review-toolbar">
        <div className="ai-review-heading">
          <strong>AI 변경사항 미리보기</strong>
          <span>확정 전에는 저장되지 않습니다</span>
        </div>
        <div className="ai-review-actions">
          <div
            role="group"
            aria-label="변경 전후 비교"
            className="ai-review-compare"
          >
            <button
              aria-pressed={mode === "before"}
              onClick={() => setMode("before")}
            >
              원본 보기
            </button>
            <button
              aria-pressed={mode === "after"}
              onClick={() => setMode("after")}
            >
              AI 결과 보기
            </button>
          </div>
          <div className="ai-review-decisions">
            <button onClick={onCancel}>미리보기 취소</button>
            <button className="primary-button" onClick={onApply}>
              보드에 적용
            </button>
          </div>
        </div>
        <div className="ai-review-details">
          <div className="ai-review-legend">
            {(["added", "modified", "removed"] as const).map((kind) => (
              <span key={kind} data-kind={kind}>
                {labels[kind]}{" "}
                {
                  Array.from(nodeChanges.values()).filter(
                    (value) => value === kind,
                  ).length
                }
              </span>
            ))}
            <span>연결선 {edgeChanges.size}</span>
          </div>
          <div className="ai-review-navigation">
            <button
              aria-label="이전 변경"
              disabled={!targets.length || focusIndex <= 0}
              onClick={() => setFocusIndex((index) => Math.max(0, index - 1))}
            >
              <ArrowLeft size={14} />
            </button>
            <span>
              {focusIndex < 0
                ? `변경 ${targets.length}곳`
                : `${focusIndex + 1} / ${targets.length}`}
            </span>
            <button
              aria-label="다음 변경"
              disabled={!targets.length || focusIndex >= targets.length - 1}
              onClick={() => setFocusIndex((index) => index + 1)}
            >
              <ArrowRight size={14} />
            </button>
            <button
              onClick={() => {
                setFocusIndex(-1);
                fitBounds(allChangesBounds);
              }}
            >
              전체 변경 보기
            </button>
          </div>
        </div>
        {conflicts > 0 && (
          <p className="ai-review-conflict" role="status">
            충돌 {conflicts}개 · 적용하면 겹치는 부분은 AI 결과로 덮어쓰고
            나머지 수정은 유지합니다.
          </p>
        )}
      </header>
      <div
        className="ai-review-world"
        data-review-mode={mode}
        style={{
          transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
        }}
      >
        <svg className="edges" width="1" height="1">
          {edges.map((edge) => {
            const a =
              doc.nodes.find((node) => node.id === edge.from) ||
              before.nodes.find((node) => node.id === edge.from);
            const b =
              doc.nodes.find((node) => node.id === edge.to) ||
              before.nodes.find((node) => node.id === edge.to);
            if (!a || !b) return null;
            const right = b.x + b.w / 2 >= a.x + a.w / 2;
            const start = connectionPoint(a, edge.fromPort ?? right),
              end = connectionPoint(b, edge.toPort ?? !right);
            const length = Math.max(
              45,
              Math.hypot(end.x - start.x, end.y - start.y) / 2,
            );
            const d = `M${start.x} ${start.y} C${start.x + start.dx * length} ${start.y + start.dy * length},${end.x + end.dx * length} ${end.y + end.dy * length},${end.x} ${end.y}`;
            const kind = edgeChanges.get(edge.id);
            return (
              <g
                key={edge.id}
                data-review-edge-id={edge.id}
                data-change={kind}
                opacity={kind === "removed" && mode === "after" ? 0.35 : 1}
              >
                {kind && (
                  <path
                    d={d}
                    fill="none"
                    stroke={colors[kind]}
                    strokeWidth={(edge.strokeWidth ?? 1.5) + 6 / view.zoom}
                    opacity=".3"
                  />
                )}
                <EdgePath edge={edge} d={d} markerId={`ai-board-${edge.id}`} />
              </g>
            );
          })}
        </svg>
        {nodes.map((node) => {
          const kind = nodeChanges.get(node.id),
            removed = kind === "removed" && mode === "after";
          return (
            <div
              key={node.id}
              className={`board-node node-${node.type} ai-review-node`}
              data-review-node-id={node.id}
              inert={!(node.type === "text" && node.variant === "tree")}
              data-change={kind}
              data-removed-ghost={removed || undefined}
              data-auto-fit={node.autoFit}
              style={
                {
                  left: node.x,
                  top: node.y,
                  pointerEvents:
                    node.type === "text" && node.variant === "tree"
                      ? "auto"
                      : undefined,
                  width: node.w / (node.scale ?? 1),
                  height: node.h / (node.scale ?? 1),
                  transform: `translate(${node.w / 2}px,${node.h / 2}px) rotate(${itemRotation(node)}deg) translate(${-node.w / 2}px,${-node.h / 2}px) scale(${node.scale ?? 1})`,
                  transformOrigin: "0 0",
                  background:
                    node.type === "text"
                      ? textBackgroundColor(node)
                      : ["pen", "path", "diamond", "mindmap"].includes(
                            node.type,
                          )
                        ? "transparent"
                        : paintColor(node.color, node.opacity),
                  color:
                    node.type === "text"
                      ? textBackgroundInk(node, doc.background?.color)
                      : node.color === "#243e35" && (node.opacity ?? 1) > 0.6
                        ? "#fff"
                        : undefined,
                  "--node-color": paintColor(node.color, node.opacity),
                  "--item-font": fontFamily(node.font || doc.font),
                  "--item-font-size": `${node.fontSize ?? doc.fontSize ?? 16}px`,
                  "--item-line-height": itemLineHeight(node, doc),
                  "--item-text-align": node.textAlign,
                  "--item-vertical-align":
                    node.verticalAlign === "top"
                      ? "flex-start"
                      : node.verticalAlign === "bottom"
                        ? "flex-end"
                        : node.verticalAlign === "middle"
                          ? "center"
                          : undefined,
                  fontFamily: fontFamily(node.font || doc.font),
                  zIndex: node.type === "frame" ? 0 : undefined,
                  opacity: removed ? 0.3 : undefined,
                } as CSSProperties
              }
            >
              {renderNode(node)}
            </div>
          );
        })}
        {nodes
          .filter((node) => nodeChanges.has(node.id))
          .map((node) => {
            const kind = nodeChanges.get(node.id)!,
              bounds = itemBounds(node);
            return (
              <div
                key={node.id}
                className="ai-review-marker"
                data-kind={kind}
                data-focused={
                  targets[focusIndex]?.key === "node:" + node.id || undefined
                }
                style={{
                  left: bounds.x - 4 / view.zoom,
                  top: bounds.y - 4 / view.zoom,
                  width: bounds.w + 8 / view.zoom,
                  height: bounds.h + 8 / view.zoom,
                  borderWidth: 2 / view.zoom,
                }}
              >
                <span style={{ transform: `scale(${1 / view.zoom})` }}>
                  {labels[kind]}
                  {kind === "removed" && mode === "after" ? " 예정" : ""}
                </span>
              </div>
            );
          })}
      </div>
      <div
        className="ai-review-zoom"
        role="group"
        aria-label="미리보기 확대 축소"
      >
        <button aria-label="미리보기 축소" onClick={() => zoomTo(1 / 1.2)}>
          <Minus size={16} />
        </button>
        <span>{Math.round(view.zoom * 100)}%</span>
        <button aria-label="미리보기 확대" onClick={() => zoomTo(1.2)}>
          <Plus size={16} />
        </button>
        <button
          aria-label="미리보기 전체 보드"
          onClick={() => {
            setFocusIndex(-1);
            fitBounds(selectionBounds([...before.nodes, ...after.nodes]));
          }}
        >
          <Maximize size={16} />
        </button>
      </div>
    </div>
  );
}
