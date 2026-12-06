import { Check, Slash } from "lucide-react";
import { boardPalette as palette } from "../lib/colors";
import { vectorById } from "../lib/vector-assets";
import type { Item } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import { NumberInput } from "./NumberInput";

type Props = {
  activeNode: Item;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  record: () => void;
};
export function AppearanceInspector({ activeNode, updateNode, record }: Props) {
  return (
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
              onClick={() => updateNode(activeNode.id, { fillColor: "none" })}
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
                onClick={() => updateNode(activeNode.id, { fillColor: color })}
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
  );
}
