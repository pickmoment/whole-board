import {
  derivative,
  SymbolNode,
  isFunctionNode,
  isArrayNode,
  simplify,
  rationalize,
  fraction,
  isMatrix,
  isFraction,
  mean,
  median,
  variance,
  std,
  min as mathMin,
  max as mathMax,
  type Fraction,
  type MathNode,
} from "mathjs";
import {
  worksheetExpression as expression,
  worksheetNumber as real,
  worksheetMessage,
  validWorksheetName,
} from "./math-worksheet-expression";
import {
  displayMathValue,
  finiteMathValue,
  mathValueNotation,
} from "./math-values";
import {
  difference,
  exactFraction,
  exactExpressionNode,
  fractionText as ft,
  parseRelation,
  polynomial,
  polynomialText,
  solvePolynomial,
  type ExactRoot,
} from "./math-polynomial";
import { isMathStudy, type MathStudy } from "./math-study-types";
import type { WorksheetGraph } from "./math-worksheet";
import {
  evaluateWorksheetGraph,
  type GraphPoint,
  type WorksheetGraphValue,
} from "./math-worksheet-graph";

export type StudyRow = {
  label: string;
  value: string;
  notation?: string;
  approximate?: boolean;
};
export type StudyInterval = {
  lo: number | null;
  hi: number | null;
  loClosed: boolean;
  hiClosed: boolean;
  loLabel: string;
  hiLabel: string;
};
export type StudyPlot = { graph: WorksheetGraph; value: WorksheetGraphValue };
export type StudyResult = {
  rows: StudyRow[];
  notes: string[];
  intervals?: StudyInterval[];
  plots?: StudyPlot[];
  error?: string;
};
const row = (label: string, value: unknown, approximate = false): StudyRow => ({
  label,
  value: displayMathValue(value),
  notation: mathValueNotation(value),
  approximate,
});
const numeric = (source: string, scope: Map<string, unknown>) =>
  real(expression(source).compiled.evaluate(scope));
