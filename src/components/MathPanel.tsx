import { useRef } from "react";
import {
  evaluateCalculation,
  CALCULATION_LIMIT,
} from "../lib/math-calculation";
import type { MathEntry } from "../lib/math-catalog";
import { MathValue } from "./MathValue";
import { BookOpen, Check, Plus, Sigma, Trash2 } from "lucide-react";
import { isGraphExpression } from "../lib/math-catalog";
import { FormulaInput, MathReference } from "./FormulaInput";
import { Graph, MathResult } from "./MathContent";

export function MathPanel({
  mathInput,
  setMathInput,
  onAdd,
  editing = false,
}: {
  mathInput: string;
  editing?: boolean;
  setMathInput: (value: string) => void;
  onAdd: (type: "graph" | "math", text: string) => void;
}) {
  const activeLine = useRef(0);
  const lines = mathInput.split(/\r?\n/);
  const multiline = lines.length > 1;
  const graph = isGraphExpression(mathInput);
  const results = evaluateCalculation(mathInput);
  const focusLine = (index: number) =>
    requestAnimationFrame(() => {
      document
        .getElementById(index === 0 ? "math-input" : `math-input-${index}`)
        ?.focus();
    });
  const updateLines = (next: string[]) => setMathInput(next.join("\n"));
  const replaceLine = (value: string) => {
    const next = [...lines];
    next[Math.min(activeLine.current, lines.length - 1)] = value;
    updateLines(next);
  };
  const addLine = (index: number) => {
    if (lines.length >= CALCULATION_LIMIT || graph) return;
    const next = [...lines];
    next.splice(index + 1, 0, "");
    updateLines(next);
    focusLine(index + 1);
  };
  const previousResult: MathEntry[] = [
    {
      key: "ans",
      kind: "variable",
      label: "이전 줄의 결과",
      category: "계산",
      detail: "예: sqrt(ans), ans * 2",
      example: "ans * 2",
    },
  ];
  return (
    <>
      <div className="math-compose">
        <p className="panel-description">
          한 줄씩 계산하고, 이전 결과에 이어서 풀어 보세요.
        </p>
        <label className="field-label" htmlFor="math-input">
          수식 또는 함수
        </label>
        <div className="calculation-inputs">
          {lines.map((line, index) => (
            <div className="calculation-input-row" key={index}>
              {multiline && (
                <span className="calculation-line-number">{index + 1}</span>
              )}
              <div className="calculation-line-body">
                <FormulaInput
                  autoFocus={index === 0}
                  id={index === 0 ? "math-input" : `math-input-${index}`}
                  label={index === 0 ? "수식 또는 함수" : `계산 ${index + 1}줄`}
                  value={line}
                  maxLength={2000}
                  context={index > 0 ? previousResult : undefined}
                  placeholder={
                    index > 0 ? "예: + 50, / 5, sqrt(ans)" : undefined
                  }
                  onFocus={() => {
                    activeLine.current = index;
                  }}
                  onChange={(value) => {
                    const next = [...lines];
                    next[index] = value;
                    updateLines(next);
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.ctrlKey &&
                      !event.metaKey
                    ) {
                      event.preventDefault();
                      addLine(index);
                    }
                  }}
                  onPaste={(event) => {
                    const pasted = event.clipboardData.getData("text/plain");
                    if (!/[\r\n]/.test(pasted)) return;
                    event.preventDefault();
                    const input = event.currentTarget;
                    const inserted = (
                      line.slice(0, input.selectionStart ?? 0) +
                      pasted.replace(/\r\n?/g, "\n") +
                      line.slice(input.selectionEnd ?? line.length)
                    ).split("\n");
                    const next = [...lines];
                    next.splice(index, 1, ...inserted);
                    if (next.length <= CALCULATION_LIMIT) {
                      updateLines(next);
                      focusLine(index + inserted.length - 1);
                    }
                  }}
                />
                {multiline && line.trim() && (
                  <div className="calculation-line-result" aria-live="polite">
                    <MathValue
                      value={results[index] ?? results[0]}
                      prefix="= "
                    />
                  </div>
                )}
              </div>
              {multiline && (
                <button
                  className="calculation-remove"
                  aria-label={`${index + 1}줄 삭제`}
                  onClick={() => {
                    updateLines(lines.filter((_, i) => i !== index));
                    focusLine(Math.max(0, index - 1));
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          className="calculation-add"
          disabled={lines.length >= CALCULATION_LIMIT || graph}
          onClick={() => addLine(lines.length - 1)}
        >
          <Plus size={13} /> 계산 줄 추가
        </button>
        <p className="panel-hint">
          Enter로 다음 줄 · +, −, *, /, ^로 이전 결과에 연결 · ans로 이전 결과
          참조
          <br />새 계산은 숫자나 함수로 시작하세요. 음수는 (-5)처럼 입력해요.
        </p>
        <div className="formula-input-help">
          <span className="formula-typing-hint">
            함수·단위 자동완성 · ↑↓ · Tab
          </span>
          <button
            onClick={(e) =>
              e.currentTarget
                .closest(".math-create-dialog")
                ?.querySelector(".math-reference")
                ?.scrollIntoView({
                  block: "nearest",
                  behavior: "smooth",
                })
            }
          >
            <BookOpen size={11} />
            함수·단위 찾아보기
          </button>
        </div>
        <div className="example-chips">
          <button onClick={() => setMathInput("100 * 2\n+ 50\n/ 5")}>
            여러 줄 계산 예시
          </button>
          {["sin(x)", "x^2 / 5", "cos(x) * x", "sqrt(144)", "2 inch to cm"].map(
            (s) => (
              <button key={s} onClick={() => replaceLine(s)}>
                {s}
              </button>
            ),
          )}
        </div>
        {!multiline && (
          <div className="math-preview">
            {isGraphExpression(mathInput) ? (
              <>
                <div className="mini-label">LIVE PREVIEW</div>
                <Graph expression={mathInput} />
              </>
            ) : (
              <>
                <span className="mini-label">CALCULATED RESULT</span>
                <div className="live-result">
                  <MathResult value={mathInput} />
                </div>
              </>
            )}
          </div>
        )}
        <button
          className="primary-button full-width"
          disabled={
            !mathInput.trim() ||
            (multiline && results.some((result) => result.error))
          }
          data-math-apply
          onClick={() => {
            onAdd(
              isGraphExpression(mathInput) ? "graph" : "math",
              mathInput.trim(),
            );
          }}
        >
          {editing ? <Check size={15} /> : <Plus size={15} />}
          {editing
            ? "적용"
            : `${isGraphExpression(mathInput) ? "그래프" : "계산 결과"}를 보드에 추가`}
        </button>
        <p className="panel-hint">
          <Sigma size={13} />
          삼각함수, 단위 변환, 행렬 계산을 지원해요.
        </p>
      </div>
      <div className="math-reference-pane">
        <MathReference
          onUse={(value) => {
            replaceLine(value);
            requestAnimationFrame(() => {
              const input = document.getElementById(
                activeLine.current === 0
                  ? "math-input"
                  : `math-input-${activeLine.current}`,
              );
              input?.scrollIntoView({
                block: "nearest",
                behavior: "smooth",
              });
              input?.focus({ preventScroll: true });
            });
          }}
        />
        <div className="info-callout">
          함수에는 <code>x</code>를 사용하세요. 그래프 범위는 x: −6~6입니다.
          곱셈은 <code>*</code>, 거듭제곱은 <code>^</code>로 표현해요.
        </div>
      </div>
    </>
  );
}
