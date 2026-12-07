import { MathStudyView } from "./MathStudyView";
import { MathValue } from "./MathValue";
import { useMemo } from "react";
import type { MathWorksheet } from "../lib/math-worksheet";
import {
  evaluateMathWorksheet,
  type WorksheetEvaluation,
} from "../lib/math-worksheet-evaluation";
import { MathNotation } from "./MathNotation";
import { WorksheetGraph } from "./WorksheetGraph";

export function MathWorksheetView({
  sheet,
  evaluation,
  onChange,
  onInteractionStart,
}: {
  sheet: MathWorksheet;
  evaluation?: WorksheetEvaluation;
  onChange?: (sheet: MathWorksheet) => void;
  onInteractionStart?: () => void;
}) {
  const computed = useMemo(
    () => evaluation ?? evaluateMathWorksheet(sheet),
    [sheet, evaluation],
  );
  const control = (target: EventTarget) =>
    target instanceof Element &&
    !!target.closest("[data-worksheet-control],summary,input,button,select");
  return (
    <article
      className="math-worksheet-card math-expression"
      onPointerDown={(event) => {
        if (control(event.target)) event.stopPropagation();
      }}
      onClick={(event) => {
        if (control(event.target)) event.stopPropagation();
      }}
      onDoubleClick={(event) => {
        if (control(event.target)) event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (!control(event.target) || event.key === "Escape") return;
        if (
          (event.metaKey || event.ctrlKey) &&
          !(
            event.target instanceof HTMLInputElement &&
            event.target.type === "text"
          )
        )
          return;
        event.stopPropagation();
        if (
          event.key === "Enter" &&
          event.target instanceof HTMLInputElement &&
          event.target.type === "text"
        )
          event.target.blur();
      }}
    >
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
                  {onChange && (
                    <div
                      className="worksheet-board-variable"
                      data-worksheet-control=""
                    >
                      <span className="worksheet-board-variable-input">
                        <input
                          aria-label={`변수 ${i + 1} 값`}
                          title={`${row.name} 값 또는 식 바꾸기`}
                          value={row.value}
                          maxLength={1000}
                          onFocus={onInteractionStart}
                          onChange={(event) =>
                            onChange({
                              ...sheet,
                              variables: sheet.variables.map((v, j) =>
                                j === i
                                  ? { ...v, value: event.target.value }
                                  : v,
                              ),
                            })
                          }
                        />
                        {row.unit && <span>{row.unit}</span>}
                      </span>
                      {row.range &&
                        Number.isFinite(Number(row.value)) &&
                        row.value.trim() && (
                          <input
                            type="range"
                            aria-label={`변수 ${i + 1} 값 탐구`}
                            min={row.range.min}
                            max={row.range.max}
                            step={row.range.step}
                            value={Math.max(
                              row.range.min,
                              Math.min(row.range.max, Number(row.value)),
                            )}
                            onPointerDown={onInteractionStart}
                            onKeyDown={(event) => {
                              if (
                                !event.repeat &&
                                [
                                  "ArrowLeft",
                                  "ArrowRight",
                                  "ArrowUp",
                                  "ArrowDown",
                                  "Home",
                                  "End",
                                  "PageUp",
                                  "PageDown",
                                ].includes(event.key)
                              )
                                onInteractionStart?.();
                            }}
                            onChange={(event) =>
                              onChange({
                                ...sheet,
                                variables: sheet.variables.map((v, j) =>
                                  j === i
                                    ? { ...v, value: event.target.value }
                                    : v,
                                ),
                              })
                            }
                          />
                        )}
                    </div>
                  )}
                  {computed.variables[i].error ||
                    (!onChange ? (
                      <MathValue value={computed.variables[i]} />
                    ) : !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(
                        row.value.trim(),
                      ) ? (
                      <output className="worksheet-board-variable-result">
                        <MathValue value={computed.variables[i]} prefix="= " />
                      </output>
                    ) : null)}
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
                <MathNotation
                  expression={`${row.name || "?"} = ${row.expression}`}
                />
                {computed.steps[i].substitution &&
                  computed.steps[i].substitution !== row.expression &&
                  !computed.steps[i].error && (
                    <div className="worksheet-substitution">
                      <span>값 대입</span>
                      <MathNotation
                        expression={computed.steps[i].substitution!}
                      />
                    </div>
                  )}
                <output
                  className={
                    computed.steps[i].error
                      ? "worksheet-error"
                      : "worksheet-output"
                  }
                >
                  <MathValue value={computed.steps[i]} prefix="= " />
                </output>
              </li>
            ))}
          </ol>
        </section>
      )}
      {(sheet.answer.trim() ||
        sheet.steps.length > 0 ||
        !sheet.studies?.length) && (
        <section className="worksheet-answer" aria-label="최종 답">
          <h4>답</h4>
          <strong
            className={
              computed.answer.error
                ? "worksheet-error"
                : "worksheet-answer-value"
            }
          >
            <MathValue value={computed.answer} />
          </strong>
        </section>
      )}
      {(sheet.studies ?? []).map((tool, i) => (
        <MathStudyView
          key={i}
          index={i}
          tool={tool}
          result={computed.studies[i]}
          onInteractionStart={onInteractionStart}
          onPointChange={
            onChange
              ? (point) =>
                  onChange({
                    ...sheet,
                    studies: sheet.studies!.map((t, j) =>
                      j === i ? { ...t, point } : t,
                    ),
                  })
              : undefined
          }
        />
      ))}
      {(sheet.graphs ?? []).length > 0 && (
        <section aria-label="함수 그래프">
          <h4>함수 그래프</h4>
          {sheet.graphs!.map((graph, i) => (
            <WorksheetGraph
              key={i}
              graph={graph}
              value={computed.graphs[i]}
              label={`그래프 ${i + 1}`}
              onInteractionStart={onInteractionStart}
              onPointChange={
                onChange
                  ? (point) =>
                      onChange({
                        ...sheet,
                        graphs: sheet.graphs!.map((g, j) =>
                          j === i ? { ...g, point } : g,
                        ),
                      })
                  : undefined
              }
            />
          ))}
        </section>
      )}
      {sheet.checks.length > 0 && (
        <section aria-label="검산 결과">
          <h4>
            검산 ·{" "}
            {computed.checks.filter((check) => check.status === "pass").length}/
            {sheet.checks.length} 일치
          </h4>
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
                    <MathNotation
                      expression={`(${row.left}) == (${row.right})`}
                    />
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
