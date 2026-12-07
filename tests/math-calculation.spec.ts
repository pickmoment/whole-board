import { expect, test } from "@playwright/test";
import { evaluateCalculation } from "../src/lib/math-calculation";
import { isGraphExpression } from "../src/lib/math-catalog";
import { validateAITool, AI_TOOL_GUIDE } from "../src/lib/ai-tools";

const values = (text: string) => evaluateCalculation(text).map((r) => r.value);

test("sequential calculations recalculate, skip blanks and allow independent restarts", () => {
  expect(values("100 * 2\n+ 50\n/ 5\nsqrt(ans)")).toEqual([
    "200",
    "250",
    "50",
    "7.07106781187",
  ]);
  expect(values("50 * 2\n+ 50\n/ 5")).toEqual(["100", "150", "30"]);
  expect(values("\n-5\n\n+ 10\n(-2)\n^ 3")).toEqual([
    "",
    "-5",
    "",
    "5",
    "-2",
    "-8",
  ]);
});

test("typed fractions, units, matrices and complex results retain precision", () => {
  expect(values("fraction(1, 3)\n* 3")).toEqual(["1/3", "1/1"]);
  expect(values("1 m\n+ 50 cm\nans to cm")).toEqual(["1 m", "1.5 m", "150 cm"]);
  expect(values("[1, 2; 3, 4]\n* 2\ndet(ans)")).toEqual([
    "[[1, 2], [3, 4]]",
    "[[2, 4], [6, 8]]",
    "-8",
  ]);
  expect(values("sqrt(-1)\n^ 2")).toEqual(["i", "-1"]);
  expect(values("1 / 3\n* 3")).toEqual(["0.333333333333", "1"]);
});

test("errors invalidate dependent lines, independent rows can recover, and limits apply", () => {
  const rows = evaluateCalculation("10\n1 / 0\n+ 2\nans * 3\n5\n+ 1");
  expect(rows.slice(1, 4).every((r) => r.error)).toBe(true);
  expect(rows[2].error).toContain("이전 줄");
  expect(rows.slice(4).map((r) => r.value)).toEqual(["5", "6"]);
  for (const text of [
    "ans + 2",
    "a = 3\n+ 2",
    "2; 3\n+ 1",
    "import(1)\n+ 2",
    "1\n".repeat(41),
    "1".repeat(2001),
  ])
    expect(
      evaluateCalculation(text).some((r) => r.error),
      text,
    ).toBe(true);
});

test("AI validation accepts chains and rejects broken chains", () => {
  const node = {
    id: "calc",
    type: "math" as const,
    x: 0,
    y: 0,
    w: 360,
    h: 300,
    color: "#ffffff",
    text: "100 * 2\n+ 50\n/ 5",
  };
  expect(() => validateAITool(node)).not.toThrow();
  expect(() => validateAITool({ ...node, text: "100\nans / 0" })).toThrow();
  expect(AI_TOOL_GUIDE).toContain("ans refers to the previous");
  expect(isGraphExpression("sin(x)")).toBe(true);
  expect(isGraphExpression('derivative("x^2", "x")\n2 + 2')).toBe(false);
});
