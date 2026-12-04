const TAGS = new Set(
  "p div span font br strong b em i u s strike del sub sup h1 h2 h3 h4 h5 h6 ul ol li blockquote pre code a table thead tbody tfoot tr th td colgroup col hr img".split(
    " ",
  ),
);
const DROP = new Set(
  "script style link meta iframe object embed svg math form input button textarea select template noscript".split(
    " ",
  ),
);
const STYLES = new Set(
  "color background-color font-family font-size font-weight font-style text-decoration text-decoration-line text-align vertical-align line-height white-space border border-top border-right border-bottom border-left border-color border-width border-style border-collapse padding padding-top padding-right padding-bottom padding-left".split(
    " ",
  ),
);
export function isEmbeddedImage(src: unknown): src is string {
  return (
    typeof src === "string" &&
    src.length <= 14_000_000 &&
    /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(src)
  );
}
function applyStyle(target: HTMLElement, style: CSSStyleDeclaration) {
  for (const key of STYLES) {
    const value = style.getPropertyValue(key);
    if (
      !value ||
      value.length > 200 ||
      /url\s*\(|var\s*\(|expression|javascript|@/i.test(value)
    )
      continue;
    if (
      ["font-size", "line-height", "padding", "border-width"].includes(key) &&
      /-\s*\d|[0-9]{4,}/.test(value)
    )
      continue;
    target.style.setProperty(key, value);
  }
}
/** Copy an inert document into a small HTML/style allowlist; never mount source HTML. */
export function sanitizeRichHtml(html: string): string {
  if (html.length > 2_000_000)
    throw Error("서식 있는 텍스트가 너무 큽니다. 나누어 붙여넣어 주세요.");
  const template = document.createElement("template");
  template.innerHTML = html;
  const source = template.content;
  const rules: { selector: string; style: CSSStyleDeclaration }[] = [];
  if (
    typeof CSSStyleSheet !== "undefined" &&
    "replaceSync" in CSSStyleSheet.prototype
  ) {
    for (const el of Array.from(source.querySelectorAll("style"))) {
      const css = el.textContent || "";
      if (css.length > 200_000) continue;
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        for (const rule of Array.from(sheet.cssRules)) {
          if (
            rule instanceof CSSStyleRule &&
            rule.selectorText.length < 200 &&
            rules.length < 1000
          )
            rules.push({ selector: rule.selectorText, style: rule.style });
        }
      } catch {
        /* Inline formatting still survives unsupported stylesheet rules. */
      }
    }
  }
  const output = document.createElement("div");
  let count = 0;
  const visit = (node: Node, parent: HTMLElement) => {
    if (++count > 40_000)
      throw Error("붙여넣을 항목이 너무 많습니다. 범위를 나누어 주세요.");
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.textContent || ""));
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();
    if (DROP.has(tag)) return;
    if (!TAGS.has(tag)) {
      node.childNodes.forEach((n) => visit(n, parent));
      return;
    }
    if (tag === "img" && !isEmbeddedImage(node.getAttribute("src"))) {
      if (node.getAttribute("alt"))
        parent.append(document.createTextNode(node.getAttribute("alt")!));
      return;
    }
    const el = document.createElement(tag);
    for (const rule of rules) {
      try {
        if (node.matches(rule.selector)) applyStyle(el, rule.style);
      } catch {}
    }
    if (node instanceof HTMLElement) applyStyle(el, node.style);
    if (tag === "font") {
      const face = node.getAttribute("face"),
        size = Number(node.getAttribute("size"));
      if (face) el.style.fontFamily = face;
      if (size >= 1 && size <= 7)
        el.style.fontSize = [10, 13, 16, 18, 24, 32, 48][size - 1] + "px";
    }
    const color = node.getAttribute("color"),
      bg = node.getAttribute("bgcolor"),
      align = node.getAttribute("align");
    if (color && !el.style.color) {
      const tmp = document.createElement("span");
      tmp.style.color = color;
      applyStyle(el, tmp.style);
    }
    if (bg && !el.style.backgroundColor) {
      const tmp = document.createElement("span");
      tmp.style.backgroundColor = bg;
      applyStyle(el, tmp.style);
    }
    if (
      align &&
      ["left", "center", "right", "justify"].includes(align) &&
      !el.style.textAlign
    )
      el.style.textAlign = align;
    for (const name of ["colspan", "rowspan"]) {
      if (["td", "th"].includes(tag)) {
        const n = Number(node.getAttribute(name));
        if (Number.isInteger(n) && n > 1 && n <= 200)
          el.setAttribute(name, String(n));
      }
    }
    if (tag === "a") {
      const href = node.getAttribute("href") || "";
      if (/^(https?:|mailto:|tel:)/i.test(href)) {
        el.setAttribute("href", href);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
    }
    if (tag === "img") {
      el.setAttribute("src", node.getAttribute("src")!);
      el.setAttribute("alt", node.getAttribute("alt") || "붙여넣은 이미지");
    }
    parent.append(el);
    node.childNodes.forEach((n) => visit(n, el));
  };
  source.childNodes.forEach((n) => visit(n, output));
  return output.innerHTML;
}
export function richHtmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(
    sanitizeRichHtml(html),
    "text/html",
  );
  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE)
      return (n.textContent || "").replace(/([\\`*_[\]<>])/g, "\\$1");
    if (!(n instanceof Element)) return "";
    const tag = n.tagName.toLowerCase(),
      children = () => Array.from(n.childNodes).map(inline).join("");
    if (tag === "br") return "\n";
    if (["b", "strong"].includes(tag)) return `**${children()}**`;
    if (["i", "em"].includes(tag)) return `*${children()}*`;
    if (["s", "strike", "del"].includes(tag)) return `~~${children()}~~`;
    if (tag === "code")
      return "`" + (n.textContent || "").replace(/`/g, "") + "`";
    if (tag === "pre") return "\n\n```\n" + (n.textContent || "") + "\n```\n\n";
    if (tag === "a" && n.getAttribute("href"))
      return `[${children()}](${n.getAttribute("href")!.replace(/\)/g, "%29")})`;
    if (/^h[1-6]$/.test(tag))
      return "\n\n" + "#".repeat(Number(tag[1])) + " " + children() + "\n\n";
    if (tag === "li")
      return (
        "\n" +
        (n.parentElement?.tagName === "OL"
          ? `${Array.from(n.parentElement.children).indexOf(n) + 1}. `
          : "- ") +
        children().trim()
      );
    if (tag === "ul" || tag === "ol") return "\n" + children() + "\n";
    if (tag === "blockquote")
      return (
        "\n\n" +
        children()
          .trim()
          .split("\n")
          .map((s) => "> " + s)
          .join("\n") +
        "\n\n"
      );
    if (tag === "table") {
      const rows = Array.from(n.querySelectorAll("tr")).map((tr) =>
        Array.from(tr.children)
          .filter((c) => ["TD", "TH"].includes(c.tagName))
          .flatMap((c) =>
            Array.from(
              { length: Math.min(200, Number(c.getAttribute("colspan")) || 1) },
              (_, i) =>
                i === 0
                  ? Array.from(c.childNodes)
                      .map(inline)
                      .join("")
                      .trim()
                      .replace(/\n/g, " ")
                      .replace(/\|/g, "\\|")
                  : "",
            ),
          ),
      );
      const width = Math.max(0, ...rows.map((r) => r.length));
      if (!width) return "";
      const line = (r: string[]) =>
        "| " +
        Array.from({ length: width }, (_, i) => r[i] || "").join(" | ") +
        " |";
      return (
        "\n\n" +
        line(rows[0]) +
        "\n" +
        line(Array(width).fill("---")) +
        "\n" +
        rows.slice(1).map(line).join("\n") +
        "\n\n"
      );
    }
    if (["p", "div"].includes(tag)) return "\n\n" + children() + "\n\n";
    if (tag === "hr") return "\n\n---\n\n";
    return children();
  };
  return Array.from(doc.body.childNodes)
    .map(inline)
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** XML-safe XHTML for SVG foreignObject exports (including br/img). */
export function richHtmlForSvg(html: string) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = sanitizeRichHtml(html);
  const serializer = new XMLSerializer();
  return Array.from(wrapper.childNodes)
    .map((node) => serializer.serializeToString(node))
    .join("");
}
