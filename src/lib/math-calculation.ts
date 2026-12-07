import {
  worksheetExpression,
  worksheetMessage,
} from "./math-worksheet-expression";
import {
  displayMathValue,
  finiteMathValue,
  mathValueNotation,
} from "./math-values";
import type { WorksheetValue } from "./math-worksheet-evaluation";

export const CALCULATION_LIMIT = 40;
export const isMultilineCalculation = (text: string) => /[\r\n]/.test(text);

/** Carry typed values forward without rounding or converting units to strings. */
export function evaluateCalculation(text: string): WorksheetValue[] {
  const lines = text.split(/\r?\n/);
  if (lines.length > CALCULATION_LIMIT)
    return [
      { value: "", error: `계산은 ${CALCULATION_LIMIT}줄까지 지원해요.` },
    ];
  let previous: unknown;
  let hasPrevious = false;
  let seen = false;
  return lines.map((line) => {
    const source = line.trim();
    if (!source) return { value: "" };
    try {
      if (source.length > 2000) throw Error("한 줄은 2,000자까지 입력하세요.");
      // A leading minus on the first calculation remains a unary minus.
      const continuation = seen && /^[+\-*/^]/.test(source);
      const { compiled, symbols } = worksheetExpression(
        continuation ? `ans ${source}` : source,
      );
      if (symbols.has("ans") && !hasPrevious)
        throw Error(
          seen
            ? "이전 줄의 오류를 먼저 수정하세요."
            : "이전 계산 결과가 없어요. 첫 줄에 계산식을 입력하세요.",
        );
      const raw = finiteMathValue(
        compiled.evaluate(hasPrevious ? { ans: previous } : {}),
      );
      previous = raw;
      hasPrevious = true;
      return { value: displayMathValue(raw), notation: mathValueNotation(raw) };
    } catch (error) {
      hasPrevious = false;
      return { value: "", error: worksheetMessage(error) };
    } finally {
      seen = true;
    }
  });
}
