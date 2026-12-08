import { koreanHolidayNames } from "./korean-holidays";
import { readTodo, todoTaskOrder } from "./todo";
import {
  calendarStickerLabel,
  calendarStickerVector,
} from "./calendar-sticker";
import {
  calendarMonthDays,
  calendarMonthlyNotes,
  readCalendar,
  validCalendarDate,
} from "./calendar";
import {
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "./board-defaults";
import {
  isBasicShape,
  roundedShapePath,
  shapeCornerRadius,
  shapePoints,
  shapeTextBox,
} from "./basic-shapes";
import { arrowMarkerSvg, shaftMaskSvg } from "./arrowheads";
import { backgroundSvg } from "./board-background";
import {
  createBoardIndex,
  edgeZIndex,
  isItemVisible,
  itemZIndex,
  layerOpacity,
  orderedLayerItems,
} from "./board-layers";
import { edgeGeometry } from "./board-rendering";
import type { Doc } from "./board-types";
import { paintColor, textBackgroundColor, textBackgroundInk } from "./colors";
import { edgeDash } from "./edge-style";
import { embedUrl } from "./embed-url";
import { readFlashcardDeck } from "./flashcard";
import { fontFamily } from "./fonts";
import { richHtmlForSvg } from "./rich-text";
import { itemRotation, selectionBounds } from "./selection-geometry";
import { itemLineHeight } from "./typography";
import { pathData } from "./vector-path";
import { vectorById } from "./vector-assets";

/** Serialize the document, using rendered DOM for rich content and diagrams. */
export function createBoardSvg(doc: Doc): string | null {
  const docIndex = createBoardIndex(doc);
  const nodes = orderedLayerItems(doc, docIndex).filter((node) =>
    isItemVisible(doc, node),
  );
  if (!nodes.length) return null;
  const bounds = selectionBounds(nodes)!;
  const minX = bounds.x - 40,
    minY = bounds.y - 40,
    maxX = bounds.x + bounds.w + 40,
    maxY = bounds.y + bounds.h + 40;
  const esc = (v: string) =>
    v.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[c]!,
    );
  const nodeBodies = nodes
    .map((n) => {
      const scale = n.scale ?? 1,
        w = n.w / scale,
        h = n.h / scale;
      const transform = `translate(${n.x},${n.y}) rotate(${itemRotation(n)},${n.w / 2},${n.h / 2}) scale(${scale})`;
      if (n.type === "path") {
        const fill =
          n.fillColor && n.fillColor !== "none"
            ? paintColor(n.fillColor, n.opacity)
            : "none";
        return `<g transform="${transform}"><path d="${esc(pathData(n.path || [], n.closed))}" fill="${esc(fill)}" stroke="${esc(paintColor(n.color, n.opacity))}" stroke-width="${n.strokeWidth ?? 2.5}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      }
      if (n.type === "text" && n.variant === "tree") {
        const original = document
          .getElementById("node-" + n.id)
          ?.querySelector<HTMLElement>(".tree-memo-content");
        if (original) {
          const clone = original.cloneNode(true) as HTMLElement;
          clone
            .querySelectorAll(
              "button,.tree-memo-toggle-spacer,.tree-memo-count",
            )
            .forEach((el) => el.remove());
          clone
            .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
              "input,textarea",
            )
            .forEach((el) => el.replaceWith(document.createTextNode(el.value)));
          Object.assign(clone.style, {
            fontFamily: fontFamily(n.font || doc.font),
            fontSize: `${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px`,
            lineHeight: String(itemLineHeight(n, doc)),
            color: getComputedStyle(original).color,
            padding: "8px",
          });
          return `<g transform="${transform}"><rect width="${w}" height="${h}" fill="${esc(textBackgroundColor(n))}"/><foreignObject width="${w}" height="${h}">${new XMLSerializer().serializeToString(clone)}</foreignObject></g>`;
        }
      }
      if (n.type === "image")
        return `<g transform="${transform}"><image width="${w}" height="${h}" href="${esc(n.imageSrc || "")}" opacity="${n.opacity ?? 1}" preserveAspectRatio="xMidYMid meet"/></g>`;
      if (n.type === "math") {
        const original = document
          .getElementById("node-" + n.id)
          ?.querySelector<HTMLElement>(".math-item-viewport");
        if (
          original?.querySelector(
            ".math-worksheet-card, .math-calculation-card, math",
          )
        ) {
          const clone = original.cloneNode(true) as HTMLElement;
          const sources = [
            original,
            ...original.querySelectorAll<HTMLElement>("*"),
          ];
          const targets = [clone, ...clone.querySelectorAll<HTMLElement>("*")];
          const properties = [
            "display",
            "position",
            "top",
            "left",
            "width",
            "height",
            "box-sizing",
            "transform",
            "transform-origin",
            "font-family",
            "font-size",
            "font-weight",
            "font-style",
            "line-height",
            "color",
            "background-color",
            "padding",
            "margin",
            "border",
            "border-left",
            "border-bottom",
            "border-radius",
            "white-space",
            "overflow",
            "overflow-wrap",
            "word-break",
            "list-style",
            "gap",
            "align-items",
            "align-self",
            "justify-content",
            "flex-shrink",
            "grid-template-columns",
          ];
          sources.forEach((source, index) => {
            const style = getComputedStyle(source);
            for (const property of properties)
              targets[index].style.setProperty(
                property,
                style.getPropertyValue(property),
              );
          });
          clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
          const nodeStyle = getComputedStyle(original.parentElement!);
          const x =
            parseFloat(nodeStyle.paddingLeft) +
            parseFloat(nodeStyle.borderLeftWidth);
          const y =
            parseFloat(nodeStyle.paddingTop) +
            parseFloat(nodeStyle.borderTopWidth);
          const style = getComputedStyle(original);
          return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="9" fill="${esc(paintColor(n.color, n.opacity))}"/><foreignObject x="${x}" y="${y}" width="${parseFloat(style.width)}" height="${parseFloat(style.height)}">${new XMLSerializer().serializeToString(clone)}</foreignObject></g>`;
        }
      }
      if (n.type === "chart") {
        const sheet = document
          .getElementById("node-" + n.id)
          ?.querySelector<HTMLElement>(".data-sheet-view");
        if (sheet) {
          const clone = sheet.cloneNode(true) as HTMLElement;
          const typography = getComputedStyle(sheet);
          clone.style.fontFamily = typography.fontFamily;
          clone.style.lineHeight = typography.lineHeight;
          clone
            .querySelectorAll<HTMLTextAreaElement>("textarea")
            .forEach((input) => {
              const value = document.createElement("div");
              value.style.cssText = input.style.cssText;
              value.textContent = input.value;
              input.replaceWith(value);
            });
          clone
            .querySelectorAll<HTMLElement>(".data-sheet-scroll")
            .forEach((el) => {
              el.style.overflow = "hidden";
            });
          clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
          clone.style.background = paintColor(n.color, n.opacity);
          clone.style.width = `${w}px`;
          clone.style.height = `${h}px`;
          return `<g transform="${transform}"><foreignObject width="${w}" height="${h}">${new XMLSerializer().serializeToString(clone)}</foreignObject></g>`;
        }
        const svg = document
          .getElementById("node-" + n.id)
          ?.querySelector("svg.data-chart");
        return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="12" fill="${esc(paintColor(n.color, n.opacity))}"/>${svg ? `<svg width="${w}" height="${h}" viewBox="${esc(svg.getAttribute("viewBox") || "0 0 720 430")}" font-family="${esc(fontFamily(n.font || doc.font))}">${svg.innerHTML}</svg>` : ""}</g>`;
      }
      if (n.type === "mindmap") {
        const svg = document
          .getElementById("node-" + n.id)
          ?.querySelector("svg.mindmap-content");
        return `<g transform="${transform}">${svg ? `<svg width="${w}" height="${h}" viewBox="${esc(svg.getAttribute("viewBox") || "0 0 900 500")}" opacity="${n.opacity ?? 1}" color="${esc(getComputedStyle(svg).color)}">${svg.innerHTML}</svg>` : `<text x="16" y="32">${esc(n.text)}</text>`}</g>`;
      }
      if (n.type === "calendar") {
        const calendar = readCalendar(n.text);
        const stickerElements = [
          ...(document
            .getElementById("node-" + n.id)
            ?.querySelectorAll<HTMLElement>("[data-calendar-sticker]") ?? []),
        ];
        const stickerHtml = (sticker: string) => {
          const vector = calendarStickerVector(sticker);
          if (!vector) return esc(sticker);
          const svg = stickerElements
            .find((element) => element.dataset.calendarSticker === sticker)
            ?.querySelector("svg");
          return `<span style="display:inline-flex;vertical-align:middle;border-radius:3px;color:${vector.technical ? vector.color : "#355344"};${vector.technical ? "" : `background:${vector.color}`}" title="${esc(vector.label)}">${svg?.outerHTML ?? esc(calendarStickerLabel(sticker))}</span>`;
        };
        const selected = document
          .getElementById("node-" + n.id)
          ?.querySelector<HTMLElement>(".calendar-item")?.dataset.date;
        const date =
          selected && validCalendarDate(selected)
            ? selected
            : `${calendar.month}-01`;
        const entry = calendar.entries[date];
        const weekdays = ["일", "월", "화", "수", "목", "금", "토"]
          .map(
            (day) =>
              `<div style="text-align:center;font-size:.8333333333em;padding:6px">${day}</div>`,
          )
          .join("");
        const monthDays = calendarMonthDays(calendar.month);
        const weeks = monthDays.length / 7;
        const days = monthDays
          .map((day) => {
            if (!day) return "<div></div>";
            const record = calendar.entries[day];
            return `<div style="box-sizing:border-box;min-height:3.8333333333em;padding:4px;border:1px solid #88998033;border-radius:6px;overflow:hidden;${day === date ? "background:#8ba77a18;border-color:#79976b" : ""}"><div style="display:flex;align-items:center;gap:3px"><span style="font-size:.8333333333em;${koreanHolidayNames(day).length ? "color:#b26962" : ""}">${Number(day.slice(-2))}</span><span style="margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.75em">${esc(record?.keyword || "")}</span></div>${koreanHolidayNames(day).length ? `<div style="font-size:.6666666667em;line-height:1.25;color:#b26962;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(koreanHolidayNames(day).join(" · "))}</div>` : ""}<div style="font-size:${(record?.stickers.length ?? 0) >= 4 ? 10 : 12}px;white-space:nowrap">${record?.stickers.map(stickerHtml).join("") || ""}</div><div style="text-align:right;font-size:10px">${record?.diary.trim() ? "✎" : ""}</div></div>`;
          })
          .join("");
        const notes = calendarMonthlyNotes(calendar, calendar.month);
        const noteHtml = notes.length
          ? `<div style="flex:1;min-width:0;display:flex;flex-wrap:nowrap;gap:5px;overflow:hidden">${notes.map((note) => `<div style="flex:0 0 auto;padding:4px 7px;font-size:.9166666667em;border:1px solid #88998033;border-radius:7px;background:#8ba77a18;white-space:nowrap">${esc(note)}</div>`).join("")}</div>`
          : "";
        return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="14" fill="${esc(paintColor(n.color, n.opacity))}" stroke="#dce5d5"/><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;flex-direction:column;box-sizing:border-box;height:100%;overflow:hidden;padding:18px;color:${textBackgroundInk({ ...n, textBackground: true }, doc.background?.color)};font-family:${esc(fontFamily(n.font || doc.font))};font-size:${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px;line-height:${itemLineHeight(n, doc)}"><strong>${esc(calendar.title)}</strong><div style="display:flex;align-items:center;gap:8px;padding:8px 0;flex-shrink:0"><strong style="flex-shrink:0;font-size:.9166666667em">${esc(calendar.month)}</strong>${noteHtml}</div><div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:2em repeat(${weeks},minmax(3.8333333333em,1fr));flex:1 0 calc(${weeks * (46 / 12) + 2}em + ${weeks * 3}px);gap:3px">${weekdays}${days}</div></div></foreignObject></g>`;
      }
      if (n.type === "todo") {
        const { title, tasks } = readTodo(n.text);
        const completed = tasks.filter((task) => task.done).length;
        const rows = todoTaskOrder(tasks)
          .map(
            ({ task }) =>
              `<div style="padding:7px 0;overflow-wrap:anywhere;${task.done ? "text-decoration:line-through;opacity:.55" : ""}">${task.done ? "☑" : "☐"} ${esc(task.text)}</div>`,
          )
          .join("");
        return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="12" fill="${esc(paintColor(n.color, n.opacity))}" stroke="#dce5d5"/><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="box-sizing:border-box;height:100%;overflow:hidden;padding:16px;color:${textBackgroundInk({ ...n, textBackground: true }, doc.background?.color)};font-family:${esc(fontFamily(n.font || doc.font))};font-size:${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px;line-height:${itemLineHeight(n, doc)}"><strong>${esc(title)} · ${completed}/${tasks.length} 완료</strong>${rows}</div></foreignObject></g>`;
      }
      if (n.type === "flashcard") {
        const { title, cards } = readFlashcardDeck(n.text);
        const visible = document
          .getElementById("node-" + n.id)
          ?.querySelector<HTMLElement>(".flashcard");
        const index = Math.max(
          0,
          Math.min(cards.length - 1, Number(visible?.dataset.index) || 0),
        );
        const answer = visible?.dataset.side === "answer";
        const content =
          document
            .getElementById("node-" + n.id)
            ?.querySelector<HTMLElement>(".flashcard-body")?.innerText ??
          cards[index][answer ? "answer" : "question"];
        return `<g transform="${transform}"><rect width="${w}" height="${h}" rx="10" fill="${esc(paintColor(n.color, n.opacity))}" stroke="#d6ddd4"/><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="box-sizing:border-box;height:100%;overflow:hidden;padding:16px;overflow-wrap:anywhere;white-space:pre-wrap;color:${textBackgroundInk({ ...n, textBackground: true }, doc.background?.color)};font-family:${esc(fontFamily(n.font || doc.font))};font-size:${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px;line-height:${itemLineHeight(n, doc)}"><strong>${title ? esc(title) + " · " : ""}${index + 1} / ${cards.length} · ${answer ? "답" : "질문"}</strong><div>${esc(content)}</div></div></foreignObject></g>`;
      }
      if (n.type === "embed")
        return `<g transform="${transform}"><rect width="${w}" height="${h}" fill="#f6f8f3" stroke="#dce5d5"/><a href="${esc(embedUrl(n.text) || "")}" target="_blank"><text x="16" y="32" font-family="sans-serif" font-size="14" fill="#344b3c">${esc(n.text || "외부 콘텐츠")}</text></a></g>`;
      if (n.type === "icon" && n.emoji)
        return `<g transform="${transform}"><text x="${w / 2}" y="${h / 2}" text-anchor="middle" dominant-baseline="central" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif" font-size="${Math.min(w, h) * 0.82}" opacity="${n.opacity ?? 1}">${esc(n.emoji)}</text>${n.text.trim() ? `<text x="${w / 2}" y="${h + 22}" text-anchor="middle" font-family="sans-serif" font-size="${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}" fill="#344b3c">${esc(n.text)}</text>` : ""}</g>`;
      if (n.type === "icon" && vectorById.get(n.icon || "")?.technical) {
        const icon = document
          .getElementById("node-" + n.id)
          ?.querySelector(".technical-icon svg");
        const size = Math.min(w, h) * 0.84;
        return `<g transform="${transform}" color="${esc(paintColor(n.color, n.opacity))}">${icon ? `<svg x="${(w - size) / 2}" y="${(h - size) / 2}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n.strokeWidth ?? 1.5}" stroke-linecap="round" stroke-linejoin="round">${icon.innerHTML}</svg>` : ""}${n.text.trim() ? `<text x="${w / 2}" y="${h + 22}" text-anchor="middle" font-family="sans-serif" font-size="${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}" fill="#344b3c">${esc(n.text)}</text>` : ""}</g>`;
      }
      if (isBasicShape(n.type)) {
        const polygon = shapePoints(n.type, w, h, n);
        const rounded = roundedShapePath(n, w, h);
        const fill = esc(paintColor(n.color, n.opacity));
        const radius = Math.min(shapeCornerRadius(n), w / 2, h / 2);
        const shape =
          n.type === "rect"
            ? `<rect width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="#d8ded2"/>`
            : n.type === "ellipse"
              ? `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="#c7d3c1"/>`
              : rounded
                ? `<path d="${rounded}" fill="${fill}"/>`
                : `<polygon points="${polygon}" fill="${fill}"/>`;
        const box = shapeTextBox(n, w, h);
        const cx = box.x + box.w / 2,
          cy = box.y + box.h / 2;
        const rotation = n.rotateText === false ? -itemRotation(n) : 0;
        const ink =
          n.color === "#243e35" && (n.opacity ?? 1) > 0.6
            ? "#ffffff"
            : "#344b3c";
        const fontSize = n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE;
        const font = esc(fontFamily(n.font || doc.font));
        const align = n.textAlign ?? "center";
        const vertical = n.verticalAlign ?? "middle";
        let content: string;
        if (n.richText !== undefined) {
          const position =
            vertical === "top"
              ? "flex-start"
              : vertical === "bottom"
                ? "flex-end"
                : "center";
          content = `<foreignObject x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;align-items:${position};font-family:${font};font-size:${fontSize}px;line-height:${itemLineHeight(n, doc)};text-align:${align};color:${ink};overflow-wrap:anywhere"><div style="width:100%">${richHtmlForSvg(n.richText)}</div></div></foreignObject>`;
        } else {
          const text =
            document
              .getElementById("node-" + n.id)
              ?.querySelector<HTMLElement>(".node-text")?.innerText ?? n.text;
          const lines = text.split("\n");
          const lineHeight = fontSize * itemLineHeight(n, doc);
          const startY =
            vertical === "top"
              ? box.y + lineHeight / 2
              : vertical === "bottom"
                ? box.y + box.h - (lines.length - 0.5) * lineHeight
                : cy - ((lines.length - 1) * lineHeight) / 2;
          const x =
            align === "left" ? box.x : align === "right" ? box.x + box.w : cx;
          const anchor =
            align === "left" ? "start" : align === "right" ? "end" : "middle";
          content = lines
            .map(
              (line, index) =>
                `<text x="${x}" y="${startY + index * lineHeight}" text-anchor="${anchor}" dominant-baseline="central" font-family="${font}" font-size="${fontSize}" fill="${ink}">${esc(line)}</text>`,
            )
            .join("");
        }
        return `<g data-shape-id="${esc(n.id)}" transform="${transform}">${shape}<g class="shape-text" transform="rotate(${rotation} ${cx} ${cy})">${content}</g></g>`;
      }
      if (n.richText !== undefined)
        return `<g transform="${transform}">${n.type === "text" ? `<rect width="${w}" height="${h}" fill="${esc(textBackgroundColor(n))}"/>` : ""}<foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="color:${n.type === "text" ? textBackgroundInk(n, doc.background?.color) : "#344b3c"};font-family:sans-serif;font-size:${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}px;line-height:${n.lineHeight ?? doc.lineHeight ?? DEFAULT_BOARD_LINE_HEIGHT};overflow-wrap:anywhere">${richHtmlForSvg(n.richText)}</div></foreignObject></g>`;
      const el = document.getElementById("node-" + n.id);
      const text = el?.innerText || n.text;
      const graph = el?.querySelector("svg.graph-svg");
      const mermaid =
        n.type === "mermaid" ? el?.querySelector(".mermaid-content svg") : null;
      const icon =
        n.type === "icon" ? el?.querySelector(".visual-icon svg") : null;
      const drawing = ["pen", "path"].includes(n.type)
        ? el?.querySelector("svg")
        : null;
      const embedded = mermaid || graph || icon || drawing;
      return `<g transform="translate(${n.x},${n.y}) rotate(${itemRotation(n)},${n.w / 2},${n.h / 2}) scale(${scale})"><rect width="${w}" height="${h}" rx="${n.type === "ellipse" ? n.w / 2 : 10}" fill="${esc(n.type === "text" ? textBackgroundColor(n) : paintColor(n.color, n.opacity))}" stroke="${n.type === "text" ? "none" : "#d6ddd4"}"/>${embedded ? `<svg x="15" y="${n.type === "graph" ? 70 : 15}" width="${w - 30}" height="${h - 50}" viewBox="${embedded.getAttribute("viewBox") || `0 0 ${w} ${h}`}">${embedded.innerHTML}</svg>` : ""}${text
        .split("\n")
        .slice(0, embedded ? 2 : 12)
        .map(
          (line, i) =>
            `<text x="${n.textAlign === "right" ? w - 20 : n.textAlign === "center" ? w / 2 : 20}" text-anchor="${n.textAlign === "right" ? "end" : n.textAlign === "center" ? "middle" : "start"}" y="${32 + i * 25}" font-family="sans-serif" font-size="${n.fontSize ?? doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}" fill="${n.type === "text" ? textBackgroundInk(n, doc.background?.color) : "#344b3c"}">${esc(line)}</text>`,
        )
        .join("")}</g>`;
    })
    .map((body, index) => ({
      z: itemZIndex(doc, nodes[index]),
      body: `<g opacity="${layerOpacity(doc, nodes[index])}">${body}</g>`,
    }));
  const visibleNodes = new Map(nodes.map((node) => [node.id, node]));
  const edgeBodies = doc.edges.map((e) => {
    const a = visibleNodes.get(e.from),
      b = visibleNodes.get(e.to);
    if (!a || !b) return null;
    const { path, label } = edgeGeometry(e, a, b);
    const labelSvg = e.text
      ? `<text x="${label.x}" y="${label.y}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="14" fill="${esc(e.color)}" stroke="${esc(doc.background?.color || "#ffffff")}" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${esc(e.text)}</text>`
      : "";
    return {
      z: edgeZIndex(doc, a, b, docIndex),
      body: `<g opacity="${Math.min(layerOpacity(doc, a, docIndex), layerOpacity(doc, b, docIndex))}"><defs>${arrowMarkerSvg("export-start-" + e.id, e.startArrow ?? "none", e.color, e.strokeWidth ?? 1.5)}${arrowMarkerSvg("export-end-" + e.id, e.endArrow ?? "open", e.color, e.strokeWidth ?? 1.5)}${shaftMaskSvg("export-mask-" + e.id, path, e.startArrow ?? "none", e.endArrow ?? "open", e.strokeWidth ?? 1.5)}</defs><path d="${path}" fill="none" stroke="${esc(e.color)}" stroke-width="${e.strokeWidth ?? 1.5}" stroke-dasharray="${edgeDash(e) ?? "none"}" stroke-linecap="round" mask="${shaftMaskSvg("export-mask-" + e.id, path, e.startArrow ?? "none", e.endArrow ?? "open", e.strokeWidth ?? 1.5) ? `url(#export-mask-${esc(e.id)})` : "none"}"/><path d="${path}" fill="none" stroke="none" marker-start="${(e.startArrow ?? "none") === "none" ? "none" : `url(#export-start-${esc(e.id)})`}" marker-end="${(e.endArrow ?? "open") === "none" ? "none" : `url(#export-end-${esc(e.id)})`}"/>${labelSvg}</g>`,
    };
  });
  const body = [...nodeBodies, ...edgeBodies.filter((entry) => entry !== null)]
    .sort((a, b) => a.z - b.z)
    .map((entry) => entry.body)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10" fill="none" stroke="#82907f"/></marker></defs>${backgroundSvg(doc.background, { x: minX, y: minY, w: maxX - minX, h: maxY - minY })}${body}</svg>`;
}
