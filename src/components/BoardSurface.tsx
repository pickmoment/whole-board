import { TextareaEditor } from "./TextareaEditor";
import { DEFAULT_BOARD_FONT_SIZE } from "../lib/board-defaults";
import { Group, RotateCw, Sparkles } from "lucide-react";
import React, { useCallback } from "react";
import type { createBoardCommands } from "../lib/board-commands";
import {
  createBoardIndex,
  edgeZIndex,
  isItemEditable,
  isItemVisible,
  itemLayer,
  layerOpacity,
  orderedLayerItems,
} from "../lib/board-layers";
import { boardItemStyle, edgeGeometry } from "../lib/board-rendering";
import type { Doc, Edge, Item, View } from "../lib/board-types";
import { paintColor } from "../lib/colors";
import type { DrawingStyle } from "../lib/drawing-presets";
import type { EdgeStyle } from "../lib/editor-types";
import {
  resizeCornerCursor,
  resizeCorners,
  type BoardDrag,
  type Tool,
} from "../lib/editor-types";
import type { Bounds, Port } from "../lib/selection-geometry";
import {
  connectionPoint,
  connectionPortPosition,
  itemRotation,
} from "../lib/selection-geometry";
import { itemLineHeight } from "../lib/typography";
import type { PathAnchor } from "../lib/vector-path";
import { pathData, pathPointToWorld } from "../lib/vector-path";
import { ArrowMarker } from "./ArrowMarker";
import { NodeContent } from "./BoardNodeContent";
import { EdgePath } from "./EdgePath";
import { toggleMarkdownTask } from "./MarkdownText";
import { PathHandles } from "./PathHandles";
import { RichTextEditor } from "./RichText";

type Props = {
  sceneTransition: boolean;
  view: View;
  edgeStyle: EdgeStyle;
  tool: Tool;
  connectFrom: string | null;
  connectionPreview: { x: number; y: number } | null;
  docIndex: ReturnType<typeof createBoardIndex>;
  doc: Doc;
  connectionTarget: { id: string; port: Port } | null;
  connectFromPort: Port | undefined;
  activeEdge: Edge | undefined;
  presentation: boolean;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  setEdgeSelection: React.Dispatch<
    React.SetStateAction<{ id: string; x: number; y: number } | null>
  >;
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  linkModifier: boolean;
  selected: string[];
  pointerDown: (e: React.PointerEvent, id?: string) => void;
  suppressDoubleClick: React.RefObject<boolean>;
  spaceRef: React.RefObject<boolean>;
  expandEditableSelection: (nodes: Item[], ids: string[]) => string[];
  docRef: React.RefObject<Doc>;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  record: () => void;
  commit: ReturnType<typeof createBoardCommands>["commit"];
  drag: React.RefObject<BoardDrag | null>;
  editing: string | null;
  chooseConnectionPoint: (id: string, port?: Port) => void;
  setConnectionPreview: React.Dispatch<
    React.SetStateAction<{ x: number; y: number } | null>
  >;
  setConnectionTarget: React.Dispatch<
    React.SetStateAction<{ id: string; port: Port } | null>
  >;
  pathDraft: PathAnchor[];
  drawingStyle: DrawingStyle;
  completePath: (closed?: boolean) => void;
  activeNode: Item | null | undefined;
  groupBounds: Bounds | null;
  isSingleGroup: boolean;
  selectedItems: Item[];
  toWorld: (e: React.PointerEvent | React.MouseEvent) => {
    x: number;
    y: number;
  };
  sceneRegion: Bounds | null;
  marquee: { x: number; y: number; w: number; h: number } | null;
  center: () => { x: number; y: number };
};

