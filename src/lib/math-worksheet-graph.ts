import { isUnit, unit } from "mathjs";
import type { WorksheetGraph } from "./math-worksheet";
import {
  worksheetExpression,
  worksheetNumber,
  worksheetMessage,
  validWorksheetName,
} from "./math-worksheet-expression";

export type GraphPoint = { x: number; y: number };
export type WorksheetGraphValue = {
  points: (GraphPoint | null)[];
  overlays?: { label: string; color: string; points: (GraphPoint | null)[] }[];
  features?: (GraphPoint & { label: string })[];
  shade?: boolean;
  yMin: number;
  yMax: number;
  yUnit: string;
  point?: GraphPoint;
  pointX?: number;
  error?: string;
  pointError?: string;
};

export function graphTickStep(span: number): number {
  const scale = 10 ** Math.floor(Math.log10(Math.max(span / 4, 1e-300)));
  const fraction = span / 4 / scale;
  return (
    (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * scale
  );
}

export function graphTicks(min: number, max: number): number[] {
  const step = graphTickStep(max - min);
  const start = Math.ceil(min / step);
  return Array.from({ length: 7 }, (_, i) => (start + i) * step).filter(
    (value) => value >= min && value <= max,
  );
}

/** All samples share the current worksheet's constants; only the axis symbol varies. */
export function evaluateWorksheetGraph(
  graph: WorksheetGraph,
  scope: Map<string, unknown>,
): WorksheetGraphValue {
  const result: WorksheetGraphValue = {
    points: [],
    yMin: -1,
    yMax: 1,
    yUnit: graph.yUnit,
  };
  try {
    validWorksheetName(graph.variable);
    const span = graph.max - graph.min;
    if (
      !Number.isFinite(graph.min) ||
      !Number.isFinite(graph.max) ||
      !Number.isFinite(span) ||
      span <= 0
    )
      throw Error(
        "가로축의 최솟값은 최댓값보다 작아야 해요. 유한한 범위를 입력하세요.",
      );
    const input = worksheetExpression(
      graph.expression.replace(/^y\s*=\s*/, ""),
    );
    const sampleScope = new Map(scope);
    let outputUnit: string | undefined = graph.yUnit.trim() || undefined;
    if (graph.xUnit.trim()) unit(1, graph.xUnit.trim());
    if (outputUnit) unit(1, outputUnit);
    const at = (x: number): GraphPoint => {
      sampleScope.set(
        graph.variable,
        graph.xUnit.trim() ? unit(x, graph.xUnit.trim()) : x,
      );
      const value: unknown = input.compiled.evaluate(sampleScope);
      if (outputUnit === undefined)
        outputUnit = isUnit(value) ? value.formatUnits() : "";
      const y = isUnit(value)
        ? outputUnit
          ? value.toNumber(outputUnit)
          : worksheetNumber(value.value)
        : outputUnit
          ? (() => {
              throw Error("세로축 단위와 계산 결과의 단위가 맞지 않아요.");
            })()
          : worksheetNumber(value);
      if (!Number.isFinite(y))
        throw Error("이 지점에서 함수가 정의되지 않아요.");
      return { x, y };
    };
    let firstError: unknown;
    for (let i = 0; i <= 240; i++) {
      try {
        result.points.push(at(graph.min + span * (i / 240)));
      } catch (error) {
        firstError ??= error;
        result.points.push(null);
      }
    }
    const values = result.points
      .flatMap((p) => (p ? [p.y] : []))
      .sort((a, b) => a - b);
    if (!values.length)
      throw firstError ?? Error("이 범위에서 표시할 수 있는 실수 값이 없어요.");
    // Trim extreme tails so asymptotes do not collapse the useful part of the plot.
    const low = values[Math.floor((values.length - 1) * 0.02)];
    const high = values[Math.ceil((values.length - 1) * 0.98)];
    const padding = Math.max((high - low) * 0.12, Math.abs(high) * 0.02, 0.5);
    const step = graphTickStep(high - low + padding * 2);
    result.yMin =
      low >= 0 && high > 0
        ? Math.max(0, Math.floor((low - padding) / step) * step)
        : Math.floor((low - padding) / step) * step;
    result.yMax =
      high <= 0 && low < 0
        ? Math.min(0, Math.ceil((high + padding) / step) * step)
        : Math.ceil((high + padding) / step) * step;
    if (graph.yMin !== undefined || graph.yMax !== undefined) {
      if (
        !Number.isFinite(graph.yMin) ||
        !Number.isFinite(graph.yMax) ||
        graph.yMin! >= graph.yMax!
      )
        throw Error("세로축의 최솟값은 최댓값보다 작아야 해요.");
      result.yMin = graph.yMin!;
      result.yMax = graph.yMax!;
    }
    if (
      !Number.isFinite(result.yMax - result.yMin) ||
      result.yMax <= result.yMin
    )
      throw Error("결과가 너무 커요. 가로축 범위를 줄여 주세요.");
    // Test between adjacent samples too: never connect across a pole or a domain gap.
    const points = result.points;
    result.points = [];
    for (let i = 0; i < points.length; i++) {
      const current = points[i],
        previous = points[i - 1];
      if (previous && current) {
        try {
          const middle = at(previous.x + (current.x - previous.x) / 2);
          if (
            Math.abs(middle.y - (previous.y + current.y) / 2) >
            (result.yMax - result.yMin) * 0.2
          )
            result.points.push(null);
        } catch {
          result.points.push(null);
        }
      }
      result.points.push(current);
    }
    result.yUnit = outputUnit ?? "";
    if (graph.point.trim()) {
      try {
        const value: unknown = worksheetExpression(
          graph.point,
        ).compiled.evaluate(scope);
        const x = isUnit(value)
          ? graph.xUnit.trim()
            ? value.toNumber(graph.xUnit.trim())
            : (() => {
                throw Error(
                  "확인할 값에 단위가 있어요. 가로축 단위를 지정하세요.",
                );
              })()
          : worksheetNumber(value);
        result.pointX = x;
        result.point = at(x);
      } catch (error) {
        result.pointError = worksheetMessage(error);
      }
    }
  } catch (error) {
    result.error = worksheetMessage(error);
  }
  return result;
}
