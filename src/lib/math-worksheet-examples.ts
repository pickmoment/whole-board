import {
  createMathWorksheet,
  createEquationWorksheet,
  createQuadraticWorksheet,
  type MathWorksheet,
  type WorksheetVariable,
  type WorksheetStep,
  type WorksheetCheck,
} from "./math-worksheet";
import {
  createMathStudy,
  type MathStudy,
  type StudyKind,
} from "./math-study-types";

export const WORKSHEET_EXAMPLE_CATEGORIES = [
  "기초·단위",
  "수와 식",
  "방정식",
  "부등식",
  "함수 분석",
  "미적분",
  "벡터·행렬·통계",
] as const;
export type WorksheetExample = {
  id: string;
  category: (typeof WORKSHEET_EXAMPLE_CATEGORIES)[number];
  title: string;
  description: string;
  aiPrompt: string;
  create: () => MathWorksheet;
};
const variable = (
  name: string,
  value: string,
  note: string,
  range?: WorksheetVariable["range"],
): WorksheetVariable => ({
  name,
  value,
  note,
  unit: "",
  ...(range ? { range } : {}),
});
const step = (
  name: string,
  expression: string,
  note: string,
): WorksheetStep => ({ name, expression, note });
const check = (left: string, right: string, note: string): WorksheetCheck => ({
  left,
  right,
  note,
});
const study = (kind: StudyKind, patch: Partial<MathStudy>): MathStudy => ({
  ...createMathStudy(kind),
  ...patch,
});
const worksheet = (
  title: string,
  problem: string,
  variables: WorksheetVariable[],
  steps: WorksheetStep[],
  answer: string,
  checks: WorksheetCheck[],
  studies: MathStudy[],
): MathWorksheet => ({
  kind: "math-worksheet",
  version: 1,
  title,
  problem,
  variables,
  steps,
  answer,
  checks,
  studies,
});