export function BoardSurface({
  sceneTransition,
  view,
  edgeStyle,
  tool,
  connectFrom,
  connectionPreview,
  docIndex,
  doc,
  connectionTarget,
  connectFromPort,
  activeEdge,
  presentation,
  canvasRef,
  setEdgeSelection,
  setSelected,
  setEditing,
  setTool,
  linkModifier,
  selected,
  pointerDown,
  suppressDoubleClick,
  spaceRef,
  expandEditableSelection,
  docRef,
  updateNode,
  record,
  commit,
  drag,
  editing,
  chooseConnectionPoint,
  setConnectionPreview,
  setConnectionTarget,
  pathDraft,
  drawingStyle,
  completePath,
  activeNode,
  groupBounds,
  isSingleGroup,
  selectedItems,
  toWorld,
  sceneRegion,
  marquee,
  center,
}: Props) {
  const changeSheet = useCallback(
    (id: string, text: string, history = true) =>
      updateNode(id, { text }, history),
    [updateNode],
  );
  const changeTree = useCallback(
    (id: string, text: string) => updateNode(id, { text }, false),
    [updateNode],
  );
  const startTreeEdit = useCallback(() => {
    record();
    setTool("select");
  }, [record, setTool]);
  const toggleTask = useCallback(
    (id: string, offset: number, checked: boolean) => {
      const original = docRef.current.nodes.find((item) => item.id === id);
      if (!original) return;
      const text = toggleMarkdownTask(original.text, offset, checked);
      if (text !== original.text) updateNode(id, { text });
    },
    [docRef, updateNode],
  );
  return (
    <>
      <div
        className={"world" + (sceneTransition ? " scene-transition" : "")}
        style={{
          transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
        }}
      >
        <svg className="edges" width="1" height="1" style={{ zIndex: 500 }}>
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
              const n = docIndex.nodesById.get(connectFrom);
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
                length = Math.max(45, Math.hypot(q.x - p.x, q.y - p.y) / 2);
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
          const a = docIndex.nodesById.get(e.from),
            b = docIndex.nodesById.get(e.to);
          if (
            !a ||
            !b ||
            !isItemVisible(doc, a, docIndex) ||
            !isItemVisible(doc, b, docIndex)
          )
            return null;
          const editable =
            isItemEditable(doc, a, docIndex) &&
            isItemEditable(doc, b, docIndex);
          const { path, label } = edgeGeometry(e, a, b);
          return (
            <svg
              className="edges"
              width="1"
              height="1"
              key={e.id}
              data-edge-id={e.id}
              style={{ zIndex: edgeZIndex(doc, a, b, docIndex) }}
            >
              <EdgePath
                edge={e}
                labelPosition={label}
                labelBackground={doc.background?.color}
                onLabelChange={
                  !presentation && editable
                    ? (text) => {
                        commit((current) => ({
                          ...current,
                          edges: current.edges.map((edge) =>
                            edge.id === e.id ? { ...edge, text } : edge,
                          ),
                        }));
                      }
                    : undefined
                }
                markerId={`edge-arrow-${e.id}`}
                opacity={Math.min(
                  layerOpacity(doc, a, docIndex),
                  layerOpacity(doc, b, docIndex),
                )}
                selected={activeEdge?.id === e.id}
                d={path}
                onPointerDown={
                  presentation
                    ? undefined
                    : (ev) => {
                        ev.stopPropagation();
                        if (presentation || !editable || ev.button !== 0)
                          return;
                        const box = canvasRef.current!.getBoundingClientRect();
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
        {orderedLayerItems(doc, docIndex)
          .filter((n) => isItemVisible(doc, n, docIndex))
          .map((n) => (
            <div
              id={"node-" + n.id}
              data-auto-fit={n.autoFit}
              data-layer-id={itemLayer(doc, n).id}
              inert={
                !linkModifier &&
                (presentation
                  ? ![
                      "canvas",
                      "embed",
                      "flashcard",
                      "math",
                      "calendar",
                    ].includes(n.type)
                  : !isItemEditable(doc, n, docIndex))
              }
              key={n.id}
              className={`board-node node-${n.type} ${selected.includes(n.id) && !presentation ? "node-selected" : ""} ${connectFrom === n.id ? "connect-source" : ""}`}
              style={
                {
                  ...boardItemStyle(doc, n, undefined, docIndex),
                  pointerEvents: linkModifier
                    ? "auto"
                    : presentation
                      ? [
                          "canvas",
                          "embed",
                          "flashcard",
                          "math",
                          "calendar",
                        ].includes(n.type)
                        ? "auto"
                        : "none"
                      : isItemEditable(doc, n, docIndex)
                        ? undefined
                        : "none",
                } as React.CSSProperties
              }
              onPointerDown={(e) => pointerDown(e, n.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (
                  presentation ||
                  !isItemEditable(doc, n, docIndex) ||
                  suppressDoubleClick.current ||
                  spaceRef.current ||
                  ["hand", "connect", "pen", "path"].includes(tool) ||
                  (e.target as Element).closest(
                    "textarea,button,.resize-handle",
                  )
                )
                  return;
                if (
                  ![
                    "icon",
                    "pen",
                    "path",
                    "image",
                    "embed",
                    "todo",
                    "calendar",
                  ].includes(n.type)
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
                presentation={presentation}
                onSheetChange={
                  !presentation && isItemEditable(doc, n, docIndex)
                    ? changeSheet
                    : undefined
                }
                defaultFont={doc.font}
                defaultFontSize={doc.fontSize}
                boardColor={doc.background?.color}
                onTreeEditStart={startTreeEdit}
                onTreeChange={changeTree}
                onTaskToggle={toggleTask}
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
                        cursor: resizeCornerCursor(corner, itemRotation(n)),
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
                  "triangle",
                  "arrow",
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
                  <TextareaEditor
                    className="inline-editor"
                    aria-label="Markdown 텍스트 편집"
                    title="Markdown 원문 편집 · ⌘/Ctrl + Enter로 완료"
                    spellCheck={false}
                    autoFocus
                    value={n.text}
                    style={{
                      fontSize:
                        n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE,
                      lineHeight: itemLineHeight(n, doc),
                    }}
                    onFocus={(e) => {
                      record();
                      e.target.select();
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onValueChange={(text) => updateNode(n.id, { text }, false)}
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
                        ["위쪽", "오른쪽", "아래쪽", "왼쪽"][index] + " 연결점"
                      }
                      title={
                        ["위쪽", "오른쪽", "아래쪽", "왼쪽"][index] + " 연결점"
                      }
                      data-node-id={n.id}
                      data-connection-port={port}
                      style={{
                        left: `${connectionPortPosition(n, port).x * 100}%`,
                        top: `${connectionPortPosition(n, port).y * 100}%`,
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
                        if (e.detail === 0) chooseConnectionPoint(n.id, port);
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
                stroke={paintColor(drawingStyle.color, drawingStyle.opacity)}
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
            className={"group-selection " + (isSingleGroup ? "is-group" : "")}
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
            const single = selectedItems.length === 1 ? selectedItems[0] : null;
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
          </div>
        )}
      </div>
    </>
  );
}
