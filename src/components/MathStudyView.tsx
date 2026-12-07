import { STUDY_LABELS, type MathStudy } from "../lib/math-study-types";
import type { StudyInterval, StudyResult } from "../lib/math-study";
import { MathNotation } from "./MathNotation";
import { WorksheetGraph } from "./WorksheetGraph";

function NumberLine({ intervals }: { intervals: StudyInterval[] }) {
  if (!intervals.length) return null;
  const values = intervals
    .flatMap((v) => [v.lo, v.hi])
    .filter((v): v is number => v !== null);
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values),
    padding = Math.max((high - low) * 0.25, 1);
  const min = low - padding,
    max = high + padding,
    x = (n: number) => 25 + ((n - min) / (max - min)) * 340;
  return (
    <svg
      className="study-number-line"
      viewBox="0 0 390 88"
      role="img"
      aria-label="부등식 해의 범위 수직선"
    >
      <path d="M20 36H370" stroke="#becbb7" />
      {intervals.map((v, i) => (
        <g key={i}>
          <path
            d={`M${v.lo === null ? 25 : x(v.lo)} 36H${v.hi === null ? 365 : x(v.hi)}`}
            stroke="#487454"
            strokeWidth="4"
          />
          {v.lo === null ? (
            <path
              d="M32 30L24 36L32 42"
              fill="none"
              stroke="#487454"
              strokeWidth="2"
            />
          ) : (
            <circle
              cx={x(v.lo)}
              cy="36"
              r="4"
              fill={v.loClosed ? "#487454" : "white"}
              stroke="#487454"
              strokeWidth="2"
            />
          )}
          {v.hi === null ? (
            <path
              d="M358 30L366 36L358 42"
              fill="none"
              stroke="#487454"
              strokeWidth="2"
            />
          ) : (
            <circle
              cx={x(v.hi)}
              cy="36"
              r="4"
              fill={v.hiClosed ? "#487454" : "white"}
              stroke="#487454"
              strokeWidth="2"
            />
          )}
        </g>
      ))}
      {[...new Set(values)].map((v) => (
        <text key={v} x={x(v)} y="62" textAnchor="middle">
          {Number(v.toPrecision(5))}
        </text>
      ))}
    </svg>
  );
}
export function MathStudyView({
  tool,
  result,
  index,
  onPointChange,
  onInteractionStart,
}: {
  tool: MathStudy;
  result: StudyResult;
  index: number;
  onPointChange?: (point: string) => void;
  onInteractionStart?: () => void;
}) {
  return (
    <section
      className="math-study-result"
      aria-label={`${index + 1}번 수학 도구 결과`}
    >
      <h4>{STUDY_LABELS[tool.kind]}</h4>
      <MathNotation
        expression={tool.expression.replace(/(?<![<>=])=(?!=)/g, "==")}
      />
      {result.error ? (
        <p className="worksheet-error" role="status">
          {result.error}
        </p>
      ) : (
        <>
          <dl className="study-result-rows">
            {result.rows.map((r, i) => (
              <div key={i}>
                <dt>{r.label}</dt>
                <dd>
                  {r.approximate && (
                    <span className="study-approximation" title="수치 근삿값">
                      ≈{" "}
                    </span>
                  )}
                  {r.notation ? (
                    <MathNotation expression={r.notation} />
                  ) : (
                    r.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {result.intervals && <NumberLine intervals={result.intervals} />}
          {result.plots?.map((p, i) => (
            <WorksheetGraph
              key={i}
              graph={p.graph}
              value={p.value}
              label={`수학 도구 ${index + 1} 그래프`}
              onPointChange={onPointChange}
              onInteractionStart={onInteractionStart}
            />
          ))}
          {result.notes.length > 0 && (
            <ul className="study-result-notes">
              {result.notes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
