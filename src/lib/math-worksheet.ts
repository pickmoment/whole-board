import { isMathStudy, type MathStudy } from "./math-study-types";
export type WorksheetVariable = {
  name: string;
  value: string;
  unit: string;
  note: string;
  range?: { min: number; max: number; step: number };
};
export type WorksheetStep = { name: string; expression: string; note: string };
export type WorksheetCheck = { left: string; right: string; note: string };
export type WorksheetGraph = {
  title: string;
  expression: string;
  variable: string;
  min: number;
  max: number;
  xUnit: string;
  yUnit: string;
  point: string;
  yMin?: number;
  yMax?: number;
};
export type MathWorksheet = {
  kind: "math-worksheet";
  version: 1;
  title: string;
  problem: string;
  variables: WorksheetVariable[];
  steps: WorksheetStep[];
  checks: WorksheetCheck[];
  answer: string;
  graphs?: WorksheetGraph[];
  studies?: MathStudy[];
};

export const WORKSHEET_LIMITS = {
  variables: 24,
  steps: 40,
  checks: 16,
  graphs: 3,
  studies: 8,
};

export const createWorksheetGraph = (): WorksheetGraph => ({
  title: "함수의 변화",
  expression: "x^2",
  variable: "x",
  min: -6,
  max: 6,
  xUnit: "",
  yUnit: "",
  point: "",
});

export function createMathWorksheet(): MathWorksheet {
  return {
    kind: "math-worksheet",
    version: 1,
    title: "이동 거리 구하기",
    problem:
      "주어진 속력으로 일정 시간 동안 이동했을 때의 거리를 구하고 검산하세요.",
    variables: [
      { name: "v", value: "20", unit: "m/s", note: "속력" },
      { name: "t", value: "3", unit: "s", note: "시간" },
    ],
    steps: [
      { name: "travel", expression: "v * t", note: "거리 = 속력 × 시간" },
      {
        name: "distance_m",
        expression: 'to(travel, "m")',
        note: "미터 단위로 정리",
      },
    ],
    checks: [
      {
        left: "distance_m / t",
        right: "v",
        note: "거리 ÷ 시간이 원래 속력과 같은지 확인",
      },
    ],
    answer: "distance_m",
    graphs: [
      {
        title: "시간에 따른 이동 거리",
        expression: "v * x",
        variable: "x",
        min: 0,
        max: 6,
        xUnit: "s",
        yUnit: "m",
        point: "t",
      },
    ],
  };
}

export function createEquationWorksheet(): MathWorksheet {
  return {
    kind: "math-worksheet",
    version: 1,
    title: "방정식의 후보 해 검산",
    problem:
      "2x + 3 = 11의 후보 해를 원래 식에 대입해 양변이 같은지 확인하세요.",
    variables: [{ name: "x", value: "4", unit: "", note: "후보 해" }],
    steps: [
      {
        name: "left_side",
        expression: "2 * x + 3",
        note: "후보 해를 좌변에 대입",
      },
      { name: "right_side", expression: "11", note: "원래 방정식의 우변" },
    ],
    checks: [
      {
        left: "left_side",
        right: "right_side",
        note: "양변이 일치하면 이 후보 해는 원래 식을 만족해요.",
      },
    ],
    answer: "x",
    graphs: [
      {
        title: "좌변과 후보 해",
        expression: "2 * x + 3",
        variable: "x",
        min: -1,
        max: 6,
        xUnit: "",
        yUnit: "",
        point: "x",
      },
    ],
  };
}

export function createQuadraticWorksheet(): MathWorksheet {
  return {
    kind: "math-worksheet",
    version: 1,
    title: "이차함수의 모양 탐구",
    problem:
      "a를 바꾸며 y = a × x²의 폭과 방향을 관찰하세요. a가 음수이면 어떻게 달라질까요?",
    variables: [
      {
        name: "a",
        value: "1",
        unit: "",
        note: "이차항의 계수",
        range: { min: -3, max: 3, step: 0.25 },
      },
      {
        name: "x",
        value: "2",
        unit: "",
        note: "확인할 x 좌표",
        range: { min: -5, max: 5, step: 0.5 },
      },
    ],
    steps: [
      { name: "height", expression: "a * x^2", note: "현재 x에서 함수값 계산" },
    ],
    answer: "height",
    checks: [
      {
        left: "a * (-x)^2",
        right: "height",
        note: "x와 -x에서 함수값이 같은지 확인",
      },
    ],
    graphs: [
      {
        title: "계수에 따른 포물선의 변화",
        expression: "a * x^2",
        variable: "x",
        min: -5,
        max: 5,
        xUnit: "",
        yUnit: "",
        point: "x",
        yMin: -30,
        yMax: 30,
      },
    ],
  };
}

