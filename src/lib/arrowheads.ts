export type ArrowHead = "none" | "open" | "triangle" | "circle" | "diamond";
export const arrowHeads = [
  ["none", "없음"],
  ["open", "열린 화살표"],
  ["triangle", "채운 삼각형"],
  ["circle", "원"],
  ["diamond", "마름모"],
] as const;
export const arrowGeometry = {
  open: { d: "M2 2L8 5L2 8", refX: 8, filled: false },
  triangle: { d: "M1 1L9 5L1 9Z", refX: 9, filled: true },
  circle: { d: "M8 5a3 3 0 1 0-6 0a3 3 0 1 0 6 0", refX: 8, filled: true },
  diamond: { d: "M1 5L5 1L9 5L5 9Z", refX: 9, filled: true },
} as const;
const esc = (value: string) =>
  value.replace(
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
export function arrowMetrics(width: number) {
  const size = Math.max(10, width * 4);
  return { size, stroke: (width * 10) / size };
}
export function shaftMask(
  d: string,
  start: ArrowHead,
  end: ArrowHead,
  width: number,
) {
  const values = d.match(/-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)?.map(Number) || [];
  const points: { x: number; y: number }[] = [];
  if (values.length < 4) return null;
  if (start !== "none" && start !== "open")
    points.push({ x: values[0], y: values[1] });
  if (end !== "none" && end !== "open")
    points.push({ x: values.at(-2)!, y: values.at(-1)! });
  if (!points.length) return null;
  const radius = width * 1.25;
  const xs = values.filter((_, i) => i % 2 === 0),
    ys = values.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs) - radius - 2,
    y = Math.min(...ys) - radius - 2;
  return {
    points,
    radius,
    x,
    y,
    w: Math.max(...xs) + radius + 2 - x,
    h: Math.max(...ys) + radius + 2 - y,
  };
}
export function shaftMaskSvg(
  id: string,
  d: string,
  start: ArrowHead,
  end: ArrowHead,
  width: number,
) {
  const mask = shaftMask(d, start, end, width);
  return mask
    ? `<mask id="${esc(id)}" maskUnits="userSpaceOnUse" x="${mask.x}" y="${mask.y}" width="${mask.w}" height="${mask.h}"><rect x="${mask.x}" y="${mask.y}" width="${mask.w}" height="${mask.h}" fill="white"/>${mask.points.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${mask.radius}" fill="black"/>`).join("")}</mask>`
    : "";
}
export function arrowMarkerSvg(
  id: string,
  type: ArrowHead,
  color: string,
  width: number,
) {
  if (type === "none") return "";
  const shape = arrowGeometry[type];
  const metrics = arrowMetrics(width);
  return `<marker id="${esc(id)}" viewBox="0 0 10 10" refX="${shape.refX}" refY="5" markerWidth="${metrics.size}" markerHeight="${metrics.size}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="${shape.d}" fill="${shape.filled ? esc(color) : "none"}" stroke="${shape.filled ? "none" : esc(color)}" stroke-width="${metrics.stroke}" stroke-linecap="round" stroke-linejoin="round"/></marker>`;
}
