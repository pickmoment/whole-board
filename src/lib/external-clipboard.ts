import {
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "./board-defaults";
import type { Item } from "./board-types";
import { richHtmlToMarkdown, sanitizeRichHtml } from "./rich-text";

/** Excel's text/plain fallback uses quoted TSV, including embedded newlines. */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [],
    row: string[] = [];
  let cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && (quoted || !cell)) {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "\t" || c === "\n" || c === "\r")) {
      row.push(cell);
      cell = "";
      if (c !== "\t") {
        rows.push([...row]);
        row.length = 0;
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else cell += c;
    if (rows.length > 2000 || row.length > 200)
      throw Error("표가 너무 큽니다. 셀 범위를 나누어 붙여넣어 주세요.");
  }
  if (cell || row.length || !rows.length) {
    row.push(cell);
    rows.push([...row]);
  }
  if (rows.reduce((sum, r) => sum + r.length, 0) > 20_000)
    throw Error("표는 한 번에 20,000셀까지 붙여넣을 수 있습니다.");
  return rows;
}
function tsvHtml(rows: string[][]) {
  const table = document.createElement("table"),
    tbody = table.createTBody();
  rows.forEach((row) => {
    const tr = tbody.insertRow();
    row.forEach((value) => {
      const td = tr.insertCell();
      td.textContent = value;
    });
  });
  return table.outerHTML;
}
export function pastedTextItem(
  text: string,
  html: string,
  point: { x: number; y: number },
  fontSize = DEFAULT_BOARD_FONT_SIZE,
  lineHeight = DEFAULT_BOARD_LINE_HEIGHT,
): Item | null {
  if (text.length > 2_000_000 || html.length > 2_000_000)
    throw Error("클립보드 내용이 너무 큽니다. 나누어 붙여넣어 주세요.");
  let richText = html ? sanitizeRichHtml(html) : undefined;
  if (
    richText &&
    !new DOMParser()
      .parseFromString(richText, "text/html")
      .body.textContent?.trim() &&
    !richText.includes("<img")
  )
    richText = undefined;
  if (!richText && text.includes("\t")) richText = tsvHtml(parseTsv(text));
  const source = richText
    ? richHtmlToMarkdown(richText)
    : text.replace(/\r\n?/g, "\n");
  if (!source.trim() && !richText) return null;
  const n: Item = {
    id: crypto.randomUUID(),
    type: "text",
    x: point.x,
    y: point.y,
    w: 360,
    h: 100,
    text: source,
    color: "#ffffff",
    ...(richText ? { richText } : {}),
  };
  // Measure off-screen so formatting, tables and line breaks receive enough room.
  const probe = document.createElement("div");
  probe.className = richText ? "rich-text-content" : "markdown-body";
  Object.assign(probe.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: "max-content",
    maxWidth: richText?.includes("<table") ? "1600px" : "720px",
    fontSize: `${fontSize}px`,
    lineHeight: String(lineHeight),
    whiteSpace: richText ? "normal" : "pre-wrap",
    visibility: "hidden",
    fontFamily: "sans-serif",
  });
  if (richText) probe.innerHTML = richText;
  else probe.textContent = source;
  document.body.append(probe);
  try {
    n.w = Math.ceil(
      Math.max(120, Math.min(1600, probe.getBoundingClientRect().width + 12)),
    );
    probe.style.width = `${n.w}px`;
    n.h = Math.ceil(Math.max(40, probe.scrollHeight + 12));
  } finally {
    probe.remove();
  }
  return n;
}
export async function pastedImageItem(
  file: File,
  point: { x: number; y: number },
): Promise<Item> {
  if (
    !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)
  )
    throw Error("PNG, JPEG, WebP, GIF 이미지를 붙여넣을 수 있습니다.");
  if (file.size > 10_000_000)
    throw Error("이미지는 한 장에 10MB 이하로 붙여넣어 주세요.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("이미지를 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error("이미지를 읽지 못했습니다."));
    img.src = dataUrl;
  });
  if (
    !image.naturalWidth ||
    image.naturalWidth * image.naturalHeight > 100_000_000
  )
    throw Error("이미지 해상도가 너무 큽니다. 크기를 줄여 붙여넣어 주세요.");
  let src = dataUrl;
  if (
    file.type !== "image/gif" &&
    (file.size > 2_000_000 ||
      Math.max(image.naturalWidth, image.naturalHeight) > 4096)
  ) {
    const ratio = Math.min(
        1,
        4096 / Math.max(image.naturalWidth, image.naturalHeight),
      ),
      canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL("image/webp", 0.9);
    if (compressed.length < src.length) src = compressed;
  }
  const scale = Math.min(
    1,
    720 / image.naturalWidth,
    520 / image.naturalHeight,
  );
  return {
    id: crypto.randomUUID(),
    type: "image",
    x: point.x,
    y: point.y,
    w: image.naturalWidth * scale,
    h: image.naturalHeight * scale,
    text: file.name || "붙여넣은 이미지",
    color: "#ffffff",
    imageSrc: src,
  };
}
