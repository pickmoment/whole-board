import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { FontId } from "../lib/fonts";
import { itemLineHeight } from "../lib/typography";
import { FontOptions } from "./FontOptions";
import type { Item, Doc } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import { NumberInput } from "./NumberInput";

type Props = {
  activeNode: Item;
  doc: Doc;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  record: () => void;
};
export function TypographyInspector({
  activeNode,
  doc,
  updateNode,
  record,
}: Props) {
  return (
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
          "triangle",
          "arrow",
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
        "triangle",
        "arrow",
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
