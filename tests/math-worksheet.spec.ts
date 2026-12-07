import { expect, test } from "@playwright/test";
import {
  createMathWorksheet,
  readMathWorksheet,
  writeMathWorksheet,
  worksheetPlainText,
} from "../src/lib/math-worksheet";
import { evaluateMathWorksheet } from "../src/lib/math-worksheet-evaluation";

const numeric = () => ({
  ...createMathWorksheet(),
  title: "대입 검산",
  variables: [{ name: "x", value: "4", unit: "", note: "후보 해" }],
  steps: [{ name: "lhs", expression: "2 * x + 3", note: "원래 식에 대입" }],
  answer: "x",
  checks: [{ left: "lhs", right: "11", note: "좌변과 우변 비교" }],
});

test("worksheet codec preserves the draft and rejects unrelated or malformed data", () => {
  const sheet = createMathWorksheet();
  expect(readMathWorksheet(writeMathWorksheet(sheet))).toEqual(sheet);
  expect(readMathWorksheet("sqrt(144)")).toBeNull();
  expect(readMathWorksheet('{"kind":"math-worksheet","version":1}')).toBeNull();
  expect(
    readMathWorksheet(
      writeMathWorksheet({
        ...sheet,
        variables: Array.from({ length: 25 }, () => sheet.variables[0]),
      }),
    ),
  ).toBeNull();
  expect(worksheetPlainText(writeMathWorksheet(sheet))).toContain(
    "이동 거리 구하기",
  );
  expect(worksheetPlainText(writeMathWorksheet(sheet))).not.toContain('"kind"');
});

test("unit-aware variables feed each step, final answer and substitution check", () => {
  const sheet = createMathWorksheet();
  const result = evaluateMathWorksheet(sheet);
  expect(result.valid, JSON.stringify(result)).toBe(true);
  expect(result.answer.value).toBe("60 m");
  expect(result.checks[0].status).toBe("pass");
  sheet.variables[0].value = "10";
  const updated = evaluateMathWorksheet(sheet);
  expect(updated.answer.value).toBe("30 m");
  expect(updated.checks[0].status).toBe("pass");
});

test("independent variable ordering supports dependencies and reports cycles", () => {
  const sheet = numeric();
  sheet.variables = [
    { name: "x", value: "other * 2", unit: "", note: "" },
    { name: "other", value: "2", unit: "", note: "" },
  ];
  expect(evaluateMathWorksheet(sheet).answer.value).toBe("4");
  sheet.variables[1].value = "x";
  const result = evaluateMathWorksheet(sheet);
  expect(result.valid).toBe(false);
  expect(
    result.variables.every(
      (v) => v.error?.includes("循環") || v.error?.includes("순환"),
    ),
  ).toBe(true);
});

test("substitution checks distinguish matching and incorrect candidate answers", () => {
  const sheet = numeric();
  expect(evaluateMathWorksheet(sheet).checks[0].status).toBe("pass");
  sheet.variables[0].value = "5";
  const result = evaluateMathWorksheet(sheet);
  expect(result.valid).toBe(true);
  expect(result.checks[0].status).toBe("fail");
  expect(result.checks[0].left).toBe("13");
});

test("unit conversion checks compare compatible units and identify dimension errors", () => {
  const sheet = numeric();
  sheet.checks = [
    { left: "100 cm", right: "1 m", note: "" },
    { left: "1 m", right: "1 s", note: "" },
  ];
  const result = evaluateMathWorksheet(sheet);
  expect(result.checks[0].status).toBe("pass");
  expect(result.checks[1].status).toBe("error");
  expect(result.valid).toBe(false);
});

test("invalid names, duplicate names and missing values cannot retain stale results", () => {
  const sheet = numeric();
  expect(evaluateMathWorksheet(sheet).steps[0].value).toBe("11");
  sheet.variables[0].value = "";
  let result = evaluateMathWorksheet(sheet);
  expect(result.valid).toBe(false);
  expect(result.steps[0].value).toBe("");
  expect(result.answer.value).toBe("");
  sheet.variables.push({ ...sheet.variables[0] });
  result = evaluateMathWorksheet(sheet);
  expect(result.variables.every((v) => !!v.error)).toBe(true);
  sheet.variables = [{ name: "sqrt", value: "4", unit: "", note: "" }];
  expect(evaluateMathWorksheet(sheet).variables[0].error).toContain(
    "함수나 상수",
  );
});

for (const source of [
  "x = 999",
  "f(t) = t * 2",
  "1; 2",
  'evaluate("x = 9")',
  "1 / 0",
  "sqrt(-1)",
]) {
  test(`unsupported worksheet expression reports an error: ${source}`, () => {
    const sheet = numeric();
    sheet.steps[0].expression = source;
    const result = evaluateMathWorksheet(sheet);
    expect(result.steps[0].error).toBeTruthy();
    expect(result.valid).toBe(false);
    expect(result.answer.value).toBe("4");
  });
}

test("floating-point computations and fractions verify within the stated tolerance", () => {
  const sheet = numeric();
  sheet.checks = [
    { left: "0.1 + 0.2", right: "0.3", note: "" },
    { left: 'fraction("1/3") * 3', right: "1", note: "" },
  ];
  expect(evaluateMathWorksheet(sheet).checks.map((c) => c.status)).toEqual([
    "pass",
    "pass",
  ]);
});
