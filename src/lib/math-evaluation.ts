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
