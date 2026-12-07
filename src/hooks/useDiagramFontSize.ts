import { useLayoutEffect, useState } from "react";
import type { Item } from "../lib/board-types";

/** Measure representative diagram text in board pixels, excluding board zoom. */
export function useDiagramFontSize(node: Item, fontSize: number) {
  const [rendered, setRendered] = useState(fontSize);
  useLayoutEffect(() => {
    if (!["mindmap", "mermaid", "math"].includes(node.type)) return;
    const host = document.getElementById("node-" + node.id);
    if (!host) return;
    let observed: SVGSVGElement | null = null;
    const measure = () => {
      if (node.type === "math") {
        const content = host.querySelector<HTMLElement>(".math-item-content");
        const expression = content?.querySelector(".math-expression");
        if (!content || !expression) return;
        const matrix = new DOMMatrix(getComputedStyle(content).transform);
        const next =
          parseFloat(getComputedStyle(expression).fontSize) *
          Math.hypot(matrix.a, matrix.b) *
          (node.scale ?? 1);
        setRendered((old) => (Math.abs(old - next) < 0.001 ? old : next));
        return;
      }
      const svg = host.querySelector<SVGSVGElement>(
        "svg.mindmap-content, .mermaid-content > svg",
      );
      if (svg !== observed) {
        if (observed) resize.unobserve(observed);
        if (svg) resize.observe(svg);
        observed = svg;
      }
      if (!svg) return;
      const bounds = svg.viewBox.baseVal;
      const style = getComputedStyle(svg);
      const width = parseFloat(style.width),
        height = parseFloat(style.height);
      if (!bounds.width || !bounds.height || !width || !height) return;
      const label =
        svg.querySelector("[data-mindmap-node] > text, .nodeLabel") ??
        svg.querySelector("text.actor") ??
        svg.querySelector("text, .label");
      const intrinsic = label
        ? parseFloat(getComputedStyle(label).fontSize)
        : fontSize;
      const fit = Math.min(width / bounds.width, height / bounds.height);
      const graphics =
        label instanceof SVGGraphicsElement
          ? label
          : label?.closest("foreignObject");
      const rootMatrix = svg.getScreenCTM();
      const labelMatrix =
        graphics instanceof SVGGraphicsElement ? graphics.getScreenCTM() : null;
      const nestedScale =
        rootMatrix && labelMatrix
          ? Math.hypot(labelMatrix.a, labelMatrix.b) /
            Math.hypot(rootMatrix.a, rootMatrix.b)
          : 1;
      const next =
        (Number.isFinite(intrinsic) ? intrinsic : fontSize) *
        fit *
        nestedScale *
        (node.scale ?? 1);
      setRendered((old) => (Math.abs(old - next) < 0.001 ? old : next));
    };
    const resize = new ResizeObserver(measure);
    resize.observe(host);
    const layout = new MutationObserver(measure);
    // Mermaid replaces its SVG asynchronously after content, font or source edits.
    layout.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["viewBox", "style", "width", "height"],
    });
    measure();
    return () => {
      resize.disconnect();
      layout.disconnect();
    };
  }, [node.id, node.type, node.text, node.w, node.h, node.scale, fontSize]);
  return rendered;
}
