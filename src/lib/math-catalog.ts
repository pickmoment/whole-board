import { Unit, parse } from "mathjs";
import { evaluateExpression } from "./math-evaluation";

export type MathEntry = {
  key: string;
  kind: "function" | "constant" | "unit" | "keyword" | "variable";
  label: string;
  category: string;
  detail: string;
  example: string;
};

const functions: [string, string, string, string][] = [
  [
    "fraction",
    "분수",
    "fraction(분자, 분모)",
    "fraction(1, 3) + fraction(1, 6)",
  ],
  ["rationalize", "다항식 전개", 'rationalize("식")', 'rationalize("(x+1)^3")'],
  [
    "lusolve",
    "연립 일차방정식",
    "lusolve(계수 행렬, 우변 벡터)",
    "lusolve([2, 1; 1, -1], [5, 1])",
  ],
  ["combinations", "조합", "combinations(n, k)", "combinations(10, 3)"],
  ["permutations", "순열", "permutations(n, k)", "permutations(5, 2)"],
  ["sqrt", "제곱근", "sqrt(값)", "sqrt(144)"],
  ["cbrt", "세제곱근", "cbrt(값)", "cbrt(27)"],
  ["abs", "절댓값", "abs(값)", "abs(-12)"],
  ["pow", "거듭제곱", "pow(밑, 지수)", "pow(2, 10)"],
  ["exp", "자연 지수", "exp(값) = e^값", "exp(2)"],
  ["log", "로그", "log(값, 밑) · 밑 생략 시 자연로그", "log(100, 10)"],
  ["log10", "상용로그", "log10(값)", "log10(1000)"],
  ["log2", "밑이 2인 로그", "log2(값)", "log2(256)"],
  ["sin", "사인", "sin(각도) · 기본 라디안, deg도 가능", "sin(45 deg)"],
  ["cos", "코사인", "cos(각도)", "cos(pi / 3)"],
  ["tan", "탄젠트", "tan(각도)", "tan(pi / 4)"],
  ["asin", "아크사인", "asin(값) · 라디안 반환", "asin(0.5)"],
  ["acos", "아크코사인", "acos(값) · 라디안 반환", "acos(0.5)"],
  ["atan", "아크탄젠트", "atan(값)", "atan(1)"],
  ["atan2", "좌표로 각도 계산", "atan2(y, x)", "atan2(1, 1)"],
  ["sinh", "쌍곡사인", "sinh(값)", "sinh(1)"],
  ["cosh", "쌍곡코사인", "cosh(값)", "cosh(1)"],
  ["tanh", "쌍곡탄젠트", "tanh(값)", "tanh(1)"],
  ["round", "반올림", "round(값, 소수 자릿수)", "round(pi, 3)"],
  ["floor", "내림", "floor(값)", "floor(3.8)"],
  ["ceil", "올림", "ceil(값)", "ceil(3.2)"],
  ["factorial", "팩토리얼", "factorial(n) 또는 n!", "factorial(5)"],
  ["mod", "나머지", "mod(값, 나누는 수)", "mod(17, 5)"],
  ["gcd", "최대공약수", "gcd(a, b)", "gcd(24, 36)"],
  ["lcm", "최소공배수", "lcm(a, b)", "lcm(4, 6)"],
  ["min", "최솟값", "min(값, 값, …)", "min(3, 8, -2)"],
  ["max", "최댓값", "max(값, 값, …)", "max(3, 8, -2)"],
  ["sum", "합계", "sum([값, 값, …])", "sum([1, 2, 3, 4])"],
  ["mean", "평균", "mean([값, 값, …])", "mean([2, 4, 6])"],
  ["median", "중앙값", "median([값, 값, …])", "median([1, 3, 9])"],
  ["std", "표준편차", "std([값, 값, …])", "std([2, 4, 6])"],
  ["variance", "분산", "variance([값, 값, …])", "variance([2, 4, 6])"],
  ["det", "행렬식", "det([a, b; c, d])", "det([1, 2; 3, 4])"],
  ["inv", "역행렬", "inv(행렬)", "inv([1, 2; 3, 4])"],
  ["transpose", "전치행렬", "transpose(행렬)", "transpose([1, 2; 3, 4])"],
  ["dot", "벡터 내적", "dot(벡터, 벡터)", "dot([1, 2], [3, 4])"],
  [
    "cross",
    "벡터 외적",
    "cross(3차원 벡터, 3차원 벡터)",
    "cross([1, 0, 0], [0, 1, 0])",
  ],
  ["norm", "벡터 크기", "norm(벡터)", "norm([3, 4])"],
  [
    "derivative",
    "기호 미분",
    'derivative("식", "변수")',
    'derivative("x^3 + 2*x", "x")',
  ],
  ["simplify", "수식 간소화", 'simplify("식")', 'simplify("2*x + 3*x")'],
];

