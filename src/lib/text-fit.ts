type TextItem = {
  id: string;
  type: string;
  w: number;
  h: number;
  scale?: number;
  variant?: string;
};
export const supportsTextFit = (node: TextItem) =>
  ["text", "sticky", "rect", "ellipse", "diamond", "frame"].includes(
    node.type,
  ) && node.variant !== "column";

/** Measure the rendered Markdown at its intrinsic size or the fixed node width. */
export function measureTextFit(
  node: TextItem,
  mode: "both" | "height" | "width" = "both",
): { w: number; h: number } | null {
  if (!supportsTextFit(node)) return null;
  const original = document.getElementById("node-" + node.id);
  if (!original) return null;
  const clone = original.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.dataset.autoFit = mode;
  clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  clone
    .querySelectorAll(
      ".selection-corner,.connector-handle,.inline-editor,.rich-editor-wrap",
    )
    .forEach((el) => el.remove());
  Object.assign(clone.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: "max-content",
    height: "auto",
    minWidth: "0",
    minHeight: "0",
    maxWidth: "none",
    maxHeight: "none",
    transform: "none",
    visibility: "hidden",
    pointerEvents: "none",
    overflow: "visible",
  });
  clone
    .querySelectorAll<HTMLElement>(
      ".node-text,.markdown-body,.sticky-content,.rich-text-content",
    )
    .forEach((el) =>
      Object.assign(el.style, {
        height: "auto",
        maxHeight: "none",
        overflow: "visible",
      }),
    );
  document.body.appendChild(clone);
  try {
    const minimum = node.type === "frame" ? 220 : 32;
    const style = getComputedStyle(clone);
    const borderWidth =
      parseFloat(style.borderLeftWidth || "0") +
      parseFloat(style.borderRightWidth || "0");
    const natural = Math.max(
      clone.getBoundingClientRect().width,
      clone.scrollWidth + borderWidth,
    );
    const inset =
      parseFloat(style.paddingLeft) +
      parseFloat(style.paddingRight) +
      parseFloat(style.borderLeftWidth || "0") +
      parseFloat(style.borderRightWidth || "0");
    const contentWidth = Math.max(0, natural - inset);
    const extraWidth =
      node.type === "diamond"
        ? Math.max(20, contentWidth * 0.4)
        : node.type === "ellipse"
          ? Math.max(12, contentWidth * 0.15)
          : 2;
    if (mode === "width") {
      let width = Math.ceil(Math.max(minimum, natural + 2));
      // Measure at the actual fixed height, including vertical alignment.
      clone
        .querySelectorAll<HTMLElement>(
          ".node-text,.markdown-body,.sticky-content,.rich-text-content",
        )
        .forEach((el) => el.style.removeProperty("height"));
      clone.style.height = node.h / (node.scale ?? 1) + "px";
      clone.style.width = width + "px";
      if (
        (node.type === "ellipse" || node.type === "diamond") &&
        getComputedStyle(clone.querySelector(".node-text") || clone)
          .textAlign === "center"
      ) {
        const box = clone.getBoundingClientRect();
        const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
        let current: Node | null;
        while ((current = walker.nextNode())) {
          if (!current.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(current);
          for (const rect of Array.from(range.getClientRects())) {
            const x = Math.max(
              Math.abs(rect.left - (box.left + box.width / 2)),
              Math.abs(rect.right - (box.left + box.width / 2)),
            );
            const y = Math.max(
              Math.abs(rect.top - (box.top + box.height / 2)),
              Math.abs(rect.bottom - (box.top + box.height / 2)),
            );
            const fraction = (2 * y) / box.height;
            if (fraction >= 1) continue; // A width change cannot repair insufficient height.
            const divisor =
              node.type === "diamond"
                ? 1 - fraction
                : Math.sqrt(1 - fraction * fraction);
            width = Math.max(width, Math.ceil((2 * x + 4) / divisor + 2));
          }
        }
      }
      return { w: width * (node.scale ?? 1), h: node.h };
    }
    const w =
      mode === "height"
        ? node.w / (node.scale ?? 1)
        : Math.ceil(Math.max(minimum, natural + extraWidth));
    clone.style.width = w + "px";
    const box = clone.getBoundingClientRect();
    let h = box.height;
    if (node.type === "frame") {
      const footer = clone.querySelector<HTMLElement>(".frame-foot");
      h += (footer?.getBoundingClientRect().height ?? 16) + 12;
    }
    if (node.type === "ellipse" || node.type === "diamond") {
      const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
      let current: Node | null;
      while ((current = walker.nextNode())) {
        if (!current.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(current);
        for (const rect of Array.from(range.getClientRects())) {
          const x = Math.max(
            Math.abs(rect.left - (box.left + w / 2)),
            Math.abs(rect.right - (box.left + w / 2)),
          );
          const y = Math.max(
            Math.abs(rect.top - (box.top + box.height / 2)),
            Math.abs(rect.bottom - (box.top + box.height / 2)),
          );
          const fraction = Math.min(0.98, (2 * x) / w);
          const divisor =
            node.type === "diamond"
              ? 1 - fraction
              : Math.sqrt(1 - fraction * fraction);
          h = Math.max(h, (2 * y) / divisor + 8);
        }
      }
    }
    const scale = node.scale ?? 1;
    return {
      w: w * scale,
      h: Math.ceil(Math.max(24, h + 2)) * scale,
    };
  } finally {
    clone.remove();
  }
}
