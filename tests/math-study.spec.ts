import { expect, test } from "@playwright/test";
import { evaluateMathStudy, integrateReal } from "../src/lib/math-study";
import {
  createMathStudy,
  STUDY_KINDS,
  isMathStudy,
} from "../src/lib/math-study-types";
import {
  createMathWorksheet,
  readMathWorksheet,
  writeMathWorksheet,
} from "../src/lib/math-worksheet";
import { evaluateMathWorksheet } from "../src/lib/math-worksheet-evaluation";
const scope = () => new Map<string, unknown>();
const run = (kind: Parameters<typeof createMathStudy>[0], patch = {}) =>
  evaluateMathStudy({ ...createMathStudy(kind), ...patch }, scope());

for (const kind of STUDY_KINDS)
  test(`the ${kind} example evaluates and persists as native worksheet data`, () => {
    const tool = createMathStudy(kind);
    const result = evaluateMathStudy(tool, scope());
    expect(result.error, JSON.stringify(result)).toBeUndefined();
    expect(result.rows.length).toBeGreaterThan(0);
    const sheet = {
      ...createMathWorksheet(),
      variables: [],
      steps: [],
      checks: [],
      answer: "",
      graphs: [],
      studies: [tool],
    };
    expect(readMathWorksheet(writeMathWorksheet(sheet))).toEqual(sheet);
    expect(evaluateMathWorksheet(sheet).valid).toBe(true);
  });

test("fractions retain exact rational arithmetic including signed decimals", () => {
  expect(run("algebra").rows[0].value).toBe("1/2");
  expect(run("algebra", { expression: "0.1 + 0.2" }).rows[0].value).toBe(
    "3/10",
  );
  expect(run("algebra", { expression: "(1/3)^2" }).rows[0].value).toBe("1/9");
  expect(run("algebra", { expression: "1/0" }).error).toBeTruthy();
});

test("symbolic tools expand, simplify and factor without replacing the chosen unknown", () => {
  const local = new Map<string, unknown>([
    ["a", 2],
    ["x", 7],
  ]);
  const tool = createMathStudy("algebra");
  expect(
    evaluateMathStudy(
      { ...tool, operation: "simplify", expression: "a*x+3*x" },
      local,
    ).rows[0].value,
  ).toContain("5");
  expect(
    run("algebra", { operation: "expand", expression: "(x+1)^3" }).rows[0]
      .value,
  ).toContain("x ^ 3");
  const result = run("algebra", {
    operation: "factor",
    expression: "x^2-5*x+6",
  });
  expect(result.rows[0].value).toContain("2");
  expect(result.rows[0].value).toContain("3");
});

test("equations handle linear, rational, irrational, complex and repeated roots and degenerate cases", () => {
  const roots = (expression: string) => run("equation", { expression });
  expect(roots("2*x+3=11").rows.find((r) => r.label === "x")?.value).toBe("4");
  expect(roots("3*x=1").rows.find((r) => r.label === "x")?.value).toBe("1/3");
  expect(
    roots("x^2=2")
      .rows.filter((r) => /^x[12]$/.test(r.label))
      .every((r) => r.value.includes("sqrt")),
  ).toBe(true);
  expect(
    roots("x^2+1=0")
      .rows.filter((r) => r.label.includes("검산"))
      .every((r) => r.value.includes("만족")),
  ).toBe(true);
  expect(roots("(x-2)^2=0").rows.filter((r) => r.label === "x")).toHaveLength(
    1,
  );
  expect(roots("0*x=0").rows.some((r) => r.value.includes("모든 수"))).toBe(
    true,
  );
  expect(roots("0*x=1").rows.some((r) => r.value === "해 없음")).toBe(true);
  for (const source of ["x^3=1", "1/x=1", "sin(x)=0", "x=x=1"])
    expect(roots(source).error, source).toBeTruthy();
});

test("systems solve rational coefficients and distinguish inconsistency from dependent equations", () => {
  const result = run("system");
  expect(result.rows.slice(0, 2).map((r) => r.value)).toEqual(["2", "1"]);
  expect(result.rows.at(-1)?.value).toContain("모든 원래");
  expect(
    run("system", { expression: "[1, 1; 2, 2]", secondary: "[1, 3]" }).rows[0]
      .value,
  ).toContain("해 없음");
  expect(
    run("system", { expression: "[1, 1; 2, 2]", secondary: "[1, 2]" }).rows[0]
      .value,
  ).toContain("무수히");
  expect(
    run("system", { expression: "[1, 1; 2, 2]", secondary: "[1]" }).error,
  ).toBeTruthy();
});

