import { MathNotation } from "./MathNotation";
import { finiteMathValue, mathValueNotation } from "../lib/math-values";
import React from "react";
import {
  compileExpression,
  evaluateExpression,
  mathErrorMessage,
} from "../lib/math-evaluation";
export function MathResult({ value }: { value: string }) {
  try {
    const result = finiteMathValue(evaluateExpression(value));
    const notation = mathValueNotation(result);
    if (notation) return <MathNotation expression={notation} />;
    return (
      <>
        {typeof result === "number"
          ? Number(result.toPrecision(10)).toLocaleString("en-US", {
              maximumFractionDigits: 8,
            })
          : String(result)}
      </>
    );
  } catch (error) {
    return <span className="error-text">{mathErrorMessage(error)}</span>;
  }
}
export const Graph = React.memo(function Graph({
  expression,
  color = "#59765c",
}: {
  expression: string;
  color?: string;
}) {
  let path = "",
    error = false,
    previousValid = false;
  try {
    const fn = compileExpression(expression.replace(/^y\s*=\s*/, ""));
    for (let i = 0; i <= 240; i++) {
      const x = (i / 240) * 12 - 6;
      let y: number;
      try {
        y = Number(fn.evaluate({ x }));
      } catch {
        error = true;
        break;
      }
      const py = 78 - y * 18;
      if (Number.isFinite(y) && py > -200 && py < 400) {
        path += `${previousValid ? "L" : "M"}${((i / 240) * 250 + 15).toFixed(1)},${py.toFixed(1)} `;
        previousValid = true;
      } else previousValid = false;
    }
  } catch {
    error = true;
  }
  return (
    <svg
      viewBox="0 0 280 155"
      className="graph-svg"
      aria-label={`함수 ${expression}의 그래프`}
    >
      <defs>
        <clipPath id={"plotclip" + expression.replace(/\W/g, "")}>
          <rect x="14" y="6" width="252" height="143" />
        </clipPath>
      </defs>
      {[15, 56.7, 98.3, 140, 181.7, 223.3, 265].map((x) => (
        <line key={"x" + x} x1={x} x2={x} y1="7" y2="147" stroke="#ebeeeb" />
      ))}
      {[24, 51, 78, 105, 132].map((y) => (
        <line key={"y" + y} x1="15" x2="265" y1={y} y2={y} stroke="#ebeeeb" />
      ))}
      <path d="M15 78H270M140 7V148" stroke="#b9c3ba" strokeWidth="1" />
      {!error && (
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          clipPath={`url(#plotclip${expression.replace(/\W/g, "")})`}
        />
      )}
      <text x="269" y="91" fontSize="9" fill="#53634e">
        x
      </text>
      <text x="148" y="12" fontSize="9" fill="#53634e">
        y
      </text>
      <text x="143" y="91" fontSize="8" fill="#53634e">
        0
      </text>
      <text x="260" y="91" fontSize="8" fill="#53634e">
        6
      </text>
      <text x="15" y="91" fontSize="8" fill="#53634e">
        −6
      </text>
      {error && (
        <text x="140" y="55" textAnchor="middle" fontSize="12" fill="#ad645d">
          올바른 x 함수를 입력하세요
        </text>
      )}
    </svg>
  );
});
