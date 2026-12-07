export type WorksheetVariable = {
  name: string;
  value: string;
  unit: string;
  note: string;
};
export type WorksheetStep = { name: string; expression: string; note: string };
export type WorksheetCheck = { left: string; right: string; note: string };
export type MathWorksheet = {
  kind: "math-worksheet";
  version: 1;
  title: string;
  problem: string;
  variables: WorksheetVariable[];
  steps: WorksheetStep[];
  checks: WorksheetCheck[];
  answer: string;
};

export const WORKSHEET_LIMITS = { variables: 24, steps: 40, checks: 16 };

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
    Array.isArray(sheet.variables) &&
    sheet.variables.length <= WORKSHEET_LIMITS.variables &&
    sheet.variables.every(
      (row) =>
        row &&
        string(row.name, 64) &&
        string(row.value) &&
        string(row.unit, 120) &&
        string(row.note, 1000),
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
    ...sheet.steps.map((s) => `${s.note}\n${s.name} = ${s.expression}`),
    `답: ${sheet.answer}`,
    ...sheet.checks.map((c) => `검산: ${c.left} = ${c.right} ${c.note}`),
  ]
    .filter(Boolean)
    .join("\n");
}
