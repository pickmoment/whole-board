import { DEFAULT_BOARD_FONT_SIZE } from "../lib/board-defaults";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { FontId } from "../lib/fonts";
import { itemLineHeight, typographyControls } from "../lib/typography";
import { FontOptions } from "./FontOptions";
import type { Item, Doc } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import { NumberInput } from "./NumberInput";
import { useDiagramFontSize } from "../hooks/useDiagramFontSize";

type Props = {
  activeNode: Item;
  doc: Doc;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  record: () => void;
  isDataSheet?: boolean;
};
export function TypographyInspector({
  activeNode,
  doc,
  updateNode,
  record,
  isDataSheet = false,
}: Props) {
  const controls = typographyControls(activeNode, isDataSheet);
  const baseSize =
    activeNode.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE;
  const renderedSize = useDiagramFontSize(activeNode, baseSize);
  const automaticSize =
    ["mindmap", "mermaid", "math"].includes(activeNode.type) &&
    activeNode.autoFit !== "both";
  if (!controls) return null;
  const sizeScale = (activeNode.scale ?? 1) * controls.sizeMultiplier;
  return (
    <section
      className="inspector-section inspector-typography"
      aria-label="텍스트 설정"
    >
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
          <span>글꼴</span>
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
        <label>
          <span>
            글자 크기 <small>px{automaticSize ? " · 자동" : ""}</small>
          </span>
          <NumberInput
            aria-label="글자"
            type="number"
            min="2"
            max="300"
            step="0.1"
            readOnly={automaticSize}
            title={
              automaticSize
                ? "영역에 맞춰 자동 계산한 실제 글자 크기입니다. 직접 지정하려면 크기·회전에서 내용에 맞춤을 선택하세요."
                : undefined
            }
            value={Number(
              (automaticSize ? renderedSize : baseSize * sizeScale).toFixed(1),
            )}
            onFocus={automaticSize ? undefined : record}
            onChange={(e) =>
              updateNode(
                activeNode.id,
                {
                  fontSize:
                    Math.max(2, Math.min(300, Number(e.target.value))) /
                    sizeScale,
                },
                false,
              )
            }
          />
        </label>
        <label>
          <span>
            줄 간격 <small>배</small>
          </span>
          {controls.lineHeight ? (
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
          ) : (
            <input
              aria-label="항목 줄 간격"
              type="text"
              value="자동"
              disabled
              title="내용과 다이어그램 배치에 따라 자동으로 조절돼요"
            />
          )}
        </label>
      </div>
      {(controls.horizontal || controls.vertical) && (
        <div className="alignment-controls">
          <div
            className="text-alignment"
            role="group"
            aria-label="텍스트 좌우 정렬"
          >
            <span>가로 정렬</span>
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
                      "triangle",
                      "arrow",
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
            aria-disabled={!controls.vertical}
            title={
              !controls.vertical
                ? "이 항목의 세로 위치는 자동으로 배치돼요"
                : undefined
            }
          >
            <span>세로 정렬</span>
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
                disabled={!controls.vertical}
                aria-pressed={
                  controls.vertical &&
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
      {automaticSize ? (
        <p className="typography-hint">
          영역에 맞춘 실제 글자 크기예요. 직접 지정하려면 크기·회전에서 내용에
          맞춤을 선택하세요.
        </p>
      ) : (
        controls.note && <p className="typography-hint">{controls.note}</p>
      )}
    </section>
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
