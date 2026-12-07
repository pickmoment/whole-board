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
  graphs: [] as NonNullable<ReturnType<typeof createMathWorksheet>["graphs"]>,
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

test("legacy worksheets without graphs remain valid and round-trip unchanged", () => {
  const sheet = createMathWorksheet();
  delete sheet.graphs;
  const restored = readMathWorksheet(writeMathWorksheet(sheet))!;
  expect(restored.graphs).toBeUndefined();
  expect(evaluateMathWorksheet(restored).valid).toBe(true);
  expect(evaluateMathWorksheet(restored).graphs).toEqual([]);
});

test("unit-aware worksheet graphs use current constants and highlight the given time", () => {
  const sheet = createMathWorksheet();
  let result = evaluateMathWorksheet(sheet);
  expect(result.graphs[0].error).toBeUndefined();
  expect(result.graphs[0].point).toEqual({ x: 3, y: 60 });
  expect(result.steps[0].substitution).toContain("20");
  expect(result.steps[0].substitution).toContain("3");
  sheet.variables[0].value = "10";
  result = evaluateMathWorksheet(sheet);
  expect(result.graphs[0].point).toEqual({ x: 3, y: 30 });
  sheet.graphs![0].yUnit = "km";
  expect(evaluateMathWorksheet(sheet).graphs[0].point?.y).toBeCloseTo(0.03);
  expect(worksheetPlainText(writeMathWorksheet(sheet))).toContain("v * x");
});

test("plotting a worksheet variable does not overwrite its value or the final answer", () => {
  const sheet = numeric();
  sheet.graphs = [
    {
      title: "일차함수",
      expression: "2*x+3",
      variable: "x",
      min: -2,
      max: 6,
      xUnit: "",
      yUnit: "",
      point: "x",
    },
  ] as typeof sheet.graphs;
  const result = evaluateMathWorksheet(sheet);
  expect(result.graphs[0].point).toEqual({ x: 4, y: 11 });
  expect(result.answer.value).toBe("4");
  expect(result.scope.get("x")).toBe(4);
  expect(result.checks[0].status).toBe("pass");
});

test("graphs distinguish partial domains and split a discontinuity between samples", async () => {
  const { evaluateWorksheetGraph } =
    await import("../src/lib/math-worksheet-graph");
  const { createWorksheetGraph } = await import("../src/lib/math-worksheet");
  const graph = createWorksheetGraph();
  graph.expression = "sqrt(x)";
  let result = evaluateWorksheetGraph(graph, new Map());
  expect(result.error).toBeUndefined();
  expect(result.points.some((p) => p === null)).toBe(true);
  expect(result.points.some((p) => p && p.x > 0)).toBe(true);
  graph.expression = "1 / (x - 0.013)";
  graph.min = -1;
  graph.max = 1;
  result = evaluateWorksheetGraph(graph, new Map());
  expect(result.error).toBeUndefined();
  expect(result.points.some((p) => p === null)).toBe(true);
  for (let i = 1; i < result.points.length; i++) {
    const a = result.points[i - 1],
      b = result.points[i];
    if (a && b) expect(a.x < 0.013 && b.x > 0.013).toBe(false);
  }
});

test("invalid graph formulas, ranges and incompatible units prevent saving", () => {
  const sheet = createMathWorksheet();
  for (const patch of [
    { expression: "missing_value * x" },
    { expression: "x = 9" },
    { variable: "sin" },
    { min: 10, max: -10 },
    { yUnit: "kg" },
    { expression: "sqrt(-1)" },
  ]) {
    const candidate = { ...sheet, graphs: [{ ...sheet.graphs![0], ...patch }] };
    const result = evaluateMathWorksheet(candidate);
    expect(result.graphs[0].error, JSON.stringify(patch)).toBeTruthy();
    expect(result.valid).toBe(false);
  }
  expect(
    readMathWorksheet(
      JSON.stringify({ ...sheet, graphs: [{ title: "incomplete" }] }),
    ),
  ).toBeNull();
  expect(
    readMathWorksheet(
      JSON.stringify({ ...sheet, graphs: Array(4).fill(sheet.graphs![0]) }),
    ),
  ).toBeNull();
});

