import { parse, SymbolNode } from "mathjs";

// Some unit names overlap with mathjs functions or physical constants.
// Resolve standalone unit symbols while preserving calls such as min(1, 2).
const unitAliases: Record<string, string> = {
  min: "minute",
  sec: "second",
  chain: "chains",
  coulomb: "C",
};
export function compileExpression(expression: string) {
  return parse(expression)
    .transform((node, path, parent) => {
      if (node.type === "SymbolNode") {
        const replacement = unitAliases[node.toString()];
        if (replacement && !(parent?.type === "FunctionNode" && path === "fn"))
          return new SymbolNode(replacement);
      }
      return node;
    })
    .compile();
}
export function evaluateExpression(expression: string) {
  return compileExpression(expression).evaluate();
}

export function mathErrorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (/Parenthesis.*expected/i.test(text))
    return "닫는 괄호 )가 필요해요. 괄호의 짝을 확인하세요.";
  if (/Unexpected end|Value expected/i.test(text))
    return "식이 아직 끝나지 않았어요. 연산자 뒤의 값과 괄호를 확인하세요.";
  if (text.startsWith("Undefined symbol "))
    return `정의되지 않은 변수: ${text.slice(17)}. 변수표와 철자를 확인하세요.`;
  if (/Undefined function /i.test(text))
    return "알 수 없는 함수예요. 함수 이름과 참고서의 사용 예를 확인하세요.";
  if (/Units do not match|Cannot convert.*unit|matching base/i.test(text))
    return "단위가 서로 맞지 않아요. 길이·시간 등 같은 종류의 단위인지 확인하세요.";
  if (/Unexpected operator|Unexpected part/i.test(text))
    return "연산 기호의 위치를 확인하세요. 곱셈은 *, 거듭제곱은 ^로 입력해요.";
  return text;
}
