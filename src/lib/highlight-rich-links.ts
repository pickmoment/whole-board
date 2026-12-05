import { findTextLinks } from "./text-links";

/** Input is already sanitized. Preserve rich formatting, including split URLs. */
export function highlightRichLinks(html: string): string {
  const root = document.createElement("div");
  root.innerHTML = html;
  const groups = new Map<Element, Text[]>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement!;
    const block =
      parent.closest("p,div,li,td,th,pre,h1,h2,h3,h4,h5,h6") ?? root;
    const nodes = groups.get(block) ?? [];
    nodes.push(node);
    groups.set(block, nodes);
  }
  for (const nodes of groups.values()) {
    const links = findTextLinks(nodes.map((node) => node.data).join(""));
    let offset = 0;
    for (const node of nodes) {
      const text = node.data;
      if (!node.parentElement?.closest("a")) {
        const fragment = document.createDocumentFragment();
        let cursor = 0;
        for (const link of links) {
          const start = Math.max(0, link.start - offset);
          const end = Math.min(text.length, link.end - offset);
          if (end <= start) continue;
          fragment.append(text.slice(cursor, start));
          const span = document.createElement("span");
          span.className = "text-link";
          span.dataset.textLinkHref = link.url;
          span.title = "Cmd/Ctrl+클릭하여 새 탭에서 열기";
          span.textContent = text.slice(start, end);
          fragment.append(span);
          cursor = end;
        }
        if (cursor) {
          fragment.append(text.slice(cursor));
          node.replaceWith(fragment);
        }
      }
      offset += text.length;
    }
  }
  root
    .querySelectorAll("a[href]")
    .forEach((link) =>
      link.setAttribute("title", "Cmd/Ctrl+클릭하여 새 탭에서 열기"),
    );
  return root.innerHTML;
}