export const FUNCTION_ENTRIES: MathEntry[] = functions.map(
  ([key, label, detail, example]) => ({
    key,
    label,
    detail,
    example,
    kind: "function",
    category: "함수",
  }),
);
export const CONSTANT_ENTRIES: MathEntry[] = [
  {
    key: "pi",
    label: "원주율 π",
    detail: "3.14159265…",
    example: "2 * pi * 5",
    kind: "constant",
    category: "상수",
  },
  {
    key: "e",
    label: "자연상수 e",
    detail: "2.71828182…",
    example: "e^2",
    kind: "constant",
    category: "상수",
  },
  {
    key: "tau",
    label: "타우 τ",
    detail: "2π",
    example: "tau / 2",
    kind: "constant",
    category: "상수",
  },
  {
    key: "phi",
    label: "황금비 φ",
    detail: "1.61803398…",
    example: "phi^2",
    kind: "constant",
    category: "상수",
  },
  {
    key: "i",
    label: "허수 단위",
    detail: "i² = −1",
    example: "sqrt(-1)",
    kind: "constant",
    category: "상수",
  },
  {
    key: "to",
    label: "단위 변환",
    detail: "값 원래단위 to 목표단위",
    example: "2 inch to cm",
    kind: "keyword",
    category: "문법",
  },
];

const groups: Record<
  string,
  { label: string; target: string; example: string }