export const WORKSHEET_EXAMPLES: WorksheetExample[] = [
  {
    id: "distance",
    category: "기초·단위",
    title: "거리 계산",
    description: "속력과 시간으로 거리를 구하고 단위와 그래프를 확인합니다.",
    aiPrompt:
      "속력 20m/s, 시간 3초의 거리 계산을 변수·풀이·검산·그래프가 있는 문제 풀이 카드로 작성해줘.",
    create: createMathWorksheet,
  },
  {
    id: "substitution",
    category: "방정식",
    title: "일차방정식 후보 해 검산",
    description: "후보 해를 원래 식에 대입해 맞는지 확인합니다.",
    aiPrompt:
      "2x+3=11의 후보 해를 변수로 두고 대입 검산과 그래프가 있는 풀이 카드를 작성해줘.",
    create: createEquationWorksheet,
  },
  {
    id: "quadratic-exploration",
    category: "함수 분석",
    title: "이차함수 계수 탐구",
    description: "계수와 x값을 슬라이더로 바꾸며 포물선을 관찰합니다.",
    aiPrompt:
      "이차함수 y=a*x^2를 계수 슬라이더와 고정된 세로축으로 탐구하는 풀이 카드를 작성해줘.",
    create: createQuadraticWorksheet,
  },
  {
    id: "fractions",
    category: "수와 식",
    title: "분수의 합과 남은 양",
    description: "1/3과 1/6을 정확한 분수로 더하고 남은 양을 검산합니다.",
    aiPrompt:
      "케이크의 1/3과 1/6을 먹었을 때 먹은 양과 남은 양을 정확한 분수로 구하는 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "분수의 합과 남은 양",
        "케이크의 1/3과 1/6을 먹었습니다. 먹은 양과 남은 양을 정확한 분수로 구하고 전체가 1인지 확인하세요.",
        [
          variable("part_a", "fraction(1, 3)", "처음 먹은 양"),
          variable("part_b", "fraction(1, 6)", "나중에 먹은 양"),
        ],
        [
          step("total_eaten", "part_a + part_b", "먹은 양을 더합니다."),
          step("remaining", "1 - total_eaten", "전체 1에서 먹은 양을 뺍니다."),
        ],
        "remaining",
        [
          check(
            "total_eaten + remaining",
            "1",
            "먹은 양과 남은 양을 합하면 전체입니다.",
          ),
        ],
        [study("algebra", { expression: "part_a + part_b" })],
      ),
  },
  {
    id: "polynomial",
    category: "수와 식",
    title: "식 전개와 인수분해",
    description: "다항식을 전개·인수분해하고 한 점에서 대입 검산합니다.",
    aiPrompt:
      "(x+1)^2 전개와 x^2-5x+6 인수분해를 설명하고 x=2에서 대입 검산하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "식 전개와 인수분해",
        "(x+1)^2을 전개하고 x²−5x+6을 인수분해하세요. 전개식은 x=2에서 대입 검산합니다. 한 점의 대입 검산만으로 항등식을 증명할 수는 없다는 점도 구분하세요.",
        [variable("x", "2", "대입할 값", { min: -3, max: 4, step: 1 })],
        [
          step(
            "expanded_form",
            'rationalize("(x+1)^2")',
            "분배법칙으로 전개한 식입니다.",
          ),
          step("original_value", "(x+1)^2", "원래 식에 값을 대입합니다."),
          step(
            "expanded_value",
            "x^2 + 2*x + 1",
            "전개한 식에도 같은 값을 대입합니다.",
          ),
        ],
        "expanded_form",
        [
          check(
            "original_value",
            "expanded_value",
            "선택한 x에서 두 식의 값이 일치합니다.",
          ),
        ],
        [
          study("algebra", { operation: "expand", expression: "(x+1)^2" }),
          study("algebra", { operation: "factor", expression: "x^2-5*x+6" }),
          study("algebra", { operation: "simplify", expression: "2*x+3*x" }),
        ],
      ),
  },
  {
    id: "linear-equation",
    category: "방정식",
    title: "일차방정식 풀기",
    description: "상수항을 이항하고 계수로 나눈 뒤 원래 식을 검산합니다.",
    aiPrompt:
      "2x+3=11을 이항·나눗셈 단계, 대입 검산, 실근 그래프가 있는 문제 풀이 카드로 작성해줘.",
    create: () =>
      worksheet(
        "일차방정식 풀기",
        "2x+3=11을 풀고, 구한 해를 원래 방정식에 대입하여 확인하세요.",
        [
          variable("coef_a", "2", "x의 계수"),
          variable("offset_b", "3", "상수항"),
          variable("target_value", "11", "우변"),
        ],
        [
          step(
            "moved_constant",
            "target_value - offset_b",
            "양변에서 상수항을 뺍니다.",
          ),
          step(
            "solution_x",
            "moved_constant / coef_a",
            "x의 계수로 양변을 나눕니다.",
          ),
          step(
            "substituted",
            "coef_a * solution_x + offset_b",
            "구한 해를 원래 좌변에 대입합니다.",
          ),
        ],
        "solution_x",
        [check("substituted", "target_value", "좌변이 우변과 같아야 합니다.")],
        [
          study("equation", {
            expression: "coef_a*x + offset_b = target_value",
            min: -1,
            max: 6,
            point: "solution_x",
          }),
        ],
      ),
  },
  {
    id: "quadratic-equation",
    category: "방정식",
    title: "이차방정식의 두 근",
    description: "판별식과 근의 공식으로 두 해를 구하고 각각 대입합니다.",
    aiPrompt:
      "x^2-5x+6=0을 판별식·근의 공식·두 근의 대입 검산·실근 그래프가 있는 문제 풀이 카드로 작성해줘.",
    create: () =>
      worksheet(
        "이차방정식의 두 근",
        "x²−5x+6=0의 두 근을 판별식과 근의 공식으로 구하고 각각 검산하세요.",
        [
          variable("coef_a", "1", "이차항 계수"),
          variable("coef_b", "-5", "일차항 계수"),
          variable("coef_c", "6", "상수항"),
        ],
        [
          step(
            "discriminant_value",
            "coef_b^2 - 4*coef_a*coef_c",
            "판별식 D=b²−4ac를 계산합니다.",
          ),
          step(
            "root_low",
            "(-coef_b - sqrt(discriminant_value))/(2*coef_a)",
            "근의 공식의 − 부호를 사용합니다.",
          ),
          step(
            "root_high",
            "(-coef_b + sqrt(discriminant_value))/(2*coef_a)",
            "근의 공식의 + 부호를 사용합니다.",
          ),
        ],
        "[root_low, root_high]",
        [
          check(
            "coef_a*root_low^2 + coef_b*root_low + coef_c",
            "0",
            "첫 번째 해의 대입 검산",
          ),
          check(
            "coef_a*root_high^2 + coef_b*root_high + coef_c",
            "0",
            "두 번째 해의 대입 검산",
          ),
        ],
        [
          study("equation", {
            expression: "coef_a*x^2 + coef_b*x + coef_c = 0",
            min: 0,
            max: 5,
            point: "root_low",
          }),
        ],
      ),
  },
  {
    id: "linear-system",
    category: "방정식",
    title: "연립방정식과 행렬 검산",
    description: "두 조건을 행렬로 정리해 해를 구하고 원래 조건을 검산합니다.",
    aiPrompt:
      "2x+y=5, x-y=1을 계수 행렬과 우변 벡터로 풀고 두 조건을 검산하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "연립방정식과 행렬 검산",
        "2x+y=5, x−y=1을 푸세요. 계수 행렬의 첫 번째 열은 x, 두 번째 열은 y이며 해 벡터도 같은 순서입니다.",
        [
          variable("coefficients", "[2, 1; 1, -1]", "계수 행렬"),
          variable("rhs_values", "[5, 1]", "우변 벡터"),
        ],
        [
          step(
            "solutions",
            "lusolve(coefficients, rhs_values)",
            "행렬 형태의 연립 일차방정식을 풉니다.",
          ),
          step(
            "restored_rhs",
            "coefficients * solutions",
            "계수 행렬에 해 벡터를 곱합니다.",
          ),
        ],
        "solutions",
        [
          check(
            "restored_rhs",
            "reshape(rhs_values, [2, 1])",
            "두 원래 방정식의 우변이 모두 복원되어야 합니다.",
          ),
        ],
        [
          study("system", {
            expression: "coefficients",
            secondary: "rhs_values",
          }),
        ],
      ),
  },
  {
    id: "quadratic-inequality",
    category: "부등식",
    title: "이차부등식과 경계 포함",
    description:
      "해의 범위를 수직선으로 확인하고 선택한 값이 해인지 검사합니다.",
    aiPrompt:
      "x^2-5x+6<=0의 해를 구간과 수직선으로 나타내고 x=2.5가 해인지 단계별로 검산하는 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "이차부등식과 경계 포함",
        "x²−5x+6≤0의 해의 범위를 수직선으로 확인하세요. 별도로 x=2.5가 이 부등식의 해인지 계산합니다. 최종 답은 선택한 값에 대한 참·거짓입니다.",
        [
          variable("candidate", "2.5", "확인할 값", {
            min: 0,
            max: 5,
            step: 0.5,
          }),
        ],
        [
          step("left_boundary", "2", "인수분해 (x−2)(x−3)의 첫 번째 경계"),
          step("right_boundary", "3", "두 번째 경계"),
          step(
            "candidate_value",
            "candidate^2-5*candidate+6",
            "선택한 값을 원래 식에 대입합니다.",
          ),
          step(
            "satisfies",
            "candidate_value <= 0",
            "계산값이 0 이하인지 확인합니다.",
          ),
        ],
        "satisfies",
        [
          check(
            "satisfies",
            "candidate >= left_boundary and candidate <= right_boundary",
            "이 문제에서는 두 경계를 포함한 구간 안의 값이 해입니다.",
          ),
        ],
        [study("inequality", { expression: "x^2-5*x+6 <= 0" })],
      ),
  },
  {
    id: "function-intersections",
    category: "함수 분석",
    title: "두 함수의 값과 교점",
    description: "같은 x에서 두 함수값을 비교하고 교점·꼭짓점을 찾습니다.",
    aiPrompt:
      "y=x^2와 y=2x+3을 같은 좌표계에서 비교하고 변수 슬라이더·함수값 차이·교점·꼭짓점을 확인하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "두 함수의 값과 교점",
        "f(x)=x²와 g(x)=2x+3을 비교하세요. 선택한 x에서 두 함수값의 차이를 구하고, 그래프에서 교점과 꼭짓점을 확인합니다.",
        [variable("probe", "1", "비교할 x", { min: -3, max: 4, step: 0.25 })],
        [
          step("f_value", "probe^2", "f에 같은 x를 대입합니다."),
          step("g_value", "2*probe+3", "g에도 같은 x를 대입합니다."),
          step(
            "difference_value",
            "f_value-g_value",
            "두 함수값의 차이입니다. 0이면 교점입니다.",
          ),
        ],
        "difference_value",
        [
          check(
            "difference_value + g_value",
            "f_value",
            "차이에 g의 값을 더하면 f의 값입니다.",
          ),
        ],
        [
          study("functions", {
            expression: "x^2",
            secondary: "2*x+3",
            min: -3,
            max: 4,
            point: "probe",
          }),
        ],
      ),
  },
  {
    id: "derivative-tangent",
    category: "미적분",
    title: "도함수와 접선",
    description:
      "기울기와 접선의 절편을 구하고 접선이 접점을 지나는지 검산합니다.",
    aiPrompt:
      "f(x)=x^3-3x의 x=2에서 도함수·기울기·접선을 구하고 접점 대입 검산과 그래프가 있는 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "도함수와 접선",
        "f(x)=x³−3x의 선택한 지점에서 접선의 기울기와 식을 구하세요. 도함수는 f′(x)=3x²−3이며 접선이 접점을 지나는지도 확인합니다.",
        [variable("probe", "2", "접점의 x", { min: -3, max: 3, step: 0.25 })],
        [
          step("slope_value", "3*probe^2-3", "도함수에 접점의 x를 대입합니다."),
          step(
            "height_value",
            "probe^3-3*probe",
            "원래 함수에서 접점의 y를 구합니다.",
          ),
          step(
            "intercept_value",
            "height_value-slope_value*probe",
            "접선 y=mx+b에서 b를 구합니다.",
          ),
        ],
        "slope_value",
        [
          check(
            "slope_value*probe+intercept_value",
            "height_value",
            "접선이 원래 함수의 접점을 지나야 합니다.",
          ),
        ],
        [
          study("calculus", {
            expression: "x^3-3*x",
            min: -3,
            max: 3,
            point: "probe",
          }),
        ],
      ),
  },
  {
    id: "integral-area",
    category: "미적분",
    title: "정적분과 넓이",
    description:
      "원시함수의 끝점 값을 빼서 구한 적분을 수치 적분·음영과 비교합니다.",
    aiPrompt:
      "0부터2까지 a*x^2의 정적분을 원시함수 대입 단계와 검산·넓이 음영·계수 슬라이더가 있는 풀이 카드로 작성해줘.",
    create: () =>
      worksheet(
        "정적분과 넓이",
        "0부터 2까지 scale·x²의 부호 있는 정적분을 구하세요. 원시함수 scale·x³/3의 끝점 값을 빼고, 수치 적분 및 넓이 음영과 비교합니다.",
        [
          variable("scale", "1", "함수의 계수", {
            min: -2,
            max: 2,
            step: 0.25,
          }),
        ],
        [
          step(
            "primitive_at_end",
            "scale*2^3/3",
            "원시함수에 위끝 2를 대입합니다.",
          ),
          step(
            "primitive_at_start",
            "scale*0^3/3",
            "원시함수에 아래끝 0을 대입합니다.",
          ),
          step(
            "signed_integral",
            "primitive_at_end-primitive_at_start",
            "위끝 값에서 아래끝 값을 뺍니다.",
          ),
        ],
        "signed_integral",
        [
          check(
            "signed_integral",
            "8*scale/3",
            "끝점 대입으로 정리한 식과 비교합니다.",
          ),
        ],
        [
          study("calculus", {
            operation: "integral",
            expression: "scale*x^2",
            min: 0,
            max: 2,
            point: "1",
          }),
        ],
      ),
  },
  {
    id: "vector-products",
    category: "벡터·행렬·통계",
    title: "벡터의 내적과 외적",
    description: "내적·외적을 계산하고 외적이 두 벡터에 수직인지 확인합니다.",
    aiPrompt:
      "벡터 [1,2,3]과 [4,5,6]의 내적·외적을 구하고 수직성을 검산하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "벡터의 내적과 외적",
        "두 벡터의 내적과 외적을 구하세요. 외적과 각 원래 벡터의 내적이 0인지 확인하면 수직성을 검산할 수 있습니다. 최종 답은 두 원래 벡터의 내적입니다.",
        [
          variable("vec_u", "[1, 2, 3]", "첫 번째 벡터"),
          variable("vec_v", "[4, 5, 6]", "두 번째 벡터"),
        ],
        [
          step(
            "inner_product",
            "dot(vec_u, vec_v)",
            "같은 성분끼리 곱해 더합니다.",
          ),
          step(
            "outer_product",
            "cross(vec_u, vec_v)",
            "두 벡터에 수직인 외적을 계산합니다.",
          ),
        ],
        "inner_product",
        [
          check(
            "dot(outer_product, vec_u)",
            "0",
            "외적은 첫 번째 벡터와 수직입니다.",
          ),
          check(
            "dot(outer_product, vec_v)",
            "0",
            "외적은 두 번째 벡터와 수직입니다.",
          ),
        ],
        [study("linear", { expression: "cross(vec_u, vec_v)" })],
      ),
  },
  {
    id: "matrix-inverse",
    category: "벡터·행렬·통계",
    title: "역행렬과 단위행렬 검산",
    description:
      "행렬식을 확인한 뒤 역행렬을 구하고 곱이 단위행렬인지 확인합니다.",
    aiPrompt:
      "행렬 [1,2;3,4]의 행렬식·역행렬을 구하고 단위행렬로 검산하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "역행렬과 단위행렬 검산",
        "주어진 2×2 행렬의 행렬식과 역행렬을 구하세요. 원래 행렬과 역행렬의 곱이 단위행렬인지 원소별로 검산합니다.",
        [variable("matrix_a", "[1, 2; 3, 4]", "원래 행렬")],
        [
          step(
            "det_value",
            "det(matrix_a)",
            "행렬식이 0이 아니면 역행렬이 존재합니다.",
          ),
          step("inverse_matrix", "inv(matrix_a)", "역행렬을 계산합니다."),
          step(
            "identity_check",
            "matrix_a*inverse_matrix",
            "원래 행렬과 역행렬을 곱합니다.",
          ),
        ],
        "inverse_matrix",
        [
          check(
            "identity_check",
            "identity(2)",
            "곱의 각 원소가 2×2 단위행렬과 같아야 합니다.",
          ),
        ],
        [study("linear", { expression: "inv(matrix_a)" })],
      ),
  },
  {
    id: "statistics-summary",
    category: "벡터·행렬·통계",
    title: "자료의 평균과 흩어짐",
    description: "평균·모분산·모표준편차를 계산하고 표본 통계량과 구분합니다.",
    aiPrompt:
      "자료 [2,4,4,4,5,5,7,9]의 평균·모분산·모표준편차를 구하고 표본분산과 구분하는 문제 풀이 카드를 작성해줘.",
    create: () =>
      worksheet(
        "자료의 평균과 흩어짐",
        "주어진 자료를 모집단 전체로 보고 평균·모분산·모표준편차를 구하세요. 아래 통계 요약에서 n으로 나누는 모분산과 n−1로 나누는 표본분산을 구분합니다.",
        [variable("scores", "[2, 4, 4, 4, 5, 5, 7, 9]", "관측값")],
        [
          step("mean_value", "mean(scores)", "자료의 합을 자료 수로 나눕니다."),
          step(
            "population_variance",
            'variance(scores, "uncorrected")',
            "제곱 편차의 합을 n으로 나누는 모분산입니다.",
          ),
          step(
            "population_std",
            'std(scores, "uncorrected")',
            "모분산의 제곱근을 구합니다.",
          ),
        ],
        "mean_value",
        [
          check(
            "population_std^2",
            "population_variance",
            "모표준편차를 제곱하면 모분산입니다.",
          ),
        ],
        [study("statistics", { expression: "scores" })],
      ),
  },
  {
    id: "binomial-probability",
    category: "벡터·행렬·통계",
    title: "이항확률과 기댓값",
    description:
      "독립 시행에서 정확히 k번 성공할 확률을 조합과 곱셈으로 계산합니다.",
    aiPrompt:
      "성공 확률이 0.5인 독립 시행 10번에서 정확히 3번 성공할 이항확률을 조합 계산·확률 검산·기댓값이 있는 풀이 카드로 작성해줘.",
    create: () =>
      worksheet(
        "이항확률과 기댓값",
        "매 시행이 독립이고 성공 확률이 같은 실험을 10번 반복합니다. 정확히 3번 성공할 확률과 성공 횟수의 기댓값을 구하세요. 변수는 0≤k≤n, 0≤p≤1을 만족해야 합니다.",
        [
          variable("n_trials", "10", "시행 횟수", { min: 0, max: 20, step: 1 }),
          variable("p_success", "0.5", "성공 확률", {
            min: 0,
            max: 1,
            step: 0.05,
          }),
          variable("k_successes", "3", "성공 횟수", {
            min: 0,
            max: 10,
            step: 1,
          }),
        ],
        [
          step(
            "ways",
            "combinations(n_trials, k_successes)",
            "성공할 시행을 고르는 경우의 수입니다.",
          ),
          step(
            "probability_value",
            "ways*p_success^k_successes*(1-p_success)^(n_trials-k_successes)",
            "각 경우의 성공·실패 확률을 곱합니다.",
          ),
          step(
            "expected_successes",
            "n_trials*p_success",
            "성공 횟수의 기댓값은 np입니다.",
          ),
        ],
        "probability_value",
        [
          check(
            "probability_value >= 0 and probability_value <= 1",
            "true",
            "계산한 확률은 0부터 1 사이여야 합니다.",
          ),
        ],
        [
          study("statistics", {
            operation: "binomial",
            expression: "n_trials",
            secondary: "p_success",
            point: "k_successes",
          }),
        ],
      ),
  },
];
export function createWorksheetExample(id: string): MathWorksheet {
  const example = WORKSHEET_EXAMPLES.find((entry) => entry.id === id);
  if (!example) throw Error("알 수 없는 문제 풀이 예제입니다.");
  return example.create();
}
