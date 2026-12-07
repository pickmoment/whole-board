import { BookOpen, Check, Plus, Sigma } from "lucide-react";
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
  return (
    <>
      <div className="math-compose">
        <p className="panel-description">
          복잡한 생각도, 간단한 수식 한 줄에서.
        </p>
        <label className="field-label" htmlFor="math-input">
          수식 또는 함수
        </label>
        <FormulaInput
          autoFocus
          id="math-input"
          value={mathInput}
          onChange={setMathInput}
        />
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
          {["sin(x)", "x^2 / 5", "cos(x) * x", "sqrt(144)", "2 inch to cm"].map(
            (s) => (
              <button key={s} onClick={() => setMathInput(s)}>
                {s}
              </button>
            ),
          )}
        </div>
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
        <button
          className="primary-button full-width"
          data-math-apply
          onClick={() => {
            onAdd(isGraphExpression(mathInput) ? "graph" : "math", mathInput);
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
            setMathInput(value);
            requestAnimationFrame(() => {
              const input = document.getElementById("math-input");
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