> = {
  LENGTH: { label: "길이", target: "m", example: "2 inch to cm" },
  SURFACE: { label: "넓이", target: "m2", example: "1 hectare to m2" },
  VOLUME: { label: "부피", target: "L", example: "1000 mL to L" },
  MASS: { label: "질량", target: "kg", example: "1 lb to kg" },
  TIME: { label: "시간", target: "s", example: "2 h to min" },
  ANGLE: { label: "각도", target: "rad", example: "180 deg to rad" },
  TEMPERATURE: { label: "온도", target: "K", example: "0 degC to degF" },
  FREQUENCY: { label: "주파수", target: "Hz", example: "1 MHz to Hz" },
  FORCE: { label: "힘", target: "N", example: "1 lbf to N" },
  ENERGY: { label: "에너지", target: "J", example: "1 kWh to J" },
  POWER: { label: "일률", target: "W", example: "1 hp to W" },
  PRESSURE: { label: "압력", target: "Pa", example: "1 bar to kPa" },
  CURRENT: { label: "전기·자기", target: "A", example: "1 A to mA" },
  ELECTRIC_POTENTIAL: { label: "전기·자기", target: "V", example: "1 V to mV" },
  ELECTRIC_RESISTANCE: {
    label: "전기·자기",
    target: "ohm",
    example: "1 kohm to ohm",
  },
  ELECTRIC_CAPACITANCE: {
    label: "전기·자기",
    target: "F",
    example: "1 uF to nF",
  },
  ELECTRIC_CHARGE: { label: "전기·자기", target: "C", example: "1 Ah to C" },
  ELECTRIC_INDUCTANCE: {
    label: "전기·자기",
    target: "H",
    example: "1 H to mH",
  },
  ELECTRIC_CONDUCTANCE: {
    label: "전기·자기",
    target: "S",
    example: "1 S to mS",
  },
  MAGNETIC_FLUX: { label: "전기·자기", target: "Wb", example: "1 Wb to mWb" },
  MAGNETIC_FLUX_DENSITY: {
    label: "전기·자기",
    target: "T",
    example: "1 T to mT",
  },
  BIT: { label: "데이터", target: "B", example: "1 KiB to B" },
  AMOUNT_OF_SUBSTANCE: {
    label: "물질량·광도",
    target: "mol",
    example: "1 mol to mmol",
  },
  LUMINOUS_INTENSITY: {
    label: "물질량·광도",
    target: "cd",
    example: "1 cd to mcd",
  },
};
const commonUnits: [string, string, string][] = [
  ["mm", "밀리미터", "LENGTH"],
  ["cm", "센티미터", "LENGTH"],
  ["m", "미터", "LENGTH"],
  ["km", "킬로미터", "LENGTH"],
  ["um", "마이크로미터", "LENGTH"],
  ["nm", "나노미터", "LENGTH"],
  ["inch", "인치", "LENGTH"],
  ["ft", "피트", "LENGTH"],
  ["yd", "야드", "LENGTH"],
  ["mile", "마일", "LENGTH"],
  ["mm2", "제곱밀리미터", "SURFACE"],
  ["cm2", "제곱센티미터", "SURFACE"],
  ["m2", "제곱미터", "SURFACE"],
  ["km2", "제곱킬로미터", "SURFACE"],
  ["hectare", "헥타르", "SURFACE"],
  ["acre", "에이커", "SURFACE"],
  ["mL", "밀리리터", "VOLUME"],
  ["L", "리터", "VOLUME"],
  ["m3", "세제곱미터", "VOLUME"],
  ["cc", "시시", "VOLUME"],
  ["gallon", "갤런", "VOLUME"],
  ["mg", "밀리그램", "MASS"],
  ["g", "그램", "MASS"],
  ["kg", "킬로그램", "MASS"],
  ["tonne", "톤", "MASS"],
  ["lb", "파운드", "MASS"],
  ["oz", "온스", "MASS"],
  ["ms", "밀리초", "TIME"],
  ["s", "초", "TIME"],
  ["min", "분", "TIME"],
  ["h", "시간", "TIME"],
  ["day", "일", "TIME"],
  ["week", "주", "TIME"],
  ["year", "년", "TIME"],
  ["deg", "도", "ANGLE"],
  ["rad", "라디안", "ANGLE"],
  ["K", "켈빈", "TEMPERATURE"],
  ["degC", "섭씨", "TEMPERATURE"],
  ["degF", "화씨", "TEMPERATURE"],
  ["Hz", "헤르츠", "FREQUENCY"],
  ["kHz", "킬로헤르츠", "FREQUENCY"],
  ["MHz", "메가헤르츠", "FREQUENCY"],
  ["GHz", "기가헤르츠", "FREQUENCY"],
  ["N", "뉴턴", "FORCE"],
  ["kN", "킬로뉴턴", "FORCE"],
  ["lbf", "파운드힘", "FORCE"],
  ["J", "줄", "ENERGY"],
  ["kJ", "킬로줄", "ENERGY"],
  ["Wh", "와트시", "ENERGY"],
  ["kWh", "킬로와트시", "ENERGY"],
  ["eV", "전자볼트", "ENERGY"],
  ["BTU", "영국 열량단위", "ENERGY"],
  ["W", "와트", "POWER"],
  ["kW", "킬로와트", "POWER"],
  ["MW", "메가와트", "POWER"],
  ["hp", "마력", "POWER"],
  ["Pa", "파스칼", "PRESSURE"],
  ["kPa", "킬로파스칼", "PRESSURE"],
  ["MPa", "메가파스칼", "PRESSURE"],
  ["bar", "바", "PRESSURE"],
  ["atm", "표준대기압", "PRESSURE"],
  ["psi", "제곱인치당 파운드", "PRESSURE"],
  ["mmHg", "수은주 밀리미터", "PRESSURE"],
  ["torr", "토르", "PRESSURE"],
  ["A", "암페어", "CURRENT"],
  ["mA", "밀리암페어", "CURRENT"],
  ["V", "볼트", "ELECTRIC_POTENTIAL"],
  ["mV", "밀리볼트", "ELECTRIC_POTENTIAL"],
  ["kV", "킬로볼트", "ELECTRIC_POTENTIAL"],
  ["ohm", "옴", "ELECTRIC_RESISTANCE"],
  ["kohm", "킬로옴", "ELECTRIC_RESISTANCE"],
  ["Mohm", "메가옴", "ELECTRIC_RESISTANCE"],
  ["F", "패럿", "ELECTRIC_CAPACITANCE"],
  ["uF", "마이크로패럿", "ELECTRIC_CAPACITANCE"],
  ["nF", "나노패럿", "ELECTRIC_CAPACITANCE"],
  ["C", "쿨롬", "ELECTRIC_CHARGE"],
  ["Ah", "암페어시", "ELECTRIC_CHARGE"],
  ["mAh", "밀리암페어시", "ELECTRIC_CHARGE"],
  ["H", "헨리", "ELECTRIC_INDUCTANCE"],
  ["mH", "밀리헨리", "ELECTRIC_INDUCTANCE"],
  ["S", "지멘스", "ELECTRIC_CONDUCTANCE"],
  ["T", "테슬라", "MAGNETIC_FLUX_DENSITY"],
  ["Wb", "웨버", "MAGNETIC_FLUX"],
  ["b", "비트", "BIT"],
  ["B", "바이트", "BIT"],
  ["kB", "킬로바이트 · 1000 B", "BIT"],
  ["MB", "메가바이트 · 1000² B", "BIT"],
  ["GB", "기가바이트 · 1000³ B", "BIT"],
  ["KiB", "키비바이트 · 1024 B", "BIT"],
  ["MiB", "메비바이트 · 1024² B", "BIT"],
  ["GiB", "기비바이트 · 1024³ B", "BIT"],
  ["mol", "몰", "AMOUNT_OF_SUBSTANCE"],
  ["mmol", "밀리몰", "AMOUNT_OF_SUBSTANCE"],
  ["cd", "칸델라", "LUMINOUS_INTENSITY"],
];
const known = new Set(commonUnits.map(([key]) => key));
const common: MathEntry[] = commonUnits
  .filter(([key]) => Unit.isValuelessUnit(key))
  .map(([key, label, group]) => ({
    key,
    label,
    category: groups[group].label,
    kind: "unit",
    detail: groups[group].label + " 단위 · 대소문자 구분",
    example: `1 ${key} to ${groups[group].target}`,
  }));
