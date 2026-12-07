import { expect, test } from "@playwright/test";
import {
  WORKSHEET_EXAMPLES,
  WORKSHEET_EXAMPLE_CATEGORIES,
  createWorksheetExample,
} from "../src/lib/math-worksheet-examples";
import { evaluateMathWorksheet } from "../src/lib/math-worksheet-evaluation";
import {
  readMathWorksheet,
  writeMathWorksheet,
} from "../src/lib/math-worksheet";
import { prepareAIProposal } from "../src/lib/ai";
import { AI_TOOL_GUIDE } from "../src/lib/ai-tools";

for (const example of WORKSHEET_EXAMPLES)
  test(`${example.id} is a complete, verified, persistable solution accepted by AI validation`, () => {
    const sheet = example.create();
    expect(sheet.problem.trim().length).toBeGreaterThan(15);
    expect(sheet.variables.length).toBeGreaterThan(0);
    expect(sheet.steps.every((s) => s.note.trim())).toBe(true);
    expect(sheet.steps.length).toBeGreaterThan(0);
    expect(sheet.checks.length).toBeGreaterThan(0);
    const evaluation = evaluateMathWorksheet(sheet);
    expect(evaluation.valid, JSON.stringify(evaluation)).toBe(true);
    expect(
      evaluation.checks.every((c) => c.status === "pass"),
      JSON.stringify(evaluation.checks),
    ).toBe(true);
    const text = writeMathWorksheet(sheet);
    expect(readMathWorksheet(text)).toEqual(sheet);
    const proposal = prepareAIProposal(
      {
        nodes: [
          {
            id: example.id,
            type: "math",
            text,
            x: 0,
            y: 0,
            w: 520,
            h: 850,
            color: "#ffffff",
            autoFit: "both",
          },
        ],
        edges: [],
      },
      { title: "AI 예제", nodes: [], edges: [] },
      "add",
      [],
    );
    expect(readMathWorksheet(proposal.doc.nodes[0].text)).toEqual(sheet);
  });

test("examples cover all expanded study operations and each factory returns a fresh draft", () => {
  expect(new Set(WORKSHEET_EXAMPLES.map((e) => e.category))).toEqual(
    new Set(WORKSHEET_EXAMPLE_CATEGORIES),
  );
  const operations = new Set(
    WORKSHEET_EXAMPLES.flatMap((e) =>
      (e.create().studies ?? []).map((t) => `${t.kind}:${t.operation}`),
    ),
  );
  for (const op of [
    "algebra:fraction",
    "algebra:simplify",
    "algebra:expand",
    "algebra:factor",
    "equation:solve",
    "system:solve",
    "inequality:solve",
    "functions:compare",
    "calculus:derivative",
    "calculus:integral",
    "linear:calculate",
    "statistics:summary",
    "statistics:binomial",
  ])
    expect(operations.has(op), op).toBe(true);
  const first = createWorksheetExample("fractions");
  first.variables[0].value = "0";
  expect(createWorksheetExample("fractions").variables[0].value).toBe(
    "fraction(1, 3)",
  );
  expect(() => createWorksheetExample("missing")).toThrow();
});

test("AI receives complete expanded worked examples and rejects invalid tool output before preview", () => {
  expect(AI_TOOL_GUIDE).toContain("이차방정식의 두 근");
  expect(AI_TOOL_GUIDE).toContain("정적분과 넓이");
  expect(AI_TOOL_GUIDE).toContain("actual calculation steps");
  for (const id of [
    "quadratic-equation",
    "integral-area",
    "binomial-probability",
  ]) {
    const sheet = createWorksheetExample(id);
    sheet.studies![0].operation = "unsupported";
    expect(() =>
      prepareAIProposal(
        {
          nodes: [
            {
              id,
              type: "math",
              text: writeMathWorksheet(sheet),
              x: 0,
              y: 0,
              w: 520,
              h: 850,
              color: "#ffffff",
            },
          ],
          edges: [],
        },
        { title: "AI", nodes: [], edges: [] },
        "add",
        [],
      ),
    ).toThrow(/수학 풀이/);
  }
});
