export const STUDY_KINDS = [
  "algebra",
  "equation",
  "system",
  "inequality",
  "functions",
  "calculus",
  "linear",
  "statistics",
] as const;
export type StudyKind = (typeof STUDY_KINDS)[number];
export type MathStudy = {
  kind: StudyKind;
  operation: string;
  expression: string;
  secondary: string;
  variable: string;
  min: number;
  max: number;
  point: string;
};
export const STUDY_LABELS: Record<StudyKind, string> = {
  algebra: "수와 식",
  equation: "방정식",
  system: "연립방정식",
  inequality: "부등식",
  functions: "함수 분석",
  calculus: "미적분",
  linear: "벡터·행렬",
  statistics: "통계·확률",
};
export const STUDY_HELP: Record<StudyKind, string> = {
  algebra:
    "분수 계산은 사칙연산·정수 거듭제곱, 전개는 8차 이하 유리수 계수 다항식을 지원해요. 인수분해는 유리수 계수의 일차·이차식에 적용합니다.",
  equation:
    "유리수 계수의 일차·이차방정식을 풀어요. 예: x^2 - 5*x + 6 = 0. 근호와 허근도 표시합니다.",
  system:
    "Ax = b 형태의 2×2~6×6 연립 일차방정식입니다. 결과의 x1, x2는 행렬의 열 순서예요.",
  inequality:
    "유리수 계수의 일차·이차부등식을 지원해요. <, <=, >, >=로 입력합니다.",
  functions:
    "같은 좌표계에서 두 실수 함수를 비교해요. 절편·교점은 지정한 구간에서 수치 탐색합니다.",
  calculus:
    "도함수와 접선, 유한 구간의 실수 연속함수 정적분·넓이를 지원해요. 부정적분·이상적분은 제외됩니다.",
  linear:
    "벡터·행렬은 최대 400개 원소를 지원해요. 예: dot([1,2],[3,4]), inv([1,2;3,4]).",
  statistics:
    "통계 요약에는 1~400개 실수 배열을 사용해요. 이항확률은 n≤1000, 0≤p≤1, 0≤k≤n입니다.",
};
export const STUDY_OPERATIONS: Record<StudyKind, [string, string][]> = {
  algebra: [
    ["fraction", "분수로 계산"],
    ["simplify", "식 정리"],
    ["expand", "다항식 전개"],
    ["factor", "일차·이차식 인수분해"],
  ],
  equation: [["solve", "일차·이차방정식 풀기"]],
  system: [["solve", "연립 일차방정식 풀기"]],
  inequality: [["solve", "일차·이차부등식 풀기"]],
  functions: [["compare", "두 함수 비교·특징점"]],
  calculus: [
    ["derivative", "도함수·접선"],
    ["integral", "정적분·넓이"],
  ],
  linear: [["calculate", "벡터·행렬 계산"]],
  statistics: [
    ["summary", "통계 요약"],
    ["binomial", "이항확률 P(X = k)"],
  ],
};
export const createMathStudy = (kind: StudyKind): MathStudy => ({
  kind,
  operation: STUDY_OPERATIONS[kind][0][0],
  variable: "x",
  min: -5,
  max: 5,
  point: "1",
  expression: {
    algebra: "1/3 + 1/6",
    equation: "x^2 - 5*x + 6 = 0",
    system: "[2, 1; 1, -1]",
    inequality: "x^2 - 5*x + 6 <= 0",
    functions: "x^2",
    calculus: "x^2",
    linear: "inv([1, 2; 3, 4])",
    statistics: "[2, 4, 4, 4, 5, 5, 7, 9]",
  }[kind],
  secondary:
    kind === "system"
      ? "[5, 1]"
      : kind === "functions"
        ? "2*x + 3"
        : kind === "statistics"
          ? "0.5"
          : "",
});
export function isMathStudy(value: unknown): value is MathStudy {
  if (!value || typeof value !== "object") return false;
  const v = value as MathStudy;
  return (
    STUDY_KINDS.includes(v.kind) &&
    STUDY_OPERATIONS[v.kind].some(([key]) => key === v.operation) &&
    [v.expression, v.secondary, v.point].every(
      (s) => typeof s === "string" && s.length <= 1000,
    ) &&
    typeof v.variable === "string" &&
    v.variable.length <= 64 &&
    Number.isFinite(v.min) &&
    Number.isFinite(v.max)
  );
}
