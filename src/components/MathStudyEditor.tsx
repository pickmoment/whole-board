import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  createMathStudy,
  STUDY_KINDS,
  STUDY_LABELS,
  STUDY_HELP,
  STUDY_OPERATIONS,
  type MathStudy,
  type StudyKind,
} from "../lib/math-study-types";
import { WORKSHEET_LIMITS, type MathWorksheet } from "../lib/math-worksheet";
import type { MathEntry } from "../lib/math-catalog";
import type { StudyResult } from "../lib/math-study";
import { FormulaInput } from "./FormulaInput";

function example(tool: MathStudy): MathStudy {
  const base = { ...createMathStudy(tool.kind), operation: tool.operation };
  if (tool.kind === "algebra")
    base.expression =
      tool.operation === "expand"
        ? "(x + 1)^3"
        : tool.operation === "factor"
          ? "x^2 - 5*x + 6"
          : tool.operation === "simplify"
            ? "2*x + 3*x"
            : "1/3 + 1/6";
  if (tool.kind === "calculus" && tool.operation === "integral") {
    base.min = 0;
    base.max = 2;
  }
  if (tool.kind === "statistics" && tool.operation === "binomial") {
    base.expression = "10";
    base.secondary = "0.5";
    base.point = "3";
  }
  return base;
}
export function MathStudyEditor({
  sheet,
  onChange,
  context,
  results,
}: {
  sheet: MathWorksheet;
  onChange: (sheet: MathWorksheet) => void;
  context: MathEntry[];
  results: StudyResult[];
}) {
  const [kind, setKind] = useState<StudyKind>("algebra");
  const tools = sheet.studies ?? [];
  const patch = (index: number, value: Partial<MathStudy>) =>
    onChange({
      ...sheet,
      studies: tools.map((t, i) => (i === index ? { ...t, ...value } : t)),
    });
  return (
    <section
      className="worksheet-edit-section math-study-editor"
      aria-label="수학 학습 도구 편집"
    >
      <div className="worksheet-section-heading">
        <h3>수학 학습 도구</h3>
        <span>
          {tools.length}/{WORKSHEET_LIMITS.studies}
        </span>
      </div>
      <p className="worksheet-help">
        수와 식부터 미적분·통계까지 확장해 보세요. 변수표의 값을 참조하며 결과는
        풀이 카드에 표시됩니다. 도구끼리의 결과 참조는 지원하지 않아요.
      </p>
      <div className="study-add-controls">
        <select
          aria-label="추가할 수학 학습 영역"
          value={kind}
          onChange={(e) => setKind(e.target.value as StudyKind)}
        >
          {STUDY_KINDS.map((k) => (
            <option key={k} value={k}>
              {STUDY_LABELS[k]}
            </option>
          ))}
        </select>
        <button
          disabled={tools.length >= WORKSHEET_LIMITS.studies}
          onClick={() =>
            onChange({ ...sheet, studies: [...tools, createMathStudy(kind)] })
          }
        >
          <Plus size={13} />
          도구 추가
        </button>
        <button
          onClick={() =>
            onChange({
              kind: "math-worksheet",
              version: 1,
              title: `${STUDY_LABELS[kind]} 탐구`,
              problem: "식을 바꾸고 결과와 근거를 확인하세요.",
              variables: [],
              steps: [],
              checks: [],
              answer: "",
              studies: [createMathStudy(kind)],
            })
          }
        >
          이 영역의 새 예제
        </button>
      </div>
      {tools.map((tool, i) => {
        const prefix = `수학 도구 ${i + 1}`;
        const binomial =
          tool.kind === "statistics" && tool.operation === "binomial";
        return (
          <div key={i} className="study-tool-fields">
            <div className="worksheet-section-heading">
              <strong>
                {i + 1}. {STUDY_LABELS[tool.kind]}
              </strong>
              <div>
                <button onClick={() => patch(i, example(tool))}>
                  예제 불러오기
                </button>
                <button
                  className="worksheet-icon-button"
                  aria-label={`${prefix} 삭제`}
                  onClick={() =>
                    onChange({
                      ...sheet,
                      studies: tools.filter((_, j) => j !== i),
                    })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            <p className="worksheet-help">{STUDY_HELP[tool.kind]}</p>
            <label className="worksheet-field">
              기능
              <select
                aria-label={`${prefix} 기능`}
                value={tool.operation}
                onChange={(e) => patch(i, { operation: e.target.value })}
              >
                {STUDY_OPERATIONS[tool.kind].map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label className="worksheet-field">
              {tool.kind === "system"
                ? "계수 행렬"
                : binomial
                  ? "시행 횟수 n"
                  : tool.kind === "statistics"
                    ? "자료 배열"
                    : "식"}
              <FormulaInput
                label={`${prefix} 식`}
                value={tool.expression}
                maxLength={1000}
                context={context}
                onChange={(expression) => patch(i, { expression })}
              />
            </label>
            {(["system", "functions"].includes(tool.kind) || binomial) && (
              <label className="worksheet-field">
                {tool.kind === "system"
                  ? "우변 벡터"
                  : binomial
                    ? "성공 확률 p"
                    : "비교할 함수 g(x) · 선택"}
                <FormulaInput
                  label={`${prefix} 두 번째 식`}
                  value={tool.secondary}
                  maxLength={1000}
                  context={context}
                  onChange={(secondary) => patch(i, { secondary })}
                />
              </label>
            )}
            {!["system", "linear", "statistics"].includes(tool.kind) && (
              <label className="worksheet-field">
                미지수·가로축 변수
                <input
                  aria-label={`${prefix} 변수`}
                  value={tool.variable}
                  maxLength={64}
                  onChange={(e) => patch(i, { variable: e.target.value })}
                />
              </label>
            )}
            {["equation", "functions", "calculus"].includes(tool.kind) && (
              <div className="worksheet-graph-fields">
                {(["min", "max"] as const).map((key) => (
                  <label key={key} className="worksheet-field">
                    {key === "min" ? "구간 시작" : "구간 끝"}
                    <input
                      type="number"
                      step="any"
                      aria-label={`${prefix} ${key === "min" ? "구간 시작" : "구간 끝"}`}
                      value={Number.isFinite(tool[key]) ? tool[key] : ""}
                      onChange={(e) =>
                        patch(i, { [key]: e.target.valueAsNumber })
                      }
                    />
                  </label>
                ))}
              </div>
            )}
            {(["equation", "functions", "calculus"].includes(tool.kind) ||
              binomial) && (
              <label className="worksheet-field">
                {binomial ? "성공 횟수 k" : "확인할 지점"}
                <FormulaInput
                  label={`${prefix} 확인할 값`}
                  value={tool.point}
                  maxLength={1000}
                  context={context}
                  onChange={(point) => patch(i, { point })}
                />
              </label>
            )}
            {results[i]?.error && (
              <p className="worksheet-error" role="status">
                {results[i].error}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
