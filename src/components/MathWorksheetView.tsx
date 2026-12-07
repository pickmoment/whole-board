import { useMemo } from "react";
import type { MathWorksheet } from "../lib/math-worksheet";
import {
  evaluateMathWorksheet,
  type WorksheetEvaluation,
} from "../lib/math-worksheet-evaluation";

export function MathWorksheetView({
  sheet,
  evaluation,
}: {
  sheet: MathWorksheet;
  evaluation?: WorksheetEvaluation;
}) {
  const computed = useMemo(
    () => evaluation ?? evaluateMathWorksheet(sheet),
    [sheet, evaluation],
  );
  return (
    <article className="math-worksheet-card math-expression">
      <header>
        <span className="worksheet-eyebrow">문제 풀이</span>
        <h3>{sheet.title.trim() || "문제 풀이"}</h3>
        {sheet.problem && <p className="worksheet-problem">{sheet.problem}</p>}
      </header>
      {sheet.variables.length > 0 && (
        <section aria-label="주어진 조건">
          <h4>주어진 조건</h4>
          <dl className="worksheet-givens">
            {sheet.variables.map((row, i) => (
              <div key={i}>
                <dt>
                  <code>{row.name || "?"}</code>
                  {row.note && <small>{row.note}</small>}
                </dt>
                <dd
                  className={
                    computed.variables[i].error ? "worksheet-error" : ""
                  }
                >
                  {computed.variables[i].error || computed.variables[i].value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {sheet.steps.length > 0 && (
        <section aria-label="풀이 과정">
          <h4>풀이 과정</h4>
          <ol className="worksheet-solution">
            {sheet.steps.map((row, i) => (
              <li key={i}>
                {row.note && <p>{row.note}</p>}
                <code>
                  {row.name || "?"} = {row.expression}
                </code>
                <output
                  className={
                    computed.steps[i].error
                      ? "worksheet-error"
                      : "worksheet-output"
                  }
                >
                  {computed.steps[i].error || `= ${computed.steps[i].value}`}
                </output>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="worksheet-answer" aria-label="최종 답">
        <h4>답</h4>
        <strong
          className={
            computed.answer.error ? "worksheet-error" : "worksheet-answer-value"
          }
        >
          {computed.answer.error || computed.answer.value}
        </strong>
      </section>
      {sheet.checks.length > 0 && (
        <section aria-label="검산 결과">
          <h4>검산</h4>
          <ul className="worksheet-checks">
            {sheet.checks.map((row, i) => {
              const check = computed.checks[i];
              return (
                <li key={i} data-check-status={check.status}>
                  <span className={`worksheet-check-badge is-${check.status}`}>
                    {check.status === "pass"
                      ? "일치"
                      : check.status === "fail"
                        ? "불일치"
                        : "오류"}
                  </span>
                  <div>
                    {row.note && <p>{row.note}</p>}
                    <code>
                      {row.left} = {row.right}
                    </code>
                    <small>
                      {check.error || `${check.left} ↔ ${check.right}`}
                    </small>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