const aliases: MathEntry[] = Object.entries(Unit.UNITS)
  .filter(([key]) => !known.has(key))
  .map(([key, definition]) => {
    const base = (definition as unknown as { base: { key: string } }).base.key;
    const group = groups[base];
    return {
      key,
      label: `${group?.label || "기타"} · ${key}`,
      category: group?.label || "기타",
      kind: "unit",
      detail: "mathjs 기본 단위 / 별칭",
      example: group ? `1 ${key} to ${group.target}` : `1 ${key}`,
    } as MathEntry;
  });
export const COMPOUND_ENTRIES: MathEntry[] = [
  {
    key: "km/h",
    label: "시속 킬로미터",
    category: "복합 단위",
    kind: "unit",
    detail: "속도 · 단위의 곱셈·나눗셈 가능",
    example: "100 km/h to m/s",
  },
  {
    key: "m/s",
    label: "초속 미터",
    category: "복합 단위",
    kind: "unit",
    detail: "속도",
    example: "10 m/s to km/h",
  },
  {
    key: "m/s^2",
    label: "가속도",
    category: "복합 단위",
    kind: "unit",
    detail: "초 제곱당 미터",
    example: "9.81 m/s^2 to ft/s^2",
  },
  {
    key: "kg/m^3",
    label: "밀도",
    category: "복합 단위",
    kind: "unit",
    detail: "세제곱미터당 킬로그램",
    example: "1000 kg/m^3 to g/cm^3",
  },
  {
    key: "N*m",
    label: "토크",
    category: "복합 단위",
    kind: "unit",
    detail: "뉴턴 미터",
    example: "10 N*m to lbf*ft",
  },
];
export const UNIT_ENTRIES = [...common, ...COMPOUND_ENTRIES, ...aliases];
export const UNIT_CATEGORIES = [
  ...new Set(UNIT_ENTRIES.map((e) => e.category)),
];
export const MATH_ENTRIES = [
  ...FUNCTION_ENTRIES,
  ...CONSTANT_ENTRIES,
  ...UNIT_ENTRIES,
];
export const CONVERSION_EXAMPLES = Object.entries(groups)
  .filter(
    ([key]) =>
      ![
        "ELECTRIC_POTENTIAL",
        "ELECTRIC_RESISTANCE",
        "ELECTRIC_CAPACITANCE",
        "ELECTRIC_CHARGE",
        "ELECTRIC_INDUCTANCE",
        "ELECTRIC_CONDUCTANCE",
        "MAGNETIC_FLUX",
        "MAGNETIC_FLUX_DENSITY",
      ].includes(key),
  )
  .map(([, g]) => g);

