import type { CSSProperties } from "react";
export type BoardBackground = {
  color: string;
  pattern: "dots" | "grid" | "lines" | "none";
  patternColor: string;
  spacing: number;
};
export const DEFAULT_BACKGROUND: BoardBackground = {
  color: "#f8f9f5",
  pattern: "dots",
  patternColor: "#cfd5c5",
  spacing: 24,
};
export function validBackground(v: unknown): v is BoardBackground {
  if (!v || typeof v !== "object") return false;
  const b = v as BoardBackground;
  return (
    /^#[0-9a-f]{6}$/i.test(b.color) &&
    /^#[0-9a-f]{6}$/i.test(b.patternColor) &&
    ["dots", "grid", "lines", "none"].includes(b.pattern) &&
    Number.isFinite(b.spacing) &&
    b.spacing >= 12 &&
    b.spacing <= 96
  );
}
export function boardInk(color: string) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 < 0.3
    ? "#edf3e7"
    : "#263a2b";
}
export function backgroundStyle(
  value: BoardBackground | undefined,
  view: { x: number; y: number; zoom: number },
): CSSProperties {
  const b = value || DEFAULT_BACKGROUND,
    step =
      b.spacing * view.zoom * (view.zoom < 0.45 ? 4 : view.zoom < 0.75 ? 2 : 1);
  const image =
    b.pattern === "dots"
      ? `radial-gradient(circle, ${b.patternColor} 0.75px, transparent 0.85px)`
      : b.pattern === "grid"
        ? `linear-gradient(to right, ${b.patternColor} 1px, transparent 1px), linear-gradient(to bottom, ${b.patternColor} 1px, transparent 1px)`
        : b.pattern === "lines"
          ? `linear-gradient(to bottom, ${b.patternColor} 1px, transparent 1px)`
          : "none";
  return {
    backgroundColor: b.color,
    backgroundImage: image,
    backgroundSize: `${step}px ${step}px`,
    backgroundPosition: `${view.x}px ${view.y}px`,
    "--board-ink": boardInk(b.color),
  } as CSSProperties;
}
export function backgroundSvg(
  value: BoardBackground | undefined,
  box: { x: number; y: number; w: number; h: number },
) {
  const b = value || DEFAULT_BACKGROUND,
    rect = `x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"`;
  const base = `<rect ${rect} fill="${b.color}"/>`;
  if (b.pattern === "none") return base;
  const mark =
    b.pattern === "dots"
      ? `<circle cx="0" cy="0" r="0.75" fill="${b.patternColor}"/>`
      : b.pattern === "grid"
        ? `<path d="M0 ${b.spacing}V0H${b.spacing}" fill="none" stroke="${b.patternColor}" stroke-width="1"/>`
        : `<path d="M0 0H${b.spacing}" fill="none" stroke="${b.patternColor}" stroke-width="1"/>`;
  return `<defs><pattern id="board-background" patternUnits="userSpaceOnUse" width="${b.spacing}" height="${b.spacing}">${mark}</pattern></defs>${base}<rect ${rect} fill="url(#board-background)"/>`;
}
