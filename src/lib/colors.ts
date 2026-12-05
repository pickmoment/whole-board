import { boardInk } from "./board-background";
/** Apply alpha to the paint, leaving the item's text and controls opaque. */
export function paintColor(color: string, opacity = 1) {
  const alpha = Math.max(0, Math.min(1, opacity));
  if (alpha === 1) return color;
  const raw = color.startsWith("#") ? color.slice(1) : "";
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (/^[0-9a-f]{6}$/i.test(hex))
    return `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}, ${alpha})`;
  return `color-mix(in srgb, ${color} ${alpha * 100}%, transparent)`;
}

/** Text stays transparent until a fill is chosen; old non-white fills are honored. */
export function textBackgroundColor(item: {
  color: string;
  opacity?: number;
  textBackground?: boolean;
}) {
  return item.textBackground || item.color.toLowerCase() !== "#ffffff"
    ? paintColor(item.color, item.opacity)
    : "transparent";
}

export function textBackgroundInk(
  item: { color: string; opacity?: number; textBackground?: boolean },
  boardColor = "#f8f9f5",
) {
  if (textBackgroundColor(item) === "transparent") return boardInk(boardColor);
  const alpha = Math.max(0, Math.min(1, item.opacity ?? 1));
  const raw = item.color.replace(/^#/, "");
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[a-f\d]{6}$/i.test(hex)) return boardInk(boardColor);
  const blended =
    "#" +
    [0, 2, 4]
      .map((i) =>
        Math.round(
          parseInt(hex.slice(i, i + 2), 16) * alpha +
            parseInt(boardColor.slice(i + 1, i + 3), 16) * (1 - alpha),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  return boardInk(blended);
}

export const boardPalette = [
  "#ffffff",
  "#f5e7a4",
  "#e1ebdd",
  "#e8e2f2",
  "#f5daca",
  "#dce9f4",
  "#f2dce4",
  "#243e35",
];