const approx = (value: number) => Number(value.toPrecision(10)).toString();
function range(tool: MathStudy) {
  if (!Number.isFinite(tool.max - tool.min) || tool.min >= tool.max)
    throw Error("범위의 최솟값은 최댓값보다 작아야 해요.");
}
function parameters(
  node: MathNode,
  variable: string,
  scope: Map<string, unknown>,
) {
  return node.transform((part) => {
    if (
      part.type === "SymbolNode" &&
      part.toString() !== variable &&
      scope.has(part.toString())
    ) {
      const value = scope.get(part.toString());
      if (typeof value === "number" || isFraction(value))
        return expression(`(${isFraction(value) ? ft(value) : String(value)})`)
          .node;
      throw Error("기호식의 계수에는 실수 또는 분수를 사용하세요.");
    }
    return part;
  });
}
function transformAlgebra(node: MathNode, expand: boolean): MathNode {
  const functions = new Map<string, MathNode>();
  const names = new Map<string, string>();
  const occupied = new Set(
    node.filter((p) => p.type === "SymbolNode").map((p) => p.toString()),
  );
  const held = node.transform((part) => {
    if (!isFunctionNode(part)) return part;
    const key = part.toString();
    let name = names.get(key);
    if (!name) {
      let i = functions.size;
      do {
        name = `held_function_${i++}`;
      } while (occupied.has(name));
      functions.set(name, part);
      names.set(key, name);
      occupied.add(name);
    }
    return new SymbolNode(name);
  });
  const result = expand ? rationalize(held) : simplify(held);
  return result.transform((part) =>
    part.type === "SymbolNode" && functions.has(part.toString())
      ? functions.get(part.toString())!
      : part,
  );
}
function functionAt(
  source: string,
  variable: string,
  scope: Map<string, unknown>,
) {
  const input = expression(source),
    local = new Map(scope);
  return (x: number) => {
    local.set(variable, x);
    return real(input.compiled.evaluate(local));
  };
}
function realRoots(
  source: string,
  variable: string,
  scope: Map<string, unknown>,
  low: number,
  high: number,
): number[] {
  try {
    return solvePolynomial(polynomial(source, variable, scope))
      .roots.filter(
        (r) => r.imaginary === undefined && r.value >= low && r.value <= high,
      )
      .map((r) => r.value);
  } catch {
    /* Other real functions use bounded numerical search. */
  }
  const f = functionAt(source, variable, scope),
    roots: number[] = [];
  const put = (x: number) => {
    try {
      if (
        Math.abs(f(x)) < 1e-7 &&
        !roots.some((r) => Math.abs(r - x) < 1e-6 * Math.max(1, Math.abs(x)))
      )
        roots.push(x);
    } catch {
      /* Outside domain. */
    }
  };
  let previous: { x: number; y: number } | undefined;
  for (let i = 0; i <= 600; i++) {
    const x = low + (high - low) * (i / 600);
    try {
      const y = f(x);
      if (y === 0) put(x);
      if (previous && Math.sign(previous.y) !== Math.sign(y)) {
        let a = previous.x,
          b = x,
          ya = previous.y;
        for (let j = 0; j < 55; j++) {
          const m = a + (b - a) / 2,
            ym = f(m);
          if (Math.sign(ya) === Math.sign(ym)) {
            a = m;
            ya = ym;
          } else b = m;
        }
        put(a + (b - a) / 2);
      }
      previous = { x, y };
    } catch {
      previous = undefined;
    }
  }
  // Include touching roots when a differentiable function never changes sign.
  try {
    const d = derivative(expression(source).node, variable).compile(),
      local = new Map(scope);
    let a = low,
      da = NaN;
    for (let i = 0; i <= 160; i++) {
      const b = low + ((high - low) * i) / 160;
      local.set(variable, b);
      const db = real(d.evaluate(local));
      if (Number.isFinite(da) && Math.sign(da) !== Math.sign(db)) {
        let l = a,
          h = b,
          dl = da;
        for (let j = 0; j < 45; j++) {
          const m = (l + h) / 2;
          local.set(variable, m);
          const dm = real(d.evaluate(local));
          if (Math.sign(dm) === Math.sign(dl)) {
            l = m;
            dl = dm;
          } else h = m;
        }
        put((l + h) / 2);
      }
      a = b;
      da = db;
    }
  } catch {
    /* A derivative is not available for every function. */
  }
  return roots.sort((a, b) => a - b).slice(0, 40);
}
function plot(
  tool: MathStudy,
  scope: Map<string, unknown>,
  source = tool.expression,
): StudyPlot {
  range(tool);
  const graph: WorksheetGraph = {
    title: "함수 탐구",
    expression: source,
    variable: tool.variable,
    min: tool.min,
    max: tool.max,
    xUnit: "",
    yUnit: "",
    point: tool.point,
  };
  const value = evaluateWorksheetGraph(graph, scope);
  if (value.error) throw Error(value.error);
  if (value.yUnit)
    throw Error(
      "이 수학 도구에는 단위 없는 실수 함수를 입력하세요. 단위가 있는 식은 별도의 함수 그래프에서 사용할 수 있어요.",
    );
  return { graph, value };
}
function overlay(
  base: StudyPlot,
  other: StudyPlot,
  label: string,
  color: string,
) {
  base.value.yMin = Math.min(base.value.yMin, other.value.yMin);
  base.value.yMax = Math.max(base.value.yMax, other.value.yMax);
  (base.value.overlays ??= []).push({
    label,
    color,
    points: other.value.points,
  });
}
export function integrateReal(
  f: (x: number) => number,
  a: number,
  b: number,
): number {
  if (a === b) return 0;
  if (a > b) return -integrateReal(f, b, a);
  let calls = 0;
  const at = (x: number) => {
    if (++calls > 12000)
      throw Error("적분이 수렴하지 않거나 함수가 너무 복잡해요.");
    return real(f(x));
  };
  const simpson = (lo: number, hi: number, l: number, m: number, h: number) =>
    ((hi - lo) / 6) * (l + 4 * m + h);
  const recurse = (
    lo: number,
    hi: number,
    l: number,
    m: number,
    h: number,
    whole: number,
    tolerance: number,
    depth: number,
  ): number => {
    const mid = lo + (hi - lo) / 2,
      lm = at(lo + (mid - lo) / 2),
      rm = at(mid + (hi - mid) / 2);
    const first = simpson(lo, mid, l, lm, m),
      second = simpson(mid, hi, m, rm, h),
      delta = first + second - whole;
    if (Math.abs(delta) <= 15 * tolerance) return first + second + delta / 15;
    if (!depth)
      throw Error(
        "적분의 오차를 충분히 줄이지 못했어요. 구간 안의 불연속점·특이점을 확인하세요.",
      );
    return (
      recurse(lo, mid, l, lm, m, first, tolerance / 2, depth - 1) +
      recurse(mid, hi, m, rm, h, second, tolerance / 2, depth - 1)
    );
  };
  // Start with several panels to avoid aliasing a periodic function into zero.
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    const lo = a + ((b - a) * (1 - Math.cos((Math.PI * i) / 16))) / 2,
      hi = a + ((b - a) * (1 - Math.cos((Math.PI * (i + 1)) / 16))) / 2;
    const l = at(lo),
      m = at(lo + (hi - lo) / 2),
      h = at(hi);
    sum += recurse(lo, hi, l, m, h, simpson(lo, hi, l, m, h), 1e-9 / 16, 36);
  }
  return real(sum);
}
function inequality(
  tool: MathStudy,
  scope: Map<string, unknown>,
  result: StudyResult,
) {
  const relation = parseRelation(tool.expression, true);
  const p = difference(
    polynomial(relation.left, tool.variable, scope),
    polynomial(relation.right, tool.variable, scope),
  );
  const solution = solvePolynomial(p),
    roots = solution.roots.filter((r) => r.imaginary === undefined);
  const accepts = (value: number) =>
    relation.relation === "<"
      ? value < 0
      : relation.relation === ">"
        ? value > 0
        : relation.relation === "<="
          ? value <= 0
          : value >= 0;
  const evaluate = (x: number) => {
    const probe = exactFraction(x);
    const value = p.reduceRight((sum, v) => sum.mul(probe).add(v), fraction(0));
    return value.n === 0n ? 0 : Number(value.s);
  };
  const intervals: StudyInterval[] = [];
  const boundaries: (ExactRoot | null)[] = [null, ...roots, null];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const lo = boundaries[i],
      hi = boundaries[i + 1];
    const probe =
      lo && hi
        ? lo.value + (hi.value - lo.value) / 2
        : lo
          ? lo.value + Math.max(1, Math.abs(lo.value))
          : hi
            ? hi.value - Math.max(1, Math.abs(hi.value))
            : 0;
    if (accepts(evaluate(probe)))
      intervals.push({
        lo: lo?.value ?? null,
        hi: hi?.value ?? null,
        loClosed: false,
        hiClosed: false,
        loLabel: lo?.exact ?? "−∞",
        hiLabel: hi?.exact ?? "∞",
      });
  }
  if (relation.relation.includes("="))
    roots.forEach((r) =>
      intervals.push({
        lo: r.value,
        hi: r.value,
        loClosed: true,
        hiClosed: true,
        loLabel: r.exact,
        hiLabel: r.exact,
      }),
    );
  intervals.sort(
    (a, b) =>
      (a.lo ?? -Infinity) - (b.lo ?? -Infinity) ||
      (a.hi ?? Infinity) - (b.hi ?? Infinity),
  );
  const merged: StudyInterval[] = [];
  for (const interval of intervals) {
    const last = merged.at(-1);
    if (last && last.hi === interval.lo && (last.hiClosed || interval.loClosed))
      Object.assign(last, {
        hi: interval.hi,
        hiLabel: interval.hiLabel,
        hiClosed: interval.hiClosed,
      });
    else merged.push({ ...interval });
  }
  result.intervals = merged;
  result.rows.push({
    label: "해의 범위",
    value: merged.length
      ? merged
          .map((v) =>
            v.lo === v.hi && v.lo !== null
              ? `{${v.loLabel}}`
              : `${v.loClosed ? "[" : "("}${v.loLabel}, ${v.hiLabel}${v.hiClosed ? "]" : ")"}`,
          )
          .join(" ∪ ")
      : "해 없음",
  });
  result.notes.push(
    "경계값으로 구간을 나누고 각 구간의 부호를 확인했어요. 빈 원은 경계 제외, 채운 원은 경계 포함이에요.",
  );
}
function solveSystem(
  tool: MathStudy,
  scope: Map<string, unknown>,
  result: StudyResult,
) {
  const array = (source: string) => {
    const input = expression(source);
    if (isArrayNode(input.node)) {
      const exact = (node: MathNode): unknown =>
        isArrayNode(node)
          ? node.items.map(exact)
          : polynomial(node.toString(), tool.variable, scope, 0)[0];
      return exact(exactExpressionNode(source));
    }
    const v = finiteMathValue(input.compiled.evaluate(scope));
    return isMatrix(v) ? v.toArray() : v;
  };
  const data = array(tool.expression),
    rhs = array(tool.secondary);
  if (
    !Array.isArray(data) ||
    data.length < 2 ||
    data.length > 6 ||
    !data.every((r) => Array.isArray(r) && r.length === data.length) ||
    !Array.isArray(rhs) ||
    rhs.length !== data.length
  )
    throw Error(
      "2×2부터 6×6까지의 정사각 계수 행렬과 같은 길이의 우변 벡터를 입력하세요.",
    );
  const n = data.length;
  if (rhs.some((v) => Array.isArray(v) && v.length !== 1))
    throw Error("우변은 1차원 벡터 또는 한 열짜리 벡터로 입력하세요.");
  const toFraction = exactFraction;
  const original: Fraction[][] = data.map((r, i) => [
    ...r.map(toFraction),
    toFraction(Array.isArray(rhs[i]) ? rhs[i][0] : rhs[i]),
  ]);
  const a = original.map((r) => [...r]);
  let pivotRow = 0;
  for (let column = 0; column < n && pivotRow < n; column++) {
    const pivot = a.findIndex((r, i) => i >= pivotRow && r[column].n !== 0n);
    if (pivot < 0) continue;
    [a[pivot], a[pivotRow]] = [a[pivotRow], a[pivot]];
    const divisor = a[pivotRow][column];
    a[pivotRow] = a[pivotRow].map((v) => v.div(divisor));
    for (let i = 0; i < n; i++)
      if (i !== pivotRow) {
        const factor = a[i][column];
        a[i] = a[i].map((v, j) => v.sub(a[pivotRow][j].mul(factor)));
      }
    result.notes.push(
      `${column + 1}번째 미지수의 계수를 1로 맞추고 다른 행에서 제거했어요.`,
    );
    pivotRow++;
  }
  if (a.some((r) => r.slice(0, n).every((v) => v.n === 0n) && r[n].n !== 0n)) {
    result.rows.push({
      label: "결과",
      value: "해 없음 · 서로 모순되는 조건입니다.",
    });
    return;
  }
  if (pivotRow < n) {
    result.rows.push({
      label: "결과",
      value: "해가 무수히 많음 · 독립적인 조건이 부족합니다.",
    });
    return;
  }
  const solution = a.map((r) => r[n]);
  solution.forEach((v, i) =>
    result.rows.push({ label: `x${i + 1}`, value: ft(v), notation: ft(v) }),
  );
  result.rows.push({
    label: "대입 검산",
    value: original.every((r) =>
      r
        .slice(0, n)
        .reduce((sum, v, i) => sum.add(v.mul(solution[i])), fraction(0))
        .equals(r[n]),
    )
      ? "모든 원래 방정식을 만족합니다."
      : "계산을 다시 확인하세요.",
  });
}
export function evaluateMathStudy(
  tool: MathStudy,
  scope: Map<string, unknown>,
): StudyResult {
  const result: StudyResult = { rows: [], notes: [] };
  try {
    if (!isMathStudy(tool))
      throw Error("수학 도구의 기능과 입력 범위를 확인하세요.");
    validWorksheetName(tool.variable);
    if (["functions", "calculus"].includes(tool.kind))
      tool = {
        ...tool,
        expression: tool.expression.replace(/^\s*y\s*=\s*/, ""),
        secondary: tool.secondary.replace(/^\s*y\s*=\s*/, ""),
      };
    if (tool.kind === "algebra") {
      if (tool.operation === "fraction") {
        const value = polynomial(tool.expression, tool.variable, scope, 0)[0];
        result.rows.push(
          { label: "정확한 값", value: ft(value), notation: ft(value) },
          row("소수 근삿값", Number(value.valueOf()), true),
        );
      } else if (tool.operation === "factor") {
        const p = polynomial(tool.expression, tool.variable, scope),
          solution = solvePolynomial(p);
        const leading = ft(p.at(-1)!);
        const factors = solution.roots.map(
          (r) => `(${tool.variable} - (${r.exact}))`,
        );
        if (p.length === 3 && solution.roots.length === 1)
          factors.push(factors[0]);
        result.rows.push({
          label: "인수분해",
          value: factors.length
            ? `${leading} * ${factors.join(" * ")}`
            : polynomialText(p, tool.variable),
          notation: factors.length
            ? `${leading} * ${factors.join(" * ")}`
            : polynomialText(p, tool.variable),
        });
        result.notes.push(
          "일차·이차 다항식을 다루며, 실근이 없으면 복소수 범위의 인수를 표시해요.",
        );
      } else {
        const node = parameters(
          expression(tool.expression).node,
          tool.variable,
          scope,
        );
        if (tool.operation === "expand")
          polynomial(tool.expression, tool.variable, scope, 8);
        const value = transformAlgebra(node, tool.operation === "expand");
        result.rows.push(
          row(tool.operation === "expand" ? "전개한 식" : "정리한 식", value),
        );
        result.notes.push(
          "입력 식이 정의되는 범위에서 사용하세요. 약분으로 없어진 분모의 0 조건은 원래 식에 남아 있어요.",
        );
      }
    } else if (tool.kind === "equation") {
      const relation = parseRelation(tool.expression);
      const p = difference(
        polynomial(relation.left, tool.variable, scope),
        polynomial(relation.right, tool.variable, scope),
      );
      const solved = solvePolynomial(p);
      result.rows.push({
        label: "양변을 정리한 식",
        value: `${polynomialText(p, tool.variable)} = 0`,
        notation: `${polynomialText(p, tool.variable)} == 0`,
      });
      if (solved.discriminant !== undefined)
        result.rows.push({
          label: "판별식 D = b² − 4ac",
          value: solved.discriminant,
          notation: solved.discriminant,
        });
      if (!solved.roots.length)
        result.rows.push({
          label: "해",
          value: solved.all ? "모든 수 · 항등식" : "해 없음",
        });
      solved.roots.forEach((r, i) => {
        result.rows.push({
          label: `${tool.variable}${solved.roots.length > 1 ? i + 1 : ""}`,
          value: r.exact,
          notation: r.exact,
        });
        const verifyScope = new Map(scope);
        verifyScope.set(
          tool.variable,
          expression(r.exact).compiled.evaluate(scope),
        );
        const residual = expression(
          `(${relation.left})-(${relation.right})`,
        ).compiled.evaluate(verifyScope);
        const magnitude =
          typeof residual === "number"
            ? Math.abs(residual)
            : real(
                expression(
                  `abs((${relation.left})-(${relation.right}))`,
                ).compiled.evaluate(verifyScope),
              );
        result.rows.push({
          label: `해 ${i + 1} 대입 검산`,
          value:
            magnitude <= 1e-7 * Math.max(1, Math.abs(r.value))
              ? "원래 방정식을 만족합니다."
              : "수치 정밀도 안에서 검산하지 못했어요.",
        });
      });
      result.notes.push(
        p.length === 3
          ? "ax² + bx + c = 0으로 정리하고 근의 공식을 적용했어요. 중근은 한 번만 표시해요."
          : p.length === 2
            ? "같은 항을 모은 뒤 미지수의 계수로 나누었어요."
            : "미지수 항이 사라져 상수끼리 비교했어요. 양변이 항상 같으면 항등식이고, 서로 다르면 해가 없어요.",
      );
      const graph = plot(tool, scope, polynomialText(p, tool.variable));
      graph.graph.title = "양변의 차와 방정식의 실근";
      graph.value.features = solved.roots
        .filter((r) => r.imaginary === undefined)
        .map((r) => ({ x: r.value, y: 0, label: "실근" }));
      result.plots = [graph];
      if (solved.roots.some((r) => r.imaginary !== undefined))
        result.notes.push(
          "허근은 실수 그래프의 가로축 절편으로 나타나지 않아요.",
        );
    } else if (tool.kind === "system") solveSystem(tool, scope, result);
    else if (tool.kind === "inequality") inequality(tool, scope, result);
    else if (tool.kind === "functions") {
      const base = plot(tool, scope),
        second = tool.secondary.trim();
      base.graph.title = second ? "두 함수 비교" : "함수 특징점";
      if (second)
        overlay(
          base,
          plot(tool, scope, second),
          `g(${tool.variable}) = ${second}`,
          "#587fbb",
        );
      const identicallyZero = (source: string) => {
        try {
          return (
            simplify(
              parameters(expression(source).node, tool.variable, scope),
            ).toString() === "0"
          );
        } catch {
          return false;
        }
      };
      const zeros = realRoots(
        tool.expression,
        tool.variable,
        scope,
        tool.min,
        tool.max,
      );
      const f = functionAt(tool.expression, tool.variable, scope);
      base.value.features = zeros.map((x) => ({ x, y: 0, label: "절편" }));
      result.rows.push({
        label: "f의 가로축 절편",
        value: identicallyZero(tool.expression)
          ? "정의역의 모든 점에서 y = 0"
          : zeros.length
            ? zeros.map((x) => `(${approx(x)}, 0)`).join(", ")
            : "탐색된 절편 없음",
        approximate: true,
      });
      if (tool.min <= 0 && tool.max >= 0) {
        try {
          result.rows.push(row("f의 세로축 절편", f(0), true));
        } catch {
          result.notes.push("0에서 함수가 정의되지 않아 세로축 절편이 없어요.");
        }
      }
      if (second) {
        const xs = realRoots(
          `(${tool.expression})-(${second})`,
          tool.variable,
          scope,
          tool.min,
          tool.max,
        );
        result.rows.push({
          label: "교점",
          value: identicallyZero(`(${tool.expression})-(${second})`)
            ? "공통 정의역에서 교점이 무수히 많습니다."
            : xs.length
              ? xs.map((x) => `(${approx(x)}, ${approx(f(x))})`).join(", ")
              : "탐색된 교점 없음",
          approximate: true,
        });
        base.value.features.push(
          ...xs.map((x) => ({ x, y: f(x), label: "교점" })),
        );
      }
      try {
        const p = polynomial(tool.expression, tool.variable, scope);
        if (p.length === 3 && p[2].n !== 0n) {
          const x = Number(p[1].neg().div(p[2].mul(2)).valueOf()),
            y = f(x);
          result.rows.push({
            label: "포물선의 꼭짓점",
            value: `(${approx(x)}, ${approx(y)})`,
            approximate: true,
          });
          if (x >= tool.min && x <= tool.max)
            base.value.features.push({ x, y, label: "꼭짓점" });
        }
      } catch {
        /* General functions still support bounded numerical intersections. */
      }
      result.plots = [base];
      result.notes.push(
        "절편·교점은 지정한 가로축 구간의 수치 탐색 결과예요. 복잡하거나 진동이 빠른 함수의 모든 해를 보장하지 않아요. 같은 함수는 교점이 무수히 많아요.",
      );
    } else if (tool.kind === "calculus") {
      const node = parameters(
        expression(tool.expression).node,
        tool.variable,
        scope,
      );
      const f = functionAt(tool.expression, tool.variable, scope);
      if (tool.operation === "integral" && tool.min === tool.max) {
        result.rows.push(
          row("부호 있는 정적분", 0),
          row("가로축과 사이의 넓이", 0),
        );
        result.notes.push("시작과 끝이 같은 구간의 적분과 넓이는 0이에요.");
        return result;
      }
      const base = plot(
        tool.operation === "integral"
          ? {
              ...tool,
              min: Math.min(tool.min, tool.max),
              max: Math.max(tool.min, tool.max),
            }
          : tool,
        scope,
      );
      base.graph.title =
        tool.operation === "derivative" ? "함수와 접선" : "정적분 구간과 넓이";
      if (tool.operation === "derivative") {
        const d = derivative(node, tool.variable),
          at = numeric(tool.point, scope),
          value = f(at),
          local = new Map(scope);
        local.set(tool.variable, at);
        const slope = real(d.compile().evaluate(local));
        const tangent = `${slope} * (${tool.variable} - (${at})) + (${value})`;
        result.rows.push(
          row("도함수", d),
          row("확인 지점의 기울기", slope, true),
          {
            label: "접선",
            value: tangent,
            notation: `y = ${tangent}`,
            approximate: true,
          },
        );
        overlay(base, plot(tool, scope, tangent), "접선", "#b77c37");
        base.value.features = [{ x: at, y: value, label: "접점" }];
      } else {
        const value = integrateReal(f, tool.min, tool.max),
          area = Math.abs(
            integrateReal((x) => Math.abs(f(x)), tool.min, tool.max),
          );
        result.rows.push(
          row("부호 있는 정적분", value, true),
          row("가로축과 사이의 넓이", area, true),
        );
        base.value.yMin = Math.min(0, base.value.yMin);
        base.value.yMax = Math.max(0, base.value.yMax);
        base.value.shade = true;
        result.notes.push(
          "유한한 구간의 실수 연속함수를 수치 적분했어요. 부정적분·이상적분은 지원하지 않아요. 넓이는 |f(x)|를 적분한 값이에요.",
        );
      }
      result.plots = [base];
    } else if (tool.kind === "linear") {
      const value = finiteMathValue(
        expression(tool.expression).compiled.evaluate(scope),
      );
      result.rows.push(row("계산 결과", value));
      result.notes.push(
        "벡터·행렬의 덧셈·곱셈, 내적·외적, 행렬식·역행렬·전치행렬을 사용할 수 있어요. 원소가 소수이면 반올림 오차가 있을 수 있어요.",
      );
    } else if (tool.kind === "statistics") {
      if (tool.operation === "binomial") {
        const n = numeric(tool.expression, scope),
          p = numeric(tool.secondary, scope),
          k = numeric(tool.point, scope);
        if (
          !Number.isInteger(n) ||
          n < 0 ||
          n > 1000 ||
          !Number.isInteger(k) ||
          k < 0 ||
          k > n ||
          p < 0 ||
          p > 1
        )
          throw Error(
            "n은 0~1000의 정수, k는 0~n의 정수, p는 0~1로 입력하세요.",
          );
        let log = 0;
        for (let i = 1; i <= Math.min(k, n - k); i++)
          log += Math.log(n - i + 1) - Math.log(i);
        const logProbability = log + k * Math.log(p) + (n - k) * Math.log1p(-p);
        const probability =
          p === 0
            ? k === 0
              ? 1
              : 0
            : p === 1
              ? k === n
                ? 1
                : 0
              : Math.min(1, Math.exp(logProbability));
        result.rows.push(
          probability === 0 && p > 0 && p < 1
            ? {
                label: `P(X = ${k})`,
                value: `${Math.pow(10, logProbability / Math.LN10 - Math.floor(logProbability / Math.LN10)).toPrecision(10)}e${Math.floor(logProbability / Math.LN10)}`,
                approximate: true,
              }
            : row(`P(X = ${k})`, probability, true),
          row("기댓값 np", n * p, true),
          row("분산 np(1−p)", n * p * (1 - p), true),
          {
            label: "확률식",
            value: `C(${n},${k}) × ${p}^${k} × (1−${p})^${n - k}`,
            notation: `combinations(${n}, ${k}) * (${p})^${k} * (1-(${p}))^${n - k}`,
          },
        );
        result.notes.push(
          "각 시행이 독립이고 성공 확률이 같은 이항분포를 가정해요.",
        );
      } else {
        const value = expression(tool.expression).compiled.evaluate(scope),
          data = isMatrix(value) ? value.toArray() : value;
        if (
          !Array.isArray(data) ||
          !data.length ||
          data.length > 400 ||
          data.some(Array.isArray)
        )
          throw Error("1~400개 실수로 된 1차원 배열을 입력하세요.");
        const values = data.map(real);
        result.rows.push(
          row("자료 수", values.length),
          row("평균", mean(values), true),
          row("중앙값", median(values), true),
          row("최솟값", mathMin(values)),
          row("최댓값", mathMax(values)),
          row("모분산", variance(values, "uncorrected"), true),
          row("모표준편차", std(values, "uncorrected"), true),
        );
        if (values.length > 1)
          result.rows.push(
            row("표본분산 (n−1)", variance(values, "unbiased"), true),
            row("표본표준편차 (n−1)", std(values, "unbiased"), true),
          );
        else
          result.notes.push(
            "표본분산·표본표준편차에는 자료가 2개 이상 필요해요.",
          );
      }
    }
    if (result.rows.some((r) => /\b(?:NaN|Infinity)\b/.test(r.value)))
      throw Error("결과가 표시 가능한 숫자 범위를 벗어났어요.");
  } catch (error) {
    return { rows: [], notes: [], error: worksheetMessage(error) };
  }
  return result;
}
