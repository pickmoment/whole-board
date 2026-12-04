export type DrawingStyle = {
  color: string;
  opacity: number;
  strokeWidth: number;
};
export type DrawingPreset = DrawingStyle & { id: string; name: string };
export const DRAWING_PRESETS: DrawingPreset[] = [
  {
    id: "fine",
    name: "가는 펜",
    color: "#45654b",
    opacity: 1,
    strokeWidth: 1.5,
  },
  {
    id: "regular",
    name: "기본 펜",
    color: "#45654b",
    opacity: 1,
    strokeWidth: 3,
  },
  { id: "bold", name: "굵은 펜", color: "#243e35", opacity: 1, strokeWidth: 6 },
  {
    id: "marker",
    name: "마커",
    color: "#e9ba36",
    opacity: 0.3,
    strokeWidth: 16,
  },
];
export const DRAWING_KEY = "whole-board-drawing-presets";
export function validDrawingStyle(value: unknown): value is DrawingStyle {
  if (!value || typeof value !== "object") return false;
  const s = value as DrawingStyle;
  return (
    /^#[0-9a-f]{6}$/i.test(s.color) &&
    Number.isFinite(s.opacity) &&
    s.opacity >= 0 &&
    s.opacity <= 1 &&
    Number.isFinite(s.strokeWidth) &&
    s.strokeWidth >= 0.5 &&
    s.strokeWidth <= 64
  );
}
export function drawingStyleOnly(s: DrawingStyle): DrawingStyle {
  return { color: s.color, opacity: s.opacity, strokeWidth: s.strokeWidth };
}
export function readDrawingSettings(): {
  style: DrawingStyle;
  custom: DrawingPreset[];
} {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAWING_KEY) || "null");
    if (saved && validDrawingStyle(saved.style) && Array.isArray(saved.custom))
      return {
        style: drawingStyleOnly(saved.style),
        custom: saved.custom
          .filter(
            (p: DrawingPreset) =>
              validDrawingStyle(p) &&
              typeof p.id === "string" &&
              typeof p.name === "string",
          )
          .slice(0, 16),
      };
  } catch {}
  return { style: drawingStyleOnly(DRAWING_PRESETS[1]), custom: [] };
}
