import { useLayoutEffect, useState } from "react";
import type { Item } from "../lib/board-types";

/** SVG fitting changes the displayed font independently of the stored layout font.
 * Report board pixels, including item scale but excluding the board's zoom.
 */
export function useMindMapFontSize(node: Item, fontSize: number) {
  const [rendered, setRendered] = useState(fontSize);
  useLayoutEffect(() => {
    if (node.type !== "mindmap") return;
    const svg = document
      .getElementById("node-" + node.id)
      ?.querySelector<SVGSVGElement>("svg.mindmap-content");
    if (!svg) return;
    const measure = () => {
      const bounds = svg.viewBox.baseVal;
      const style = getComputedStyle(svg);
      const width = parseFloat(style.width),
        height = parseFloat(style.height);
      if (!bounds.width || !bounds.height || !width || !height) return;
      const fit = Math.min(width / bounds.width, height / bounds.height);
      const next = fontSize * fit * (node.scale ?? 1);
      setRendered((old) => (Math.abs(old - next) < 0.001 ? old : next));
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(svg);
    const layout = new MutationObserver(measure);
    layout.observe(svg, { attributes: true, attributeFilter: ["viewBox"] });
    return () => {
      resize.disconnect();
      layout.disconnect();
    };
  }, [node.id, node.type, node.text, node.w, node.h, node.scale, fontSize]);
  return rendered;
}