export function getSuggestions(
  value: string,
  caret: number,
  context: MathEntry[] = [],
): { entries: MathEntry[]; start: number; end: number } {
  const before = value.slice(0, caret);
  const token =
    before.match(/[A-Za-z_µμ가-힣][A-Za-z_0-9µμ가-힣]*$/)?.[0] || "";
  const start = caret - token.length;
  const end =
    caret +
    (value.slice(caret).match(/^[A-Za-z_0-9µμ가-힣]*/)?.[0].length || 0);
  const unitsOnly = /\bto\s+[^\s]*$/.test(before);
  if (!token && !unitsOnly) return { entries: [], start, end };
  const lower = token.toLowerCase();
  let candidates = unitsOnly
    ? UNIT_ENTRIES
    : [
        ...context,
        ...MATH_ENTRIES.filter((e) => !context.some((c) => c.key === e.key)),
      ];
  if (unitsOnly) {
    try {
      const source = evaluateExpression(
        before.slice(0, before.lastIndexOf("to")).trim(),
      );
      if (source?.isUnit)
        candidates = candidates.filter((e) => {
          try {
            return source.equalBase(Unit.parse(e.key));
          } catch {
            return false;
          }
        });
    } catch {
      /* Keep the dictionary available while a source expression is incomplete. */
    }
  }
  const ranked = candidates
    .filter(
      (e) =>
        !e.key.includes("/") &&
        !e.key.includes("*") &&
        (e.key.toLowerCase().startsWith(lower) ||
          (/[가-힣]/.test(token) &&
            (e.label.includes(token) || e.category.includes(token)))),
    )
    .sort((a, b) => {
      const score = (e: MathEntry) =>
        (e.key.startsWith(token) ? 0 : 5) +
        (e.key === token ? -2 : 0) +
        (e.kind === "variable" ? -10 : 0) +
        (e.kind === "function" && !unitsOnly ? -1 : 0) +
        e.key.length / 100;
      return score(a) - score(b);
    });
  return { entries: ranked.slice(0, 7), start, end };
}

export function isGraphExpression(expression: string): boolean {
  if (/[\r\n]/.test(expression)) return false;
  try {
    return (
      parse(expression).filter(
        (node) => node.type === "SymbolNode" && node.toString() === "x",
      ).length > 0
    );
  } catch {
    return /\bx\b/.test(expression.replace(/"[^" ]*"|'[^']*'/g, ""));
  }
}
