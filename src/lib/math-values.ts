import {
  format,
  isBigNumber,
  isComplex,
  isFraction,
  isMatrix,
  isNode,
  isUnit,
} from "mathjs";

export function realNumber(value: unknown): number {
  const result =
    typeof value === "number"
      ? value
      : isBigNumber(value)
        ? value.toNumber()
        : isFraction(value)
          ? Number(value.valueOf())
          : NaN;
  if (!Number.isFinite(result)) throw Error("유한한 실수가 필요합니다.");
  return result;
}
export function finiteMathValue(value: unknown, depth = 0): unknown {
  if (depth > 4) throw Error("배열의 중첩은 4단계까지 지원해요.");
  if (isUnit(value)) realNumber(value.value);
  else if (isComplex(value)) {
    realNumber(value.re);
    realNumber(value.im);
  } else if (isMatrix(value) || Array.isArray(value)) {
    const data = isMatrix(value) ? value.toArray() : value;
    let count = 0;
    const visit = (entry: unknown, level: number) => {
      if (Array.isArray(entry)) {
        if (level > 4) throw Error("배열이 너무 깊어요.");
        entry.forEach((v) => visit(v, level + 1));
      } else {
        if (++count > 400)
          throw Error("벡터·행렬은 최대 400개 원소까지 지원해요.");
        finiteMathValue(entry, depth + 1);
      }
    };
    visit(data, 0);
  } else if (isNode(value)) {
    if (value.toString().length > 4000) throw Error("기호식이 너무 길어요.");
  } else if (typeof value !== "boolean") realNumber(value);
  return value;
}
export function displayMathValue(value: unknown): string {
  return typeof value === "boolean"
    ? value
      ? "참"
      : "거짓"
    : format(value, { precision: 12 });
}
export function mathValueNotation(value: unknown): string | undefined {
  return isNode(value)
    ? value.toString()
    : isFraction(value) ||
        isComplex(value) ||
        isMatrix(value) ||
        Array.isArray(value)
      ? format(value, { precision: 12 })
      : undefined;
}
export function equivalentMathValues(left: unknown, right: unknown): boolean {
  if (
    isMatrix(left) ||
    Array.isArray(left) ||
    isMatrix(right) ||
    Array.isArray(right)
  ) {
    const a = isMatrix(left) ? left.toArray() : left,
      b = isMatrix(right) ? right.toArray() : right;
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equivalentMathValues(v, b[i]))
    );
  }
  if (typeof left === "boolean" || typeof right === "boolean")
    return left === right;
  if (isNode(left) || isNode(right))
    throw Error("기호식의 검산은 값을 대입한 뒤 비교하세요.");
  if (isComplex(left) || isComplex(right)) {
    const a = isComplex(left) ? left : { re: realNumber(left), im: 0 };
    const b = isComplex(right) ? right : { re: realNumber(right), im: 0 };
    return equivalentMathValues(a.re, b.re) && equivalentMathValues(a.im, b.im);
  }
  let a: number, b: number;
  if (isUnit(left) || isUnit(right)) {
    if (!isUnit(left) || !isUnit(right) || !left.equalBase(right))
      throw Error("단위가 서로 달라 검산할 수 없습니다.");
    a = left.toNumber(left.formatUnits());
    b = right.toNumber(left.formatUnits());
  } else {
    a = realNumber(left);
    b = realNumber(right);
  }
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}
