import { isItemEditable } from "../lib/board-layers";
import { useLayoutEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Doc } from "../lib/board-types";
import { measureTextFit, supportsTextFit } from "../lib/text-fit";
export function useAutoFit(
  doc: Doc,
  setDoc: Dispatch<SetStateAction<Doc>>,
  editing: string | null,
  enabled = true,
) {
  useLayoutEffect(() => {
    if (!enabled) return;
    const items = doc.nodes.filter(
      (n) => n.autoFit && supportsTextFit(n) && isItemEditable(doc, n),
    );
    if (!items.length) return;
    let pending = 0,
      live = true;
    const measure = () => {
      if (!live) return;
      const patches = new Map<
        string,
        { w: number; h: number; x: number; y: number }
      >();
      for (const n of items) {
        if (n.id === editing && n.richText !== undefined) continue;
        const size = measureTextFit(n, n.autoFit);
        if (!size) continue;
        if (Math.abs(size.w - n.w) < 0.75 && Math.abs(size.h - n.h) < 0.75)
          continue;
        patches.set(n.id, {
          ...size,
          x: n.autoFit !== "both" ? n.x : n.x + (n.w - size.w) / 2,
          y: n.autoFit !== "both" ? n.y : n.y + (n.h - size.h) / 2,
        });
      }
      if (patches.size)
        setDoc((current) =>
          current === doc
            ? {
                ...current,
                nodes: current.nodes.map((n) => ({
                  ...n,
                  ...patches.get(n.id),
                })),
              }
            : current,
        );
    };
    const schedule = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    const treeChanges = new MutationObserver(schedule);
    const trees: HTMLElement[] = [];
    for (const n of items) {
      const el = document.getElementById("node-" + n.id);
      const mindmap = el?.querySelector("svg.mindmap-content");
      if (mindmap) {
        // Font loading recalculates the SVG's intrinsic layout without changing
        // its viewport. Follow viewBox updates as well as document edits.
        treeChanges.observe(mindmap, {
          attributes: true,
          attributeFilter: ["viewBox"],
        });
      }
      const mermaid = el?.querySelector(".mermaid-content");
      if (mermaid) {
        treeChanges.observe(mermaid, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["viewBox"],
        });
      }
      el?.querySelectorAll(
        ".markdown-body,.rich-text-content,.frame-title,.sticky-content,.tree-memo-content,.data-sheet-view table,.math-item-content",
      ).forEach((c) => observer.observe(c));
      const tree = el?.querySelector<HTMLElement>(
        ".tree-memo-outliner,.data-sheet-view",
      );
      if (tree) {
        // Folding and edits can change intrinsic width without resizing the
        // fixed-width scroller. Input also covers a textarea's unsaved draft.
        treeChanges.observe(tree, {
          childList: true,
          characterData: true,
          subtree: true,
        });
        tree.addEventListener("input", schedule);
        trees.push(tree);
      }
    }
    document.fonts?.addEventListener("loadingdone", schedule);
    return () => {
      live = false;
      cancelAnimationFrame(pending);
      observer.disconnect();
      treeChanges.disconnect();
      trees.forEach((tree) => tree.removeEventListener("input", schedule));
      document.fonts?.removeEventListener("loadingdone", schedule);
    };
  }, [doc, setDoc, editing, enabled]);
}