test("a point outside the domain is explained without removing the valid graph", () => {
  const sheet = numeric();
  sheet.graphs = [
    {
      title: "제곱근",
      expression: "sqrt(x)",
      variable: "x",
      min: -2,
      max: 6,
      xUnit: "",
      yUnit: "",
      point: "-1",
    },
  ] as typeof sheet.graphs;
  const result = evaluateMathWorksheet(sheet);
  expect(result.graphs[0].error).toBeUndefined();
  expect(result.graphs[0].pointError).toBeTruthy();
  expect(result.graphs[0].point).toBeUndefined();
  expect(result.graphs[0].pointX).toBe(-1);
  expect(result.valid).toBe(true);
});

test("later step references and upstream mistakes identify the place to fix", () => {
  const sheet = numeric();
  sheet.steps = [
    { name: "first", expression: "later * 2", note: "" },
    { name: "later", expression: "2", note: "" },
  ];
  expect(evaluateMathWorksheet(sheet).steps[0].error).toContain(
    "앞에 놓으세요",
  );
  sheet.steps = [
    { name: "first", expression: "missing", note: "" },
    { name: "later", expression: "first * 2", note: "" },
  ];
  expect(evaluateMathWorksheet(sheet).steps[1].error).toContain(
    "앞 단계 first",
  );
});

test("quadratic exploration keeps fixed axes as coefficients change and persists slider ranges", async () => {
  const { createQuadraticWorksheet } =
    await import("../src/lib/math-worksheet");
  const sheet = createQuadraticWorksheet();
  let result = evaluateMathWorksheet(sheet);
  expect(result.valid).toBe(true);
  expect(result.graphs[0].yMin).toBe(-30);
  expect(result.graphs[0].yMax).toBe(30);
  sheet.variables[0].value = "-2";
  result = evaluateMathWorksheet(sheet);
  expect(result.answer.value).toBe("-8");
  expect(result.graphs[0].point).toEqual({ x: 2, y: -8 });
  expect(result.graphs[0].yMin).toBe(-30);
  expect(result.checks[0].status).toBe("pass");
  expect(
    readMathWorksheet(writeMathWorksheet(sheet))!.variables[0].range,
  ).toEqual({ min: -3, max: 3, step: 0.25 });
  sheet.variables[0].range!.step = 0;
  expect(evaluateMathWorksheet(sheet).valid).toBe(false);
  sheet.variables[0].range!.step = 0.25;
  sheet.graphs![0].yMax = -40;
  expect(evaluateMathWorksheet(sheet).graphs[0].error).toContain("세로축");
});

test("scoped suggestions prefer current variables over matching dictionary entries", async () => {
  const { getSuggestions } = await import("../src/lib/math-catalog");
  const entries = getSuggestions("tra", 3, [
    {
      key: "travel",
      kind: "variable",
      label: "거리",
      detail: "60 m",
      category: "변수",
      example: "travel",
    },
  ]).entries;
  expect(entries[0].key).toBe("travel");
  expect(entries[0].detail).toBe("60 m");
});

test("zero and constant graphs retain a usable finite vertical range", async () => {
  const { createWorksheetGraph } = await import("../src/lib/math-worksheet");
  const { evaluateWorksheetGraph } =
    await import("../src/lib/math-worksheet-graph");
  for (const expression of ["0", "5", "-5"]) {
    const graph = { ...createWorksheetGraph(), expression };
    const result = evaluateWorksheetGraph(graph, new Map());
    expect(result.error).toBeUndefined();
    expect(result.yMax).toBeGreaterThan(result.yMin);
    expect(result.yMin).toBeLessThan(Number(expression));
    expect(result.yMax).toBeGreaterThan(Number(expression));
  }
});
