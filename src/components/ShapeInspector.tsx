import type { Item } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import {
  arrowHeadLength,
  arrowShaftWidth,
  isBasicShape,
  shapeCornerRadius,
} from "../lib/basic-shapes";
import { NumberInput } from "./NumberInput";

export function ShapeInspector({
  activeNode,
  updateNode,
  record,
}: {
  activeNode: Item;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  record: () => void;
}) {
  if (!isBasicShape(activeNode.type)) return null;
  const scale = activeNode.scale ?? 1;
  return (
    <section
      className="inspector-section inspector-shape"
      aria-label="도형 설정"
    >
      <div className="inspector-section-heading">
        <span>도형</span>
        <button
          aria-label="도형 기본값 사용"
          title="도형 설정 초기화"
          onClick={() =>
            updateNode(activeNode.id, {
              rotateText: undefined,
              cornerRadius: undefined,
              arrowHeadLength: undefined,
              arrowShaftWidth: undefined,
            })
          }
        >
          기본값
        </button>
      </div>
      <label className="shape-text-rotation">
        <input
          type="checkbox"
          aria-label="텍스트 함께 회전"
          checked={activeNode.rotateText !== false}
          onChange={(event) =>
            updateNode(activeNode.id, { rotateText: event.target.checked })
          }
        />
        텍스트 함께 회전
      </label>
      <p className="shape-setting-hint">
        끄면 도형을 돌려도 글자는 수평을 유지합니다.
      </p>
      <div className="shape-settings-grid">
        {activeNode.type !== "ellipse" && (
          <label className="shape-radius-control">
            모서리 라운드 (px)
            <NumberInput
              type="number"
              aria-label="모서리 라운드"
              min="0"
              max={1000 * scale}
              step="1"
              value={Number((shapeCornerRadius(activeNode) * scale).toFixed(1))}
              onFocus={record}
              onChange={(event) => {
                const value = event.target.valueAsNumber;
                if (
                  Number.isFinite(value) &&
                  value >= 0 &&
                  value <= 1000 * scale
                )
                  updateNode(
                    activeNode.id,
                    { cornerRadius: value / scale },
                    false,
                  );
              }}
            />
          </label>
        )}
        {activeNode.type === "arrow" && (
          <>
            <label>
              화살촉 길이 (%)
              <NumberInput
                type="number"
                aria-label="화살촉 길이"
                title="전체 길이에 대한 화살촉의 비율"
                min="10"
                max="80"
                step="1"
                value={Math.round(arrowHeadLength(activeNode) * 100)}
                onFocus={record}
                onChange={(event) => {
                  const value = event.target.valueAsNumber;
                  if (Number.isFinite(value) && value >= 10 && value <= 80)
                    updateNode(
                      activeNode.id,
                      { arrowHeadLength: value / 100 },
                      false,
                    );
                }}
              />
            </label>
            <label>
              몸통 두께 (%)
              <NumberInput
                type="number"
                aria-label="화살표 몸통 두께"
                title="전체 높이에 대한 몸통의 비율"
                min="10"
                max="90"
                step="1"
                value={Math.round(arrowShaftWidth(activeNode) * 100)}
                onFocus={record}
                onChange={(event) => {
                  const value = event.target.valueAsNumber;
                  if (Number.isFinite(value) && value >= 10 && value <= 90)
                    updateNode(
                      activeNode.id,
                      { arrowShaftWidth: value / 100 },
                      false,
                    );
                }}
              />
            </label>
          </>
        )}
      </div>
    </section>
  );
}
