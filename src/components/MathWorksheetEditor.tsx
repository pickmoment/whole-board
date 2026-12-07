import { WorksheetExamplePicker } from "./WorksheetExamplePicker";
import { MathStudyEditor } from "./MathStudyEditor";
import { useLayoutEffect, useMemo } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  createMathWorksheet,
  createEquationWorksheet,
  createQuadraticWorksheet,
  WORKSHEET_LIMITS,
  type MathWorksheet,
} from "../lib/math-worksheet";
import { evaluateMathWorksheet } from "../lib/math-worksheet-evaluation";
import { FormulaInput } from "./FormulaInput";
import { MathWorksheetView } from "./MathWorksheetView";
import { WorksheetVariableExplorer } from "./WorksheetVariableExplorer";
import { WorksheetGraphEditor } from "./WorksheetGraphEditor";
import type { MathEntry } from "../lib/math-catalog";
import { TextareaEditor } from "./TextareaEditor";

type Props = {
  sheet: MathWorksheet;
  onChange: (sheet: MathWorksheet) => void;
  onValidityChange: (valid: boolean) => void;
};
export function MathWorksheetEditor({
  sheet,
  onChange,
  onValidityChange,
}: Props) {
  const evaluation = useMemo(() => evaluateMathWorksheet(sheet), [sheet]);
  const context = useMemo(
    (): MathEntry[] =>
      [
        ...sheet.variables.map((row, i) => ({
          key: row.name,
          kind: "variable" as const,
          label: row.note || "주어진 변수",
          detail: evaluation.variables[i].error
            ? "입력 오류"
            : evaluation.variables[i].value,
          category: "변수",
          example: row.name,
        })),
        ...sheet.steps.map((row, i) => ({
          key: row.name,
          kind: "variable" as const,
          label: row.note || `${i + 1}단계 결과`,
          detail: evaluation.steps[i].error
            ? "입력 오류"
            : evaluation.steps[i].value,
          category: "변수",
          example: row.name,
        })),
      ].filter((entry) => !!entry.key),
    [sheet.variables, sheet.steps, evaluation],
  );
  useLayoutEffect(
    () => onValidityChange(evaluation.valid),
    [evaluation.valid, onValidityChange],
  );
  const patch = (next: Partial<MathWorksheet>) =>
    onChange({ ...sheet, ...next });
  const move = (index: number, direction: number) => {
    const steps = [...sheet.steps],
      target = index + direction;
    [steps[index], steps[target]] = [steps[target], steps[index]];
    patch({ steps });
  };
  return (
    <div className="worksheet-editor">
      <div className="worksheet-compose">
        <div className="worksheet-editor-heading">
          <p>조건과 계산 과정을 작성하면 관련 결과를 다시 계산해요.</p>
          <div className="worksheet-examples">
            <button onClick={() => onChange(createMathWorksheet())}>
              거리 계산 예제
            </button>
            <button onClick={() => onChange(createEquationWorksheet())}>
              방정식 검산 예제
            </button>
            <button onClick={() => onChange(createQuadraticWorksheet())}>
              이차함수 탐구 예제
            </button>
          </div>
        </div>
        <WorksheetExamplePicker onUse={onChange} />
        <label className="worksheet-field">
          제목
          <input
            aria-label="문제 제목"
            value={sheet.title}
            maxLength={200}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label className="worksheet-field">
          문제·조건
          <TextareaEditor
            aria-label="문제와 조건"
            value={sheet.problem}
            maxLength={5000}
            onValueChange={(problem) => patch({ problem })}
            rows={3}
          />
        </label>
        <MathStudyEditor
          sheet={sheet}
          onChange={onChange}
          context={context}
          results={evaluation.studies}
        />
        <section className="worksheet-edit-section" aria-label="변수 편집">
          <div className="worksheet-section-heading">
            <h3>변수표</h3>
            <button
              disabled={sheet.variables.length >= WORKSHEET_LIMITS.variables}
              onClick={() =>
                patch({
                  variables: [
                    ...sheet.variables,
                    {
                      name: `v${sheet.variables.length + 1}`,
                      value: "0",
                      unit: "",
                      note: "",
                    },
                  ],
                })
              }
            >
              <Plus size={13} />
              변수 추가
            </button>
          </div>
          <p className="worksheet-help">
            이름으로 다른 변수와 계산식에서 참조할 수 있어요. 단위는 m/s, kg,
            s처럼 입력하세요.
          </p>
          {sheet.variables.map((row, i) => (
            <div className="worksheet-variable-row" key={i}>
              <label>
                이름
                <input
                  aria-label={`변수 ${i + 1} 이름`}
                  maxLength={64}
                  value={row.name}
                  onChange={(e) =>
                    patch({
                      variables: sheet.variables.map((v, j) =>
                        j === i ? { ...v, name: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <label>
                값·식
                <FormulaInput
                  label={`변수 ${i + 1} 값`}
                  context={context.filter(
                    (entry) =>
                      entry.key !== row.name &&
                      sheet.variables.some((v) => v.name === entry.key),
                  )}
                  maxLength={1000}
                  value={row.value}
                  onChange={(value) =>
                    patch({
                      variables: sheet.variables.map((v, j) =>
                        j === i ? { ...v, value } : v,
                      ),
                    })
                  }
                />
              </label>
              <label>
                단위
                <input
                  aria-label={`변수 ${i + 1} 단위`}
                  maxLength={120}
                  value={row.unit}
                  placeholder="선택"
                  onChange={(e) =>
                    patch({
                      variables: sheet.variables.map((v, j) =>
                        j === i ? { ...v, unit: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <label>
                설명
                <input
                  aria-label={`변수 ${i + 1} 설명`}
                  maxLength={1000}
                  value={row.note}
                  onChange={(e) =>
                    patch({
                      variables: sheet.variables.map((v, j) =>
                        j === i ? { ...v, note: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <button
                className="worksheet-icon-button"
                aria-label={`변수 ${i + 1} 삭제`}
                onClick={() =>
                  patch({
                    variables: sheet.variables.filter((_, j) => j !== i),
                  })
                }
              >
                <Trash2 size={14} />
              </button>
              <WorksheetVariableExplorer
                row={row}
                index={i}
                onChange={(value) =>
                  patch({
                    variables: sheet.variables.map((v, j) =>
                      j === i ? { ...v, ...value } : v,
                    ),
                  })
                }
              />
              {evaluation.variables[i].error && (
                <p className="worksheet-error worksheet-row-message">
                  {evaluation.variables[i].error}
                </p>
              )}
            </div>
          ))}
        </section>
        <section className="worksheet-edit-section" aria-label="풀이 단계 편집">
          <div className="worksheet-section-heading">
            <h3>풀이 과정</h3>
            <button
              disabled={sheet.steps.length >= WORKSHEET_LIMITS.steps}
              onClick={() =>
                patch({
                  steps: [
                    ...sheet.steps,
                    {
                      name: `step${sheet.steps.length + 1}`,
                      expression: "",
                      note: "",
                    },
                  ],
                })
              }
            >
              <Plus size={13} />
              단계 추가
            </button>
          </div>
          <p className="worksheet-help">
            앞 단계의 결과 이름을 다음 식에 사용하세요. 단계별 설명은 직접
            작성합니다.
          </p>
          {sheet.steps.map((row, i) => (
            <div className="worksheet-step-editor" key={i}>
              <div className="worksheet-step-heading">
                <strong>{i + 1}단계</strong>
                <label>
                  결과 이름
                  <input
                    aria-label={`${i + 1}단계 결과 이름`}
                    maxLength={64}
                    value={row.name}
                    onChange={(e) =>
                      patch({
                        steps: sheet.steps.map((s, j) =>
                          j === i ? { ...s, name: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  className="worksheet-icon-button"
                  aria-label={`${i + 1}단계 위로`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  className="worksheet-icon-button"
                  aria-label={`${i + 1}단계 아래로`}
                  disabled={i === sheet.steps.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  className="worksheet-icon-button"
                  aria-label={`${i + 1}단계 삭제`}
                  onClick={() =>
                    patch({ steps: sheet.steps.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <input
                aria-label={`${i + 1}단계 설명`}
                maxLength={1000}
                placeholder="식과 계산에 대한 설명"
                value={row.note}
                onChange={(e) =>
                  patch({
                    steps: sheet.steps.map((s, j) =>
                      j === i ? { ...s, note: e.target.value } : s,
                    ),
                  })
                }
              />
              <FormulaInput
                maxLength={1000}
                label={`${i + 1}단계 계산식`}
                context={context.filter(
                  (entry) =>
                    sheet.variables.some((v) => v.name === entry.key) ||
                    sheet.steps.slice(0, i).some((s) => s.name === entry.key),
                )}
                value={row.expression}
                onChange={(expression) =>
                  patch({
                    steps: sheet.steps.map((s, j) =>
                      j === i ? { ...s, expression } : s,
                    ),
                  })
                }
              />
              <output
                aria-label={`${i + 1}단계 계산 결과`}
                className={
                  evaluation.steps[i].error
                    ? "worksheet-error"
                    : "worksheet-output"
                }
              >
                {evaluation.steps[i].error || evaluation.steps[i].value}
              </output>
            </div>
          ))}
        </section>
        <label className="worksheet-field">
          최종 답의 이름 또는 식
          <FormulaInput
            label="최종 답 계산식"
            context={context}
            value={sheet.answer}
            maxLength={1000}
            placeholder="비워 두면 마지막 단계의 결과"
            onChange={(answer) => patch({ answer })}
          />
        </label>
        <WorksheetGraphEditor
          graphs={sheet.graphs ?? []}
          values={evaluation.graphs}
          context={context}
          onChange={(graphs) => patch({ graphs })}
        />
        <section className="worksheet-edit-section" aria-label="검산 편집">
          <div className="worksheet-section-heading">
            <h3>검산</h3>
            <button
              disabled={sheet.checks.length >= WORKSHEET_LIMITS.checks}
              onClick={() =>
                patch({
                  checks: [...sheet.checks, { left: "", right: "", note: "" }],
                })
              }
            >
              <Plus size={13} />
              검산 추가
            </button>
          </div>
          <p className="worksheet-help">
            두 식의 계산값을 비교합니다. 단위를 변환하고 상대·절대 허용 오차
            10⁻⁹로 비교해요.
          </p>
          {sheet.checks.map((row, i) => (
            <div className="worksheet-check-editor" key={i}>
              <div className="worksheet-check-inputs">
                <FormulaInput
                  label={`검산 ${i + 1} 왼쪽 식`}
                  context={context}
                  maxLength={1000}
                  placeholder="왼쪽 식"
                  value={row.left}
                  onChange={(left) =>
                    patch({
                      checks: sheet.checks.map((c, j) =>
                        j === i ? { ...c, left } : c,
                      ),
                    })
                  }
                />
                <span>=</span>
                <FormulaInput
                  label={`검산 ${i + 1} 오른쪽 식`}
                  context={context}
                  maxLength={1000}
                  placeholder="오른쪽 식"
                  value={row.right}
                  onChange={(right) =>
                    patch({
                      checks: sheet.checks.map((c, j) =>
                        j === i ? { ...c, right } : c,
                      ),
                    })
                  }
                />
                <button
                  className="worksheet-icon-button"
                  aria-label={`검산 ${i + 1} 삭제`}
                  onClick={() =>
                    patch({ checks: sheet.checks.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <input
                aria-label={`검산 ${i + 1} 설명`}
                maxLength={1000}
                placeholder="무엇을 확인하는지 설명"
                value={row.note}
                onChange={(e) =>
                  patch({
                    checks: sheet.checks.map((c, j) =>
                      j === i ? { ...c, note: e.target.value } : c,
                    ),
                  })
                }
              />
            </div>
          ))}
        </section>
        {!evaluation.valid && (
          <p className="worksheet-error" role="status">
            입력 오류를 수정하면 풀이 카드를 저장할 수 있어요.
          </p>
        )}
      </div>
      <section className="worksheet-live-preview" aria-label="풀이 미리보기">
        <div className="worksheet-preview-heading">보드 미리보기</div>
        <MathWorksheetView sheet={sheet} evaluation={evaluation} />
      </section>
    </div>
  );
}
