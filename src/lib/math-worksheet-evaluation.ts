import { evaluateMathStudy, type StudyResult } from "./math-study";
import {
  equivalentMathValues as equivalent,
  mathValueNotation,
} from "./math-values";
import { isUnit, unit, parse } from "mathjs";
import {
  worksheetExpression as expression,
  worksheetNumber as number,
  worksheetFinite as finite,
  worksheetDisplay as display,
  validWorksheetName as validName,
  worksheetMessage as message,
} from "./math-worksheet-expression";
import {
  evaluateWorksheetGraph,
  type WorksheetGraphValue,
} from "./math-worksheet-graph";
import type { MathWorksheet } from "./math-worksheet";

export type WorksheetValue = {
  value: string;
  error?: string;
  substitution?: string;
  notation?: string;
};
export type WorksheetCheckValue = {
  status: "pass" | "fail" | "error";
  left: string;
  right: string;
  error?: string;
};
export type WorksheetEvaluation = {
  variables: WorksheetValue[];
  steps: WorksheetValue[];
  checks: WorksheetCheckValue[];
  answer: WorksheetValue;
  graphs: WorksheetGraphValue[];
  scope: Map<string, unknown>;
  studies: StudyResult[];
  valid: boolean;
};
/** Rebuild scope each time: failures cannot reuse results from an earlier draft. */
export function evaluateMathWorksheet(
  sheet: MathWorksheet,
): WorksheetEvaluation {
  const scope = new Map<string, unknown>();
  const variables: WorksheetValue[] = sheet.variables.map(() => ({
    value: "",
  }));
  const index = new Map<string, number>();
  sheet.variables.forEach((row, i) => {
    try {
      validName(row.name);
      if (index.has(row.name)) {
        variables[index.get(row.name)!] = {
          value: "",
          error: "같은 변수 이름이 중복되었습니다.",
        };
        throw Error("같은 변수 이름이 중복되었습니다.");
      }
      index.set(row.name, i);
    } catch (error) {
      variables[i] = { value: "", error: message(error) };
    }
  });
  const visiting = new Set<number>(),
    completed = new Set<number>();
  const variable = (i: number): unknown => {
    const row = sheet.variables[i];
    if (variables[i].error) throw Error(variables[i].error);
    if (completed.has(i)) return scope.get(row.name);
    if (visiting.has(i)) throw Error("변수들이 서로를 순환 참조하고 있습니다.");
    visiting.add(i);
    try {
      if (
        row.range &&
        (!Number.isFinite(row.range.min) ||
          !Number.isFinite(row.range.max) ||
          !Number.isFinite(row.range.step) ||
          row.range.min >= row.range.max ||
          row.range.step <= 0 ||
          !Number.isFinite(row.range.max - row.range.min))
      )
        throw Error("탐구 범위는 최솟값 < 최댓값, 간격 > 0으로 지정하세요.");
      const input = expression(row.value);
      for (const dependency of input.symbols)
        if (index.has(dependency)) variable(index.get(dependency)!);
      let value: unknown = input.compiled.evaluate(scope);
      if (row.unit.trim())
        value = isUnit(value)
          ? value.to(row.unit.trim())
          : unit(number(value), row.unit.trim());
      finite(value);
      scope.set(row.name, value);
      variables[i] = {
        value: display(value),
        notation: mathValueNotation(value),
      };
      completed.add(i);
      return value;
    } catch (error) {
      variables[i] = { value: "", error: message(error) };
      throw error;
    } finally {
      visiting.delete(i);
    }
  };
  sheet.variables.forEach((_, i) => {
    try {
      variable(i);
    } catch {
      /* Each row retains its own error. */
    }
  });
  const reserved = new Set(sheet.variables.map((row) => row.name));
  const steps = sheet.steps.map((row): WorksheetValue => {
    try {
      validName(row.name);
      if (reserved.has(row.name))
        throw Error("변수나 앞 단계와 다른 결과 이름을 사용하세요.");
      reserved.add(row.name);
      const input = expression(row.expression);
      for (const name of input.symbols) {
        const variableIndex = index.get(name);
        if (variableIndex !== undefined && variables[variableIndex].error)
          throw Error(`변수 ${name}의 오류를 먼저 수정하세요.`);
        const stepIndex = sheet.steps.findIndex((step) => step.name === name);
        if (stepIndex >= sheet.steps.indexOf(row))
          throw Error(
            `${name}은 아직 계산되지 않았어요. 참조하는 단계를 앞에 놓으세요.`,
          );
        if (stepIndex >= 0 && !scope.has(name))
          throw Error(`앞 단계 ${name}의 오류를 먼저 수정하세요.`);
      }
      const substitution = input.symbols.size
        ? input.node
            .transform((part) => {
              if (part.type === "SymbolNode" && scope.has(part.toString()))
                return parse(`(${display(scope.get(part.toString()))})`);
              return part;
            })
            .toString()
        : undefined;
      const value: unknown = finite(input.compiled.evaluate(scope));
      scope.set(row.name, value);
      return {
        value: display(value),
        substitution,
        notation: mathValueNotation(value),
      };
    } catch (error) {
      return { value: "", error: message(error) };
    }
  });
  const checks = sheet.checks.map((row): WorksheetCheckValue => {
    try {
      const left: unknown = finite(
        expression(row.left).compiled.evaluate(scope),
      );
      const right: unknown = finite(
        expression(row.right).compiled.evaluate(scope),
      );
      return {
        status: equivalent(left, right) ? "pass" : "fail",
        left: display(left),
        right: display(right),
      };
    } catch (error) {
      return { status: "error", left: "", right: "", error: message(error) };
    }
  });
  let answer: WorksheetValue;
  try {
    const source = sheet.answer.trim() || sheet.steps.at(-1)?.name || "";
    const value =
      !source && sheet.studies?.length
        ? 0
        : finite(expression(source).compiled.evaluate(scope));
    answer = { value: display(value), notation: mathValueNotation(value) };
  } catch (error) {
    answer = { value: "", error: message(error) };
  }
  const graphs = (sheet.graphs ?? []).map((graph) =>
    evaluateWorksheetGraph(graph, scope),
  );
  const studies = (sheet.studies ?? []).map((tool) =>
    evaluateMathStudy(tool, scope),
  );
  return {
    studies,
    scope,
    graphs,
    variables,
    steps,
    checks,
    answer,
    valid:
      studies.every((s) => !s.error) &&
      graphs.every((g) => !g.error) &&
      !answer.error &&
      variables.every((v) => !v.error) &&
      steps.every((s) => !s.error) &&
      checks.every((c) => c.status !== "error"),
  };
}
