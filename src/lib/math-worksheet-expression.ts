import { isUnit, parse } from "mathjs";
import { realNumber, finiteMathValue, displayMathValue } from "./math-values";
import { compileExpression, mathErrorMessage } from "./math-evaluation";

const blocked = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "import",
  "createUnit",
  "evaluate",
  "parse",
  "parser",
  "compile",
  "config",
  "reviver",
]);
export const worksheetMessage = (error: unknown) => {
  const text = error instanceof Error ? error.message : String(error);
  if (text.startsWith("Undefined symbol "))
    return `정의되지 않은 변수: ${text.slice(17)}`;
  if (
    /Units do not match|Cannot convert.*unit|Units do not have matching base/i.test(
      text,
    )
  )
    return "단위가 서로 맞지 않습니다.";
  return mathErrorMessage(error);
};
export function worksheetExpression(source: string) {
  if (!source.trim()) throw Error("값이나 계산식을 입력하세요.");
  const node = parse(source);
  const symbols = new Set<string>();
  node.traverse((part) => {
    if (
      ["AssignmentNode", "FunctionAssignmentNode", "BlockNode"].includes(
        part.type,
      )
    )
      throw Error("값을 바꾸는 명령 대신 계산식만 입력하세요.");
    if (part.type === "SymbolNode") {
      const name = part.toString();
      if (blocked.has(name))
        throw Error("이 명령은 풀이 계산식에서 사용할 수 없습니다.");
      symbols.add(name);
    }
  });
  return { compiled: compileExpression(source), symbols, node };
}
export const worksheetNumber = realNumber;
export const worksheetFinite = finiteMathValue;
export const worksheetDisplay = displayMathValue;
export function validWorksheetName(name: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || blocked.has(name))
    throw Error(
      "이름은 영문 또는 _로 시작하고 영문·숫자·_만 사용할 수 있습니다.",
    );
  try {
    const existing: unknown = compileExpression(name).evaluate();
    if (!isUnit(existing))
      throw Error("함수나 상수 이름은 결과 이름으로 사용할 수 없습니다.");
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Undefined symbol "))
      return;
    throw error;
  }
}
