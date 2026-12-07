import { format, isBigNumber, isFraction, isUnit, parse, unit } from "mathjs";
import { compileExpression } from "./math-evaluation";
import type { MathWorksheet } from "./math-worksheet";

export type WorksheetValue = { value: string; error?: string };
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
  valid: boolean;
};
const blocked = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "import",
  "createUnit",
  "evaluate",
  "parse",
  "parser",
  "compile",
  "config",
  "reviver",
]);
const message = (error: unknown) => {
  const text = error instanceof Error ? error.message : String(error);
  if (text.startsWith("Undefined symbol "))
    return `정의되지 않은 변수: ${text.slice(17)}`;
  if (
    /Units do not match|Cannot convert.*unit|Units do not have matching base/i.test(
      text,
    )
  )
    return "단위가 서로 맞지 않습니다.";
  return text;
};
function expression(source: string) {
  if (!source.trim()) throw Error("값이나 계산식을 입력하세요.");
  const node = parse(source);
  const symbols = new Set<string>();
  node.traverse((part) => {
    if (
      ["AssignmentNode", "FunctionAssignmentNode", "BlockNode"].includes(
        part.type,
      )
    )
      throw Error("값을 바꾸는 명령 대신 계산식만 입력하세요.");
    if (part.type === "SymbolNode") {
      const name = part.toString();
      if (blocked.has(name))
        throw Error("이 명령은 풀이 계산식에서 사용할 수 없습니다.");
      symbols.add(name);
    }
  });
  return { compiled: compileExpression(source), symbols };
}
function number(value: unknown): number {
  const result =
    typeof value === "number"
      ? value
      : isBigNumber(value)
        ? value.toNumber()
        : isFraction(value)
          ? Number(value.valueOf())
          : NaN;
  if (!Number.isFinite(result))
    throw Error("유한한 숫자 또는 단위가 있는 값을 계산해야 합니다.");
  return result;
}
function finite(value: unknown) {
  if (isUnit(value)) number(value.value);
  else number(value);
  return value;
}
function display(value: unknown): string {
  return format(value, { precision: 12 });
}
function validName(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || blocked.has(name))
    throw Error(
      "이름은 영문 또는 _로 시작하고 영문·숫자·_만 사용할 수 있습니다.",
    );
  try {
    const existing: unknown = compileExpression(name).evaluate();
    if (!isUnit(existing))
      throw Error("함수나 상수 이름은 결과 이름으로 사용할 수 없습니다.");
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Undefined symbol "))
      return;
    throw error;
  }
}
function equivalent(left: unknown, right: unknown): boolean {
  let a: number, b: number;
  if (isUnit(left) || isUnit(right)) {
    if (!isUnit(left) || !isUnit(right) || !left.equalBase(right))
      throw Error("단위가 서로 달라 검산할 수 없습니다.");
    const units = left.formatUnits();
    a = left.toNumber(units);
    b = right.toNumber(units);
  } else {
    a = number(left);
    b = number(right);
  }
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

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
      variables[i] = { value: display(value) };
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
      const value: unknown = finite(
        expression(row.expression).compiled.evaluate(scope),
      );
      scope.set(row.name, value);
      return { value: display(value) };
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
    answer = {
      value: display(finite(expression(source).compiled.evaluate(scope))),
    };
  } catch (error) {
    answer = { value: "", error: message(error) };
  }
  return {
    variables,
    steps,
    checks,
    answer,
    valid:
      !answer.error &&
      variables.every((v) => !v.error) &&
      steps.every((s) => !s.error) &&
      checks.every((c) => c.status !== "error"),
  };
}
