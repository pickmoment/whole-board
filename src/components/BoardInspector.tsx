import { ShapeInspector } from "./ShapeInspector";
import { TypographyInspector } from "./TypographyInspector";
import { AppearanceInspector } from "./AppearanceInspector";
import {
  Box,
  Bookmark,
  ChartColumn,
  Copy,
  ListTree,
  Maximize,
  MoveHorizontal,
  MoveVertical,
  Network,
  Pencil,
  RotateCw,
  Scaling,
  Table2,
  Trash2,
  Ungroup,
  X,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import type { createBoardCommands } from "../lib/board-commands";
import type { Doc, Item, Kind } from "../lib/board-types";
import { type ChartSpec } from "../lib/chart";
import type { Bounds } from "../lib/selection-geometry";
import { itemRotation, normalizeAngle } from "../lib/selection-geometry";
import { supportsTextFit } from "../lib/text-fit";
import { EmbedUrlEditor } from "./EmbeddedContent";
import { NumberInput } from "./NumberInput";
import { SheetInspector } from "./SheetInspector";

type Props = {
  bookmarked: boolean;
  toggleBookmark: () => void;
  inspectorRef: React.RefObject<HTMLDivElement | null>;
  inspectorPosition: Bounds | { x: number; y: number; h: number } | null;
  positionKey: string;
  activeNode: Item;
  activeTreeMemo: boolean;
  changeNodeType: (id: string, type: Kind) => void;
  assetDrag: (event: React.DragEvent) => void;
  saveSelectionAsset: () => void;
  duplicate: () => void;
  removeSelected: () => void;
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  setContentEditorId: React.Dispatch<React.SetStateAction<string | null>>;
  activeSheet: ChartSpec | null;
  convertSheet: (node: Item) => void;
  convertMindMap: (node: Item) => void;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  doc: Doc;
  record: () => void;
  fitSelectedText: (mode?: "both" | "height" | "width", ids?: string[]) => void;
  ungroupSelected: () => void;
};

export function BoardInspector({
  bookmarked,
  toggleBookmark,
  inspectorRef,
  inspectorPosition,
  positionKey,
  activeNode,
  activeTreeMemo,
  changeNodeType,
  assetDrag,
  saveSelectionAsset,
  duplicate,
  removeSelected,
  setSelected,
  setEditing,
  setContentEditorId,
  activeSheet,
  convertSheet,
  convertMindMap,
  updateNode,
  doc,
  record,
  fitSelectedText,
  ungroupSelected,
}: Props) {
  const fittedDiagram = ["mindmap", "mermaid", "math"].includes(
    activeNode.type,
  );
  const [pinnedPosition, setPinnedPosition] = useState<{
    key: string;
    position: NonNullable<Props["inspectorPosition"]>;
  } | null>(null);
  const position =
    pinnedPosition?.key === positionKey
      ? pinnedPosition.position
      : inspectorPosition;
  // Property changes can trigger auto-fit and change the item's bounds. Keep
  // the controls still across fields and buttons for this editing session.
  const pinPosition = () => {
    if (position && pinnedPosition?.key !== positionKey)
      setPinnedPosition({ key: positionKey, position });
  };
  useEffect(() => {
    const releasePosition = (event: PointerEvent) => {
      if (!inspectorRef.current?.contains(event.target as Node))
        setPinnedPosition(null);
    };
    document.addEventListener("pointerdown", releasePosition, true);
    return () =>
      document.removeEventListener("pointerdown", releasePosition, true);
  }, [inspectorRef]);
  return (
    <>
      <div
        className="inspector canvas-overlay"
        ref={inspectorRef}
        style={
          position
            ? {
                left: position.x,
                top: position.y,
                right: "auto",
                maxHeight: position.h,
                overflowY: "auto",
              }
            : undefined
        }
        onPointerDownCapture={pinPosition}
        onFocusCapture={pinPosition}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="inspector-header">
          {[
            "text",
            "sticky",
            "rect",
            "ellipse",
            "diamond",
            "triangle",
            "arrow",
          ].includes(activeNode.type) &&
            !activeTreeMemo && (
              <label className="element-type-select">
                유형
                <select
                  aria-label="요소 종류"
                  value={activeNode.type}
                  onChange={(e) =>
                    changeNodeType(activeNode.id, e.target.value as Kind)
                  }
                >
                  <option value="text">텍스트</option>
                  <option value="sticky">스티키 노트</option>
                  <option value="rect">사각형</option>
                  <option value="ellipse">원·타원</option>
                  <option value="diamond">마름모</option>
                  <option value="triangle">삼각형</option>
                  <option value="arrow">화살표</option>
                </select>
              </label>
            )}
          {(![
            "text",
            "sticky",
            "rect",
            "ellipse",
            "diamond",
            "triangle",
            "arrow",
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
                    triangle: "삼각형",
                    arrow: "화살표",
                    icon: "아이콘·이모지",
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
                    flashcard: "암기카드",
                    todo: "할 일",
                    calendar: "캘린더",
                  } as Record<Kind, string>
                )[activeNode.type]
              }
            </strong>
          )}

          <div>
            <button
              title={bookmarked ? "항목 북마크 해제" : "항목 북마크 추가"}
              aria-label={bookmarked ? "항목 북마크 해제" : "항목 북마크 추가"}
              aria-pressed={bookmarked}
              data-bookmark-trigger
              onClick={toggleBookmark}
            >
              <Bookmark size={14} fill={bookmarked ? "currentColor" : "none"} />
            </button>
            <button
              title="선택 항목을 내 보관함에 저장"
              aria-label="선택 항목을 내 보관함에 저장"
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
        {!["pen", "path", "image", "embed"].includes(activeNode.type) && (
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
                  activeSheet.type === "table" ? "차트로 전환" : "시트로 전환"
                }
                aria-label={
                  activeSheet.type === "table" ? "차트로 전환" : "시트로 전환"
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
            {["text", "sticky", "mindmap"].includes(activeNode.type) && (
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
          <TypographyInspector
            isDataSheet={activeSheet?.type === "table"}
            activeNode={activeNode}
            doc={doc}
            updateNode={updateNode}
            record={record}
          />
        )}
        <ShapeInspector
          activeNode={activeNode}
          updateNode={updateNode}
          record={record}
        />
        <AppearanceInspector
          activeNode={activeNode}
          updateNode={updateNode}
          record={record}
        />
        <section className="inspector-section inspector-geometry">
          <div className="inspector-section-heading">
            <span>크기 · 회전</span>
            <div className="inspector-geometry-tools">
              {supportsTextFit(activeNode) && (
                <div
                  className="auto-fit-control"
                  role="group"
                  aria-label={
                    fittedDiagram
                      ? `${activeNode.type === "mindmap" ? "마인드맵" : activeNode.type === "math" ? "수식" : "Mermaid"} 크기 조절 방식`
                      : "내용 자동 맞춤"
                  }
                >
                  <div className="auto-fit-buttons">
                    {fittedDiagram && (
                      <button
                        aria-label="영역에 맞춤"
                        aria-pressed={!activeNode.autoFit}
                        title="영역에 맞춤 · 영역 크기를 유지하고 내용을 자동 확대·축소"
                        onClick={() =>
                          updateNode(activeNode.id, { autoFit: undefined })
                        }
                      >
                        <Scaling size={14} />
                      </button>
                    )}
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
                        aria-label={
                          fittedDiagram && mode === "both"
                            ? "내용에 맞춤"
                            : `${label} 맞춤`
                        }
                        aria-pressed={activeNode.autoFit === mode}
                        title={
                          fittedDiagram && mode === "both"
                            ? "내용에 맞춤 · 지정한 글자 크기를 유지하고 내용에 따라 영역 조절"
                            : `${hint} · 다시 누르면 해제`
                        }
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
                onClick={() => updateNode(activeNode.id, { rotation: 0 })}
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
                        w: Math.max(40, Math.min(2000, Number(e.target.value))),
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
                        h: Math.max(30, Math.min(2000, Number(e.target.value))),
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
                        rotation: normalizeAngle(Number(e.target.value)),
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
          <button className="fit-content-button" onClick={ungroupSelected}>
            <Ungroup size={14} />
            그룹 해제
          </button>
        )}
        <p className="inspector-hint">더블클릭하여 바로 편집할 수 있어요.</p>
      </div>
    </>
  );
}