const string = (value: unknown, limit = 1000): value is string =>
  typeof value === "string" && value.length <= limit;
export function isMathWorksheet(value: unknown): value is MathWorksheet {
  if (!value || typeof value !== "object") return false;
  const sheet = value as MathWorksheet;
  return (
    sheet.kind === "math-worksheet" &&
    sheet.version === 1 &&
    string(sheet.title, 200) &&
    string(sheet.problem, 5000) &&
    string(sheet.answer) &&
    (sheet.studies === undefined ||
      (Array.isArray(sheet.studies) &&
        sheet.studies.length <= WORKSHEET_LIMITS.studies &&
        sheet.studies.every(isMathStudy))) &&
    (sheet.graphs === undefined ||
      (Array.isArray(sheet.graphs) &&
        sheet.graphs.length <= WORKSHEET_LIMITS.graphs &&
        sheet.graphs.every(
          (graph) =>
            graph &&
            string(graph.title, 200) &&
            string(graph.expression) &&
            string(graph.variable, 64) &&
            Number.isFinite(graph.min) &&
            Number.isFinite(graph.max) &&
            string(graph.xUnit, 120) &&
            string(graph.yUnit, 120) &&
            string(graph.point) &&
            ((graph.yMin === undefined && graph.yMax === undefined) ||
              (Number.isFinite(graph.yMin) && Number.isFinite(graph.yMax))),
        ))) &&
    Array.isArray(sheet.variables) &&
    sheet.variables.length <= WORKSHEET_LIMITS.variables &&
    sheet.variables.every(
      (row) =>
        row &&
        string(row.name, 64) &&
        string(row.value) &&
        string(row.unit, 120) &&
        string(row.note, 1000) &&
        (row.range === undefined ||
          (!!row.range &&
            Number.isFinite(row.range.min) &&
            Number.isFinite(row.range.max) &&
            Number.isFinite(row.range.step))),
    ) &&
    Array.isArray(sheet.steps) &&
    sheet.steps.length <= WORKSHEET_LIMITS.steps &&
    sheet.steps.every(
      (row) =>
        row &&
        string(row.name, 64) &&
        string(row.expression) &&
        string(row.note, 1000),
    ) &&
    Array.isArray(sheet.checks) &&
    sheet.checks.length <= WORKSHEET_LIMITS.checks &&
    sheet.checks.every(
      (row) =>
        row && string(row.left) && string(row.right) && string(row.note, 1000),
    )
  );
}
export function readMathWorksheet(text: string): MathWorksheet | null {
  text = text.trim();
  if (!text.startsWith("{") || !text.includes('"math-worksheet"')) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isMathWorksheet(value) ? value : null;
  } catch {
    return null;
  }
}
export const writeMathWorksheet = (sheet: MathWorksheet) =>
  JSON.stringify(sheet);
export function worksheetPlainText(text: string): string {
  const sheet = readMathWorksheet(text);
  if (!sheet) return text;
  return [
    sheet.title,
    sheet.problem,
    ...sheet.variables.map(
      (v) => `${v.name} = ${v.value}${v.unit ? ` ${v.unit}` : ""} ${v.note}`,
    ),
    ...(sheet.studies ?? []).map(
      (s) =>
        `수학 도구: ${s.kind} / ${s.operation}\n${s.expression} ${s.secondary}`,
    ),
    ...sheet.steps.map((s) => `${s.note}\n${s.name} = ${s.expression}`),
    `답: ${sheet.answer}`,
    ...sheet.checks.map((c) => `검산: ${c.left} = ${c.right} ${c.note}`),
    ...(sheet.graphs ?? []).map(
      (g) =>
        `그래프: ${g.title}\ny = ${g.expression}, ${g.variable}: ${g.min}~${g.max}${g.xUnit ? ` ${g.xUnit}` : ""}${g.yUnit ? `, y 단위: ${g.yUnit}` : ""}${g.point ? `, 확인할 값: ${g.point}` : ""}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