test("inequality intervals include correct boundaries and isolated repeated roots", () => {
  expect(run("inequality").rows[0].value).toBe("[2, 3]");
  expect(run("inequality", { expression: "x^2-1>0" }).rows[0].value).toBe(
    "(−∞, -1) ∪ (1, ∞)",
  );
  expect(run("inequality", { expression: "x^2<=0" }).rows[0].value).toBe("{0}");
  expect(run("inequality", { expression: "x^2>=0" }).rows[0].value).toBe(
    "(−∞, ∞)",
  );
  expect(run("inequality", { expression: "x^2<0" }).rows[0].value).toBe(
    "해 없음",
  );
  expect(run("inequality", { expression: "-2*x < 4" }).rows[0].value).toBe(
    "(-2, ∞)",
  );
});

test("function comparisons share axes and show intersections, intercepts and the vertex", () => {
  const result = run("functions");
  expect(result.plots?.[0].value.overlays).toHaveLength(1);
  expect(result.rows.find((r) => r.label === "교점")?.value).toContain(
    "(-1, 1)",
  );
  expect(result.rows.find((r) => r.label === "교점")?.value).toContain(
    "(3, 9)",
  );
  expect(result.rows.find((r) => r.label.includes("꼭짓점"))?.value).toBe(
    "(0, 0)",
  );
  expect(result.plots?.[0].value.features?.length).toBeGreaterThan(2);
  const discontinuous = run("functions", {
    expression: "1/(x-0.013)",
    secondary: "",
    min: -1,
    max: 1,
  });
  expect(discontinuous.rows[0].value).toContain("없음");
});

test("calculus computes the derivative and tangent and separates signed integral from area", () => {
  const derivative = run("calculus");
  expect(derivative.rows[0].value).toBe("2 * x");
  expect(derivative.rows[1].value).toBe("2");
  expect(derivative.plots?.[0].value.overlays?.[0].label).toBe("접선");
  const integral = run("calculus", {
    operation: "integral",
    expression: "x",
    min: -1,
    max: 1,
  });
  expect(Number(integral.rows[0].value)).toBeCloseTo(0);
  expect(Number(integral.rows[1].value)).toBeCloseTo(1);
  expect(integral.plots?.[0].value.shade).toBe(true);
  expect(integrateReal((x) => x * x, 0, 2)).toBeCloseTo(8 / 3, 8);
  expect(
    run("calculus", {
      operation: "integral",
      expression: "1/x",
      min: -1,
      max: 1,
    }).error,
  ).toBeTruthy();
});

test("matrix, complex, boolean and symbolic worksheet results are supported and checked by type", () => {
  const sheet = {
    ...createMathWorksheet(),
    variables: [],
    steps: [{ name: "result", expression: "inv([1, 2; 3, 4])", note: "" }],
    answer: "result",
    graphs: [],
    checks: [
      { left: "result * [1, 2; 3, 4]", right: "[1, 0; 0, 1]", note: "" },
    ],
  };
  expect(evaluateMathWorksheet(sheet).valid).toBe(true);
  expect(evaluateMathWorksheet(sheet).checks[0].status).toBe("pass");
  for (const source of [
    "sqrt(-1)",
    "3 > 2",
    'derivative("x^2", "x")',
    "fraction(1,3)",
  ]) {
    const result = evaluateMathWorksheet({
      ...sheet,
      checks: [],
      steps: [{ name: "result", expression: source, note: "" }],
    });
    expect(result.valid, source + JSON.stringify(result)).toBe(true);
  }
});

test("statistics distinguish population and sample variance and calculate binomial probability", () => {
  const result = run("statistics");
  expect(result.rows.find((r) => r.label === "평균")?.value).toBe("5");
  expect(result.rows.find((r) => r.label === "모분산")?.value).toBe("4");
  expect(
    Number(result.rows.find((r) => r.label.includes("표본분산"))?.value),
  ).toBeCloseTo(32 / 7);
  const probability = run("statistics", {
    operation: "binomial",
    expression: "10",
    secondary: "0.5",
    point: "3",
  });
  expect(Number(probability.rows[0].value)).toBeCloseTo(120 / 1024);
  expect(
    run("statistics", {
      operation: "binomial",
      expression: "10",
      secondary: "2",
      point: "3",
    }).error,
  ).toBeTruthy();
  expect(
    run("statistics", { expression: "[1]" }).rows.some((r) =>
      r.value.includes("NaN"),
    ),
  ).toBe(false);
});

test("malformed and mutating tools are rejected without stale outputs", () => {
  expect(isMathStudy({ ...createMathStudy("algebra"), operation: "bad" })).toBe(
    false,
  );
  expect(isMathStudy({ ...createMathStudy("functions"), max: Infinity })).toBe(
    false,
  );
  for (const expression of ["x=9", "1;2", 'evaluate("1+1")'])
    expect(run("linear", { expression }).error).toBeTruthy();
});

