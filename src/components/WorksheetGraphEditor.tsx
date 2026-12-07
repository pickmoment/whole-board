import { Plus, Trash2 } from "lucide-react";
import {
  createWorksheetGraph,
  WORKSHEET_LIMITS,
  type WorksheetGraph,
} from "../lib/math-worksheet";
import type { MathEntry } from "../lib/math-catalog";
import type { WorksheetGraphValue } from "../lib/math-worksheet-graph";
import { FormulaInput } from "./FormulaInput";

type Props = {
  graphs: WorksheetGraph[];
  values: WorksheetGraphValue[];
  context: MathEntry[];
  onChange: (graphs: WorksheetGraph[]) => void;
};
export function WorksheetGraphEditor({
  graphs,
  values,
  context,
  onChange,
}: Props) {
  const patch = (index: number, value: Partial<WorksheetGraph>) =>
    onChange(graphs.map((g, i) => (i === index ? { ...g, ...value } : g)));
  return (
    <section className="worksheet-edit-section" aria-label="함수 그래프 편집">
      <div className="worksheet-section-heading">
        <h3>함수 그래프</h3>
        <button
          disabled={graphs.length >= WORKSHEET_LIMITS.graphs}
          onClick={() => onChange([...graphs, createWorksheetGraph()])}
        >
          <Plus size={13} />
          그래프 추가
        </button>
      </div>
      <p className="worksheet-help">
        변수와 풀이 결과를 식에 사용할 수 있어요. 가로축 변수만 범위 안에서
        바뀌며, 나머지는 현재 계산값을 유지해요. 세로축은 자동 맞춤 또는 고정
        범위를 선택하세요.
      </p>
      {graphs.map((graph, i) => {
        const prefix = `그래프 ${i + 1}`;
        const axisContext: MathEntry = {
          key: graph.variable,
          kind: "variable",
          label: "가로축 변수",
          detail: "범위에 따라 변화",
          category: "변수",
          example: graph.variable,
        };
        const pointX = values[i]?.pointX;
        const validRange =
          Number.isFinite(graph.min) &&
          Number.isFinite(graph.max) &&
          graph.min < graph.max;
        return (
          <div key={i} className="worksheet-graph-editor">
            <div className="worksheet-section-heading">
              <strong>{i + 1}번 그래프</strong>
              <button
                className="worksheet-icon-button"
                aria-label={`${prefix} 삭제`}
                onClick={() => onChange(graphs.filter((_, j) => j !== i))}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <label className="worksheet-field">
              제목
              <input
                aria-label={`${prefix} 제목`}
                maxLength={200}
                value={graph.title}
                onChange={(e) => patch(i, { title: e.target.value })}
              />
            </label>
            <label className="worksheet-field">
              함수식 · y =
              <FormulaInput
                label={`${prefix} 함수식`}
                maxLength={1000}
                value={graph.expression}
                context={[
                  axisContext,
                  ...context.filter((c) => c.key !== graph.variable),
                ]}
                onChange={(expression) => patch(i, { expression })}
                placeholder="예: a * x^2, v * x"
              />
            </label>
            <div className="worksheet-graph-fields">
              <label className="worksheet-field">
                가로축 변수
                <input
                  aria-label={`${prefix} 가로축 변수`}
                  maxLength={64}
                  value={graph.variable}
                  onChange={(e) => patch(i, { variable: e.target.value })}
                />
              </label>
              <label className="worksheet-field">
                최솟값
                <input
                  type="number"
                  step="any"
                  aria-label={`${prefix} 최솟값`}
                  value={Number.isFinite(graph.min) ? graph.min : ""}
                  onChange={(e) => patch(i, { min: e.target.valueAsNumber })}
                />
              </label>
              <label className="worksheet-field">
                최댓값
                <input
                  type="number"
                  step="any"
                  aria-label={`${prefix} 최댓값`}
                  value={Number.isFinite(graph.max) ? graph.max : ""}
                  onChange={(e) => patch(i, { max: e.target.valueAsNumber })}
                />
              </label>
              <label className="worksheet-field">
                가로축 단위
                <input
                  aria-label={`${prefix} 가로축 단위`}
                  maxLength={120}
                  placeholder="선택 · s"
                  value={graph.xUnit}
                  onChange={(e) => patch(i, { xUnit: e.target.value })}
                />
              </label>
              <label className="worksheet-field">
                세로축 단위
                <input
                  aria-label={`${prefix} 세로축 단위`}
                  maxLength={120}
                  placeholder="자동 · m"
                  value={graph.yUnit}
                  onChange={(e) => patch(i, { yUnit: e.target.value })}
                />
              </label>
            </div>
            <div className="worksheet-y-range">
              <label>
                <input
                  type="checkbox"
                  aria-label={`${prefix} 세로축 범위 고정`}
                  checked={graph.yMin !== undefined}
                  onChange={(e) =>
                    patch(
                      i,
                      e.target.checked
                        ? {
                            yMin: values[i]?.yMin ?? -5,
                            yMax: values[i]?.yMax ?? 5,
                          }
                        : { yMin: undefined, yMax: undefined },
                    )
                  }
                />
                세로축 범위 고정
              </label>
              {graph.yMin !== undefined && (
                <div className="worksheet-graph-fields">
                  <label className="worksheet-field">
                    세로 최솟값
                    <input
                      type="number"
                      step="any"
                      aria-label={`${prefix} 세로 최솟값`}
                      value={Number.isFinite(graph.yMin) ? graph.yMin : ""}
                      onChange={(e) =>
                        patch(i, { yMin: e.target.valueAsNumber })
                      }
                    />
                  </label>
                  <label className="worksheet-field">
                    세로 최댓값
                    <input
                      type="number"
                      step="any"
                      aria-label={`${prefix} 세로 최댓값`}
                      value={Number.isFinite(graph.yMax) ? graph.yMax : ""}
                      onChange={(e) =>
                        patch(i, { yMax: e.target.valueAsNumber })
                      }
                    />
                  </label>
                </div>
              )}
            </div>
            <label className="worksheet-field">
              확인할 가로축 값 · 변수 또는 식
              <FormulaInput
                label={`${prefix} 확인할 값`}
                maxLength={1000}
                value={graph.point}
                context={context}
                placeholder="선택 · t, 3, pi / 2"
                onChange={(point) => patch(i, { point })}
              />
            </label>
            {validRange && (
              <label className="worksheet-field">
                지점을 움직이며 값 확인
                <input
                  type="range"
                  aria-label={`${prefix} 지점 탐색`}
                  min={graph.min}
                  max={graph.max}
                  step={(graph.max - graph.min) / 200}
                  value={Math.min(
                    graph.max,
                    Math.max(graph.min, pointX ?? graph.min),
                  )}
                  onChange={(e) => patch(i, { point: e.target.value })}
                />
              </label>
            )}
            {values[i]?.error && (
              <p className="worksheet-error" role="status">
                {values[i].error}
              </p>
            )}
            {values[i]?.pointError && (
              <p className="worksheet-error" role="status">
                지점 확인: {values[i].pointError}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
