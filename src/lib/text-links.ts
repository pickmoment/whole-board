/** Only navigable links; never execute URLs embedded in board text. */
export function safeTextLink(value: string): string | null {
  try {
    const url = new URL(/^www\./i.test(value) ? "https://" + value : value);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export type TextLink = { start: number; end: number; url: string };

export function findTextLinks(text: string): TextLink[] {
  const found: TextLink[] = [];
  const links = /(?:https?:\/\/|www\.|mailto:|tel:)[^\s<>"'`]+/gi;
  for (const match of text.matchAll(links)) {
    if (match.index > 0 && /[\w@]/.test(text[match.index - 1])) continue;
    let value = match[0].replace(/[.,!?;:，。！？；：]+$/, "");
    for (const [open, close] of [
      ["(", ")"],
      ["[", "]"],
      ["{", "}"],
    ]) {
      while (
        value.endsWith(close) &&
        value.split(close).length > value.split(open).length
      )
        value = value.slice(0, -1);
    }
    const url = safeTextLink(value);
    if (url)
      found.push({ start: match.index, end: match.index + value.length, url });
  }
  return found;
}

export function textLinkAtOffset(text: string, offset: number): string | null {
  return (
    findTextLinks(text).find(
      (link) => offset >= link.start && offset < link.end,
    )?.url ?? null
  );
}

type Point = { clientX: number; clientY: number; target: EventTarget | null };
function textAtPoint(x: number, y: number) {
  const doc = document as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const caret = doc.caretPositionFromPoint?.(x, y);
  const range = caret ? null : doc.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode ?? range?.startContainer;
  const offset = caret?.offset ?? range?.startOffset ?? 0;
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.parentElement)
    return null;
  // Caret APIs snap to nearby text even on blank canvas. Require a glyph hit.
  for (const index of [offset, offset - 1]) {
    if (index < 0 || index >= (node.textContent?.length ?? 0)) continue;
    const glyph = document.createRange();
    glyph.setStart(node, index);
    glyph.setEnd(node, index + 1);
    if (
      ![...glyph.getClientRects()].some(
        (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom,
      )
    )
      continue;
    const container =
      node.parentElement.closest(
        'p,pre,li,td,th,.tree-memo-label,.frame-title,[contenteditable="true"]',
      ) ?? node.parentElement;
    const prefix = document.createRange();
    prefix.selectNodeContents(container);
    prefix.setEnd(node, index);
    return { container, offset: prefix.toString().length };
  }
  return null;
}

/** Mirror form text only for modified clicks, including wrapping and scrolling. */
function formTextLink(
  input: HTMLInputElement | HTMLTextAreaElement,
  point: Point,
) {
  if (
    input instanceof HTMLInputElement &&
    !["text", "url", "email", "search", "tel"].includes(input.type)
  )
    return null;
  const rect = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const mirror = document.createElement("div");
  const content = document.createElement("div");
  for (const key of [
    "font",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "word-spacing",
    "text-align",
    "text-indent",
    "tab-size",
    "padding",
    "border-width",
    "border-style",
    "box-sizing",
    "overflow-wrap",
    "word-break",
  ])
    mirror.style.setProperty(key, style.getPropertyValue(key));
  Object.assign(mirror.style, {
    position: "fixed",
    left: rect.left + "px",
    top: rect.top + "px",
    width: input.offsetWidth + "px",
    height: input.offsetHeight + "px",
    transform: `scale(${rect.width / input.offsetWidth}, ${rect.height / input.offsetHeight})`,
    transformOrigin: "top left",
    overflow: "hidden",
    opacity: "0",
    zIndex: "2147483647",
    whiteSpace:
      input instanceof HTMLTextAreaElement && input.wrap !== "off"
        ? "pre-wrap"
        : "pre",
  });
  content.textContent = input.value;
  content.style.transform = `translate(${-input.scrollLeft}px, ${-input.scrollTop}px)`;
  mirror.append(content);
  document.body.append(mirror);
  try {
    const hit = textAtPoint(point.clientX, point.clientY);
    return hit && mirror.contains(hit.container)
      ? textLinkAtOffset(input.value, hit.offset)
      : null;
  } finally {
    mirror.remove();
  }
}

export function textLinkAtPoint(point: Point): string | null {
  if (!(point.target instanceof Element)) return null;
  const target = point.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement
  )
    return formTextLink(target, point);
  const marked = target.closest("[data-text-link-href]");
  if (marked)
    return safeTextLink(marked.getAttribute("data-text-link-href") ?? "");
  const anchor = target.closest("a[href]");
  if (anchor) {
    try {
      return safeTextLink(
        new URL(anchor.getAttribute("href") ?? "", document.baseURI).href,
      );
    } catch {
      return null;
    }
  }
  if (target.closest("button,select,iframe")) return null;
  const svgText = target.closest("text");
  if (svgText instanceof SVGTextContentElement) {
    const matrix = svgText.getScreenCTM();
    if (!matrix) return null;
    const local = new DOMPoint(point.clientX, point.clientY).matrixTransform(
      matrix.inverse(),
    );
    const offset = svgText.getCharNumAtPosition(local);
    return offset < 0
      ? null
      : textLinkAtOffset(svgText.textContent ?? "", offset);
  }
  const hit = textAtPoint(point.clientX, point.clientY);
  if (
    !hit ||
    (!target.contains(hit.container) && !hit.container.contains(target))
  )
    return null;
  return textLinkAtOffset(hit.container.textContent ?? "", hit.offset);
}