test("fraction calculations reject undefined symbols and handle scientific notation and integer powers", () => {
  expect(run("algebra", { expression: "x" }).error).toBeTruthy();
  expect(run("algebra", { expression: "1e-7 + 2e-7" }).rows[0].value).toBe(
    "3/10000000",
  );
  expect(run("algebra", { expression: "2^16" }).rows[0].value).toBe("65536");
  expect(run("algebra", { expression: "2^(-3)" }).rows[0].value).toBe("1/8");
  expect(
    run("algebra", { operation: "simplify", expression: "sqrt(2)+sqrt(2)" })
      .rows[0].value,
  ).toContain("sqrt(2)");
  expect(
    run("algebra", { operation: "simplify", expression: "sqrt(2)+sqrt(2)" })
      .rows[0].value,
  ).not.toContain("2.828");
});

test("polynomial inequality intervals agree with direct evaluation over a coefficient grid", () => {
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++)
      for (let c = -2; c <= 2; c++)
        for (const relation of ["<", "<=", ">", ">="]) {
          const source = `${a}*x^2+(${b})*x+(${c}) ${relation} 0`;
          const result = run("inequality", { expression: source });
          expect(result.error, source).toBeUndefined();
          for (const x of [-5, -2, -1, 0, 1, 2, 5]) {
            const v = a * x * x + b * x + c;
            const expected =
              relation === "<"
                ? v < 0
                : relation === "<="
                  ? v <= 0
                  : relation === ">"
                    ? v > 0
                    : v >= 0;
            const actual = result.intervals!.some(
              (i) =>
                (i.lo === null || x > i.lo || (i.loClosed && x === i.lo)) &&
                (i.hi === null || x < i.hi || (i.hiClosed && x === i.hi)),
            );
            expect(actual, `${source}, x=${x}`).toBe(expected);
          }
        }
});

test("numerical analysis handles touching roots, coincident functions and oscillatory integrands", () => {
  const touching = run("functions", {
    expression: "(sin(x-0.123))^2",
    secondary: "",
    min: -1,
    max: 1,
  });
  expect(touching.rows[0].value).toContain("0.123");
  expect(
    run("functions", { expression: "sin(x)", secondary: "sin(x)" }).rows.find(
      (r) => r.label === "교점",
    )?.value,
  ).toContain("무수히");
  expect(
    run("functions", { expression: "0", secondary: "" }).rows[0].value,
  ).toContain("모든 점");
  expect(integrateReal((x) => Math.sin(x), 0, Math.PI)).toBeCloseTo(2, 8);
  expect(
    integrateReal((x) => Math.abs(Math.sin(32 * Math.PI * x)), 0, 1),
  ).toBeCloseTo(2 / Math.PI, 7);
  expect(
    run("calculus", {
      operation: "integral",
      expression: "1/(x-0.13)",
      min: -1,
      max: 1,
    }).error,
  ).toBeTruthy();
});

test("matrix limits and malformed right hand sides are enforced and tiny probabilities stay nonzero", () => {
  expect(run("system", { secondary: "[5, 9; 1, 9]" }).error).toBeTruthy();
  expect(run("linear", { expression: "ones(401)" }).error).toContain("400");
  const tiny = run("statistics", {
    operation: "binomial",
    expression: "1000",
    secondary: "0.001",
    point: "500",
  });
  expect(tiny.error).toBeUndefined();
  expect(tiny.rows[0].value).not.toBe("0");
  expect(tiny.rows[0].value).toContain("e-");
});

test("directed integral limits preserve signs while geometric area stays nonnegative", () => {
  const reversed = run("calculus", {
    operation: "integral",
    expression: "x^2",
    min: 2,
    max: 0,
  });
  expect(reversed.error).toBeUndefined();
  expect(Number(reversed.rows[0].value)).toBeCloseTo(-8 / 3, 8);
  expect(Number(reversed.rows[1].value)).toBeCloseTo(8 / 3, 8);
  const equal = run("calculus", {
    operation: "integral",
    expression: "x^2",
    min: 1,
    max: 1,
  });
  expect(equal.error).toBeUndefined();
  expect(equal.rows.map((r) => r.value)).toEqual(["0", "0"]);
});

test("systems preserve decimal arithmetic inside literal coefficients", () => {
  const result = run("system", {
    expression: "[0.1+0.2, 0; 0, 1]",
    secondary: "[0.3, 1]",
  });
  expect(result.error).toBeUndefined();
  expect(result.rows.slice(0, 2).map((r) => r.value)).toEqual(["1", "1"]);
});

test("exact fraction literals preserve integers beyond binary floating point precision", () => {
  const result = run("algebra", {
    expression: "9007199254740993 - 9007199254740992",
  });
  expect(result.error).toBeUndefined();
  expect(result.rows[0].value).toBe("1");
  expect(run("algebra", { expression: "(10^100)^100" }).error).toBeTruthy();
});
