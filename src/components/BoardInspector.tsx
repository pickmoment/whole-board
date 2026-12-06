import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Box,
  Bookmark,
  ChartColumn,
  Check,
  Copy,
  ListTree,
  Maximize,
  MoveHorizontal,
  MoveVertical,
  Network,
  Pencil,
  RotateCw,
  Slash,
  Table2,
  Trash2,
  Ungroup,
  X,
} from "lucide-react";
import React from "react";
import type { createBoardCommands } from "../lib/board-commands";
import type { Doc, Item, Kind } from "../lib/board-types";
import { type ChartSpec } from "../lib/chart";
import { boardPalette as palette } from "../lib/colors";
import type { FontId } from "../lib/fonts";
import type { Bounds } from "../lib/selection-geometry";
import { itemRotation, normalizeAngle } from "../lib/selection-geometry";
import { supportsTextFit } from "../lib/text-fit";
import { itemLineHeight } from "../lib/typography";
import { vectorById } from "../lib/vector-assets";
import { EmbedUrlEditor } from "./EmbeddedContent";
import { FontOptions } from "./FontOptions";
import { NumberInput } from "./NumberInput";
import { SheetInspector } from "./SheetInspector";

type Props = {
  bookmarked: boolean;
  toggleBookmark: () => void;
  inspectorRef: React.RefObject<HTMLDivElement | null>;
  inspectorPosition: Bounds | { x: number; y: number; h: number } | null;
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
  return (
    <>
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
                    changeNodeType(activeNode.id, e.target.value as Kind)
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
          {(!["text", "sticky", "rect", "ellipse", "diamond"].includes(
            activeNode.type,
          ) ||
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
              title={bookmarked ? "항목 북마크 해제" : "항목 북마크 추가"}
              aria-label={bookmarked ? "항목 북마크 해제" : "항목 북마크 추가"}
              aria-pressed={bookmarked}
              data-bookmark-trigger
              onClick={toggleBookmark}
            >
              <Bookmark size={14} fill={bookmarked ? "currentColor" : "none"} />
            </button>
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
                      font: (e.target.value || undefined) as FontId | undefined,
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
                            Math.max(2, Math.min(300, Number(e.target.value))) /
                            (activeNode.scale ?? 1),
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
                          (["rect", "ellipse", "diamond", "icon"].includes(
                            activeNode.type,
                          )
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
                          (["text", "sticky", "frame"].includes(activeNode.type)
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
              <label className="field-label">
                {activeNode.type === "path" ? "선 색" : "색상"}
              </label>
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
          {activeNode.type === "path" && (
            <>
              <label className="field-label">면 색</label>
              <div
                className="color-palette path-fill-palette"
                role="group"
                aria-label="패스 면 색상"
              >
                <button
                  title="채우기 없음"
                  aria-label="패스 채우기 없음"
                  aria-pressed={
                    !activeNode.fillColor || activeNode.fillColor === "none"
                  }
                  className={
                    !activeNode.fillColor || activeNode.fillColor === "none"
                      ? "chosen"
                      : ""
                  }
                  onClick={() =>
                    updateNode(activeNode.id, { fillColor: "none" })
                  }
                >
                  <Slash size={13} />
                </button>
                {palette.map((color) => (
                  <button
                    key={color}
                    style={{ background: color }}
                    title={`면 색상 ${color}`}
                    aria-label={`패스 면 색상 ${color}`}
                    aria-pressed={activeNode.fillColor === color}
                    className={activeNode.fillColor === color ? "chosen" : ""}
                    onClick={() =>
                      updateNode(activeNode.id, { fillColor: color })
                    }
                  >
                    {activeNode.fillColor === color && <Check size={13} />}
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="패스 사용자 지정 면 색상"
                  title="사용자 지정 면 색상"
                  value={
                    /^#[a-f\d]{6}$/i.test(activeNode.fillColor || "")
                      ? activeNode.fillColor
                      : "#e1ebdd"
                  }
                  onFocus={record}
                  onChange={(event) =>
                    updateNode(
                      activeNode.id,
                      { fillColor: event.target.value },
                      false,
                    )
                  }
                />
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
            <output>{Math.round((activeNode.opacity ?? 1) * 100)}%</output>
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
