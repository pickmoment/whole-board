import { createElement, useMemo, type ReactNode } from "react";
import {
  parse,
  isOperatorNode,
  isParenthesisNode,
  isFunctionNode,
  isSymbolNode,
  isConstantNode,
  isAssignmentNode,
  isArrayNode,
  type MathNode,
} from "mathjs";

const element = (tag: string, ...children: ReactNode[]) =>
  createElement(tag, null, ...children);
/** Native MathML keeps student notation accessible without injecting HTML or loading a CDN. */
export function MathNotation({ expression }: { expression: string }) {
  const rendered = useMemo(() => {
    let remaining = 160;
    const draw = (node: MathNode): ReactNode => {
      if (--remaining < 0) throw Error("Large expression");
      if (isConstantNode(node))
        return element(
          typeof node.value === "string" ? "mtext" : "mn",
          node.toString(),
        );
      if (isArrayNode(node)) {
        const rows = node.items.every(isArrayNode)
          ? node.items.map((r) => r.items)
          : [node.items];
        return element(
          "mrow",
          element("mo", "["),
          element(
            "mtable",
            ...rows.map((r) =>
              element("mtr", ...r.map((v) => element("mtd", draw(v)))),
            ),
          ),
          element("mo", "]"),
        );
      }
      if (isSymbolNode(node))
        return element(
          "mi",
          (
            { pi: "π", theta: "θ", alpha: "α", beta: "β" } as Record<
              string,
              string
            >
          )[node.name] ?? node.name,
        );
      if (isParenthesisNode(node))
        return element(
          "mrow",
          element("mo", "("),
          draw(node.content),
          element("mo", ")"),
        );
      if (isAssignmentNode(node))
        return element(
          "mrow",
          draw(node.object),
          element("mo", "="),
          draw(node.value),
        );
      if (isOperatorNode(node)) {
        if (node.op === "/" && node.args.length === 2)
          return element("mfrac", draw(node.args[0]), draw(node.args[1]));
        if (node.op === "^" && node.args.length === 2)
          return element("msup", draw(node.args[0]), draw(node.args[1]));
        const op =
          (
            {
              "*": "×",
              "-": "−",
              "==": "=",
              "<=": "≤",
              ">=": "≥",
              "!=": "≠",
            } as Record<string, string>
          )[node.op] ?? node.op;
        if (node.args.length === 1)
          return node.fn === "factorial"
            ? element("mrow", draw(node.args[0]), element("mo", "!"))
            : element("mrow", element("mo", op), draw(node.args[0]));
        return element(
          "mrow",
          ...node.args.flatMap((arg, i) =>
            i ? [element("mo", op), draw(arg)] : [draw(arg)],
          ),
        );
      }
      if (isFunctionNode(node)) {
        if (node.fn.toString() === "sqrt" && node.args.length === 1)
          return element("msqrt", draw(node.args[0]));
        if (node.fn.toString() === "abs" && node.args.length === 1)
          return element(
            "mrow",
            element("mo", "|"),
            draw(node.args[0]),
            element("mo", "|"),
          );
        return element(
          "mrow",
          element("mi", node.fn.toString()),
          element("mo", "("),
          ...node.args.flatMap((arg, i) =>
            i ? [element("mo", ","), draw(arg)] : [draw(arg)],
          ),
          element("mo", ")"),
        );
      }
      return element("mtext", node.toString());
    };
    try {
      return draw(parse(expression));
    } catch {
      return element("mtext", expression);
    }
  }, [expression]);
  return (
    <span className="math-notation">
      {createElement(
        "math",
        {
          xmlns: "http://www.w3.org/1998/Math/MathML",
          "aria-label": expression,
          displaystyle: "true",
        },
        rendered,
      )}
    </span>
  );
}
