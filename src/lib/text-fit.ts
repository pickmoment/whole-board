type TextItem = {
  id: string;
  type: string;
  w: number;
  h: number;
  scale?: number;
  variant?: string;
  text?: string;
};
export const supportsTextFit = (node: TextItem) => {
  if (node.type === "chart") {
    try {
      return JSON.parse(node.text ?? "").type === "table";
    } catch {
      return false;
    }
  }
  return (
    [
      "text",
      "sticky",
      "rect",
      "ellipse",
      "diamond",
      "frame",
      "mindmap",
      "mermaid",
      "math",
    ].includes(node.type) && node.variant !== "column"
  );
};

/** Measure rendered content at its intrinsic size or along a fixed axis. */
export function measureTextFit(
  node: TextItem,
  mode: "both" | "height" | "width" = "both",
): { w: number; h: number } | null {
  if (!supportsTextFit(node)) return null;
  const original = document.getElementById("node-" + node.id);
  if (!original) return null;
  if (node.type === "chart") return measureSheetFit(original, node, mode);
  if (["mindmap", "mermaid", "math"].includes(node.type)) {
    const svg = original.querySelector<SVGSVGElement>(
      "svg.mindmap-content, .mermaid-content > svg",
    );
    const formula = original.querySelector<HTMLElement>(".math-item-content");
    const formulaStyle = formula ? getComputedStyle(formula) : null;
    const bounds = formulaStyle
      ? {
          width: parseFloat(formulaStyle.width),
          height: parseFloat(formulaStyle.height),
        }
      : svg?.viewBox.baseVal;
    if (!bounds?.width || !bounds.height) return null;
    const style = getComputedStyle(original);
    const horizontal =
      parseFloat(style.paddingLeft) +
      parseFloat(style.paddingRight) +
      parseFloat(style.borderLeftWidth) +
      parseFloat(style.borderRightWidth);
    const vertical =
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) +
      parseFloat(style.borderBottomWidth);
    const scale = node.scale ?? 1;
    // SVG scales uniformly inside its viewport. Fit one axis to the other,
    // or restore the layout's natural size so adding branches stays readable.
    return {
      w:
        mode === "height"
          ? node.w
          : Math.max(
              32,
              Math.ceil(
                (mode === "width"
                  ? (Math.max(0, node.h / scale - vertical) * bounds.width) /
                    bounds.height
                  : bounds.width) + horizontal,
              ),
            ) * scale,
      h:
        mode === "width"
          ? node.h
          : Math.max(
              24,
              Math.ceil(
                (mode === "height"
                  ? (Math.max(0, node.w / scale - horizontal) * bounds.height) /
                    bounds.width
                  : bounds.height) + vertical,
              ),
            ) * scale,
    };
  }
  const clone = original.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.style.setProperty("--item-text-transform", "none");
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
  if (node.variant === "tree") {
    // A textarea's fixed box is not its draft's intrinsic size. Measure the
    // same text as a label so fitting also follows the row being edited.
    clone
      .querySelectorAll<HTMLTextAreaElement>(".tree-memo-inline-editor")
      .forEach((editor) => {
        const label = document.createElement("span");
        label.className = "tree-memo-label";
        label.textContent = editor.value || "\u200b";
        label.style.whiteSpace = "pre-wrap";
        label.style.overflowWrap = "anywhere";
        editor.replaceWith(label);
      });
    const outline = clone.querySelector<HTMLElement>(".tree-memo-outliner");
    if (outline)
      Object.assign(outline.style, {
        width: mode === "height" ? "100%" : "max-content",
        height: "auto",
        maxHeight: "none",
        overflow: "visible",
      });
  }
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

function measureSheetFit(
  original: HTMLElement,
  node: TextItem,
  mode: "both" | "height" | "width",
) {
  const sheet = original.querySelector<HTMLElement>(".data-sheet-view");
  if (!sheet) return null;
  const clone = sheet.cloneNode(true) as HTMLElement;
  const style = getComputedStyle(original),
    scale = node.scale ?? 1;
  const horizontal =
    parseFloat(style.borderLeftWidth || "0") +
    parseFloat(style.borderRightWidth || "0");
  const vertical =
    parseFloat(style.borderTopWidth || "0") +
    parseFloat(style.borderBottomWidth || "0");
  clone.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((input) => {
    const cell = document.createElement("div");
    cell.style.cssText = input.style.cssText;
    cell.textContent = input.value || "\u200b";
    input.replaceWith(cell);
  });
  Object.assign(clone.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width:
      mode === "height"
        ? `${Math.max(1, node.w / scale - horizontal)}px`
        : "max-content",
    height: "auto",
    minWidth: "0",
    maxWidth: "none",
    maxHeight: "none",
    visibility: "hidden",
    overflow: "visible",
    pointerEvents: "none",
  });
  const scroll = clone.querySelector<HTMLElement>(".data-sheet-scroll")!;
  Object.assign(scroll.style, {
    flex: "none",
    width: mode === "height" ? "100%" : "max-content",
    height: "auto",
    overflow: "visible",
  });
  clone.querySelector<HTMLElement>("table")!.style.width =
    mode === "height" ? "100%" : "max-content";
  document.body.appendChild(clone);
  try {
    const box = clone.getBoundingClientRect();
    return {
      w:
        mode === "height"
          ? node.w
          : Math.ceil(Math.max(180, box.width + horizontal + 2)) * scale,
      h:
        mode === "width"
          ? node.h
          : Math.ceil(Math.max(64, box.height + vertical + 2)) * scale,
    };
  } finally {
    clone.remove();
  }
}
