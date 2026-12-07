import {
  fraction,
  create,
  parseDependencies,
  bignumberDependencies,
  isBigNumber,
  isConstantNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  isFraction,
  type Fraction,
  type MathNode,
} from "mathjs";
import {
  worksheetExpression,
  worksheetNumber,
} from "./math-worksheet-expression";

const exactParser = create(
  { parseDependencies, bignumberDependencies },
  { number: "BigNumber", precision: 256 },
);
export function exactExpressionNode(source: string): MathNode {
  worksheetExpression(source);
  return exactParser.parse(source);
}
export const fractionText = (v: Fraction) => v.toFraction();
export function exactFraction(value: unknown): Fraction {
  if (isFraction(value)) return value;
  if (isBigNumber(value) && (!value.isFinite() || Math.abs(value.e) > 200))
    throw Error("계수의 지수 범위가 너무 커요.");
  const source = isBigNumber(value)
    ? value.toFixed()
    : String(worksheetNumber(value));
  const match = source.match(/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
  if (!match) throw Error("유리수로 바꿀 수 없는 값이에요.");
  const digits = `${match[1]}${match[2]}${match[3] ?? ""}`;
  const power = Number(match[4] ?? 0) - (match[3]?.length ?? 0);
  return power >= 0
    ? fraction(`${digits}${"0".repeat(power)}`)
    : fraction(`${digits}/${"1" + "0".repeat(-power)}`);
}
const zero = () => fraction(0);
export type Polynomial = Fraction[];
const trim = (p: Polynomial) => {
  while (p.length > 1 && p.at(-1)!.n === 0n) p.pop();
  return p;
};
function bounded(p: Polynomial): Polynomial {
  if (p.some((v) => v.n.toString().length > 200 || v.d.toString().length > 200))
    throw Error("계수가 너무 커요. 분자·분모는 200자리까지 지원해요.");
  return trim(p);
}
export function polynomial(
  source: string,
  variable: string,
  scope: Map<string, unknown>,
  maxDegree = 2,
): Polynomial {
  const node = exactExpressionNode(source);
  let budget = 180;
  const add = (a: Polynomial, b: Polynomial, sign = 1) =>
    bounded(
      Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
        (a[i] ?? zero()).add((b[i] ?? zero()).mul(sign)),
      ),
    );
  const multiply = (a: Polynomial, b: Polynomial) => {
    if (a.length + b.length - 2 > maxDegree)
      throw Error(`이 도구는 ${maxDegree}차 이하의 다항식을 지원해요.`);
    const result = Array.from({ length: a.length + b.length - 1 }, zero);
    a.forEach((x, i) =>
      b.forEach((y, j) => {
        result[i + j] = result[i + j].add(x.mul(y));
      }),
    );
    return bounded(result);
  };
  const walk = (part: MathNode): Polynomial => {
    if (--budget < 0)
      throw Error("식이 너무 복잡해요. 항을 나누어 입력하세요.");
    if (isParenthesisNode(part)) return walk(part.content);
    if (isConstantNode(part)) return bounded([exactFraction(part.value)]);
    if (isSymbolNode(part)) {
      if (part.name === variable && maxDegree > 0) return [zero(), fraction(1)];
      if (!scope.has(part.name))
        throw Error(`계수 ${part.name}을 변수표에 유리수로 정의하세요.`);
      const value = scope.get(part.name);
      return bounded([exactFraction(value)]);
    }
    if (isOperatorNode(part)) {
      const a = walk(part.args[0]);
      if (part.args.length === 1) {
        if (part.op === "+") return a;
        if (part.op === "-") return a.map((v) => v.neg());
      }
      if (part.args.length !== 2)
        throw Error("다항식의 사칙연산을 입력하세요.");
      const b = walk(part.args[1]);
      if (part.op === "+") return add(a, b);
      if (part.op === "-") return add(a, b, -1);
      if (part.op === "*") return multiply(a, b);
      if (part.op === "/" && b.length === 1 && b[0].n !== 0n)
        return bounded(a.map((v) => v.div(b[0])));
      if (part.op === "^" && b.length === 1) {
        const power = Number(b[0].valueOf());
        if (
          a.length === 1 &&
          Number.isInteger(power) &&
          Math.abs(power) <= 100
        ) {
          const result = a[0].pow(power);
          if (!result || !Number.isFinite(Number(result.valueOf())))
            throw Error("계산 결과가 너무 크거나 정의되지 않아요.");
          return bounded([result]);
        }
        if (Number.isInteger(power) && power >= 0 && power <= 12) {
          let result = [fraction(1)];
          for (let i = 0; i < power; i++) result = multiply(result, a);
          return result;
        }
      }
    }
    throw Error(
      "유리수 계수의 다항식만 지원해요. 변수로 나누는 식·함수·음수 지수는 사용할 수 없어요.",
    );
  };
  const result = trim(walk(node));
  if (
    result.some(
      (v) => v.n.toString().length > 200 || v.d.toString().length > 200,
    )
  )
    throw Error("계수가 너무 커요.");
  return result;
}
export function parseRelation(source: string, inequality = false) {
  const parts = source.split(/(<=|>=|==|=|<|>)/);
  if (parts.length === 1 && !inequality)
    return { left: source, right: "0", relation: "=" };
  if (
    parts.length !== 3 ||
    !parts[0].trim() ||
    !parts[2].trim() ||
    (inequality
      ? !["<", ">", "<=", ">="].includes(parts[1])
      : !["=", "=="].includes(parts[1]))
  )
    throw Error(
      inequality
        ? "예: x^2 - 5*x + 6 <= 0처럼 부등식 하나를 입력하세요."
        : "예: 2*x + 3 = 11처럼 등식 하나를 입력하세요.",
    );
  return { left: parts[0], right: parts[2], relation: parts[1] };
}
export function difference(left: Polynomial, right: Polynomial): Polynomial {
  return trim(
    Array.from({ length: Math.max(left.length, right.length) }, (_, i) =>
      (left[i] ?? zero()).sub(right[i] ?? zero()),
    ),
  );
}
export type ExactRoot = { exact: string; value: number; imaginary?: number };
function checkedRoots(roots: ExactRoot[]): ExactRoot[] {
  if (
    roots.some(
      (root) =>
        !Number.isFinite(root.value) ||
        (root.imaginary !== undefined &&
          (!Number.isFinite(root.imaginary) || root.imaginary === 0)) ||
        (root.imaginary === undefined &&
          root.value === 0 &&
          root.exact !== "0"),
    )
  )
    throw Error("해가 수치로 표시할 수 있는 정밀도 범위를 벗어났어요.");
  if (
    roots.length === 2 &&
    roots.every((r) => r.imaginary === undefined) &&
    roots[0].value === roots[1].value &&
    roots[0].exact !== roots[1].exact
  )
    throw Error(
      "두 근이 너무 가까워 현재 정밀도로 구분할 수 없어요. 계수를 조정하세요.",
    );
  return roots;
}
function squareRoot(n: bigint): bigint | null {
  if (n < 0n) return null;
  if (n < 2n) return n;
  let x = n,
    next = (x + 1n) / 2n;
  while (next < x) {
    x = next;
    next = (x + n / x) / 2n;
  }
  return x * x === n ? x : null;
}
export function solvePolynomial(p: Polynomial): {
  roots: ExactRoot[];
  all: boolean;
  discriminant?: string;
} {
  const [c, b = zero(), a = zero()] = p;
  if (a.n === 0n) {
    if (b.n === 0n) return { roots: [], all: c.n === 0n };
    const value = c.neg().div(b);
    if (!Number.isFinite(Number(value.valueOf())))
      throw Error("해가 수치로 표시할 수 있는 범위를 벗어났어요.");
    return {
      roots: checkedRoots([
        { exact: fractionText(value), value: Number(value.valueOf()) },
      ]),
      all: false,
    };
  }
  const d = b.mul(b).sub(a.mul(c).mul(4));
  const sn = squareRoot(d.n),
    sd = squareRoot(d.d),
    denominator = a.mul(2);
  if ((d.s > 0n && sn !== null && sd !== null) || d.n === 0n) {
    const root = fraction(`${sn ?? 0n}/${sd ?? 1n}`);
    const first = b.neg().sub(root).div(denominator),
      second = b.neg().add(root).div(denominator);
    const values = first.equals(second) ? [first] : [first, second];
    return {
      roots: checkedRoots(
        values
          .map((v) => ({ exact: fractionText(v), value: Number(v.valueOf()) }))
          .sort((x, y) => x.value - y.value),
      ),
      all: false,
      discriminant: fractionText(d),
    };
  }
  if (d.s < 0n && sn !== null && sd !== null) {
    const re = b.neg().div(denominator);
    const im = fraction(`${sn}/${sd}`).div(denominator);
    const roots = [-1, 1].map((sign): ExactRoot => {
      const part = im.mul(sign),
        magnitude = part.abs();
      const imaginary = `${magnitude.equals(1) ? "" : `${fractionText(magnitude)}*`}i`;
      return {
        exact:
          re.n === 0n
            ? `${part.s < 0n ? "-" : ""}${imaginary}`
            : `${fractionText(re)} ${part.s < 0n ? "-" : "+"} ${imaginary}`,
        value: Number(re.valueOf()),
        imaginary: Number(part.valueOf()),
      };
    });
    return {
      roots: checkedRoots(roots),
      all: false,
      discriminant: fractionText(d),
    };
  }
  const scale = Math.max(
    Math.abs(Number(a.valueOf())),
    Math.abs(Number(b.valueOf())),
    Math.abs(Number(c.valueOf())),
  );
  const scaleFraction = exactFraction(scale);
  const df = Number(d.div(scaleFraction.mul(scaleFraction)).valueOf());
  const af = Number(a.valueOf()) / scale,
    bf = Number(b.valueOf()) / scale,
    cf = Number(c.valueOf()) / scale;
  const q = -0.5 * (bf + (bf >= 0 ? 1 : -1) * Math.sqrt(Math.abs(df)));
  const stableSign = bf >= 0 ? -1 : 1;
  const roots = [-1, 1].map((sign): ExactRoot => ({
    exact: `(${fractionText(b.neg())} ${sign < 0 ? "-" : "+"} sqrt(${fractionText(d)})) / (${fractionText(denominator)})`,
    value: df < 0 ? -bf / (2 * af) : sign === stableSign ? q / af : cf / q,
    ...(df < 0 ? { imaginary: (sign * Math.sqrt(-df)) / (2 * af) } : {}),
  }));
  if (
    roots.some(
      (root) =>
        !Number.isFinite(root.value) ||
        (root.imaginary !== undefined && !Number.isFinite(root.imaginary)),
    )
  )
    throw Error(
      "해가 수치로 표시할 수 있는 범위를 벗어났어요. 계수의 크기를 줄여 주세요.",
    );
  return {
    roots: checkedRoots(roots.sort((x, y) => x.value - y.value)),
    all: false,
    discriminant: fractionText(d),
  };
}
export function polynomialText(p: Polynomial, variable: string) {
  const terms: string[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const value = p[i];
    if (value.n === 0n) continue;
    const coefficient =
      i === 0
        ? fractionText(value.abs())
        : value.abs().equals(1)
          ? ""
          : `${fractionText(value.abs())}*`;
    const term = `${coefficient}${i ? variable + (i > 1 ? `^${i}` : "") : ""}`;
    terms.push(
      `${terms.length ? (value.s < 0n ? "- " : "+ ") : value.s < 0n ? "-" : ""}${term}`,
    );
  }
  return terms.join(" ") || "0";
}
