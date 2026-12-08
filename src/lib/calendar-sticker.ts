import { emojiName } from "./emoji-catalog";
import { vectorById } from "./vector-assets";

export function calendarStickerVector(sticker: string) {
  const match = sticker.match(/^vector:([^:]+):(#[a-f\d]{6})$/i);
  const vector = match ? vectorById.get(match[1]) : undefined;
  return vector && match ? { ...vector, color: match[2] } : undefined;
}

export function isCalendarSticker(sticker: unknown): sticker is string {
  return (
    typeof sticker === "string" &&
    sticker.length > 0 &&
    (sticker.startsWith("vector:")
      ? !!calendarStickerVector(sticker)
      : sticker.length <= 32)
  );
}

export const calendarStickerLabel = (sticker: string) =>
  calendarStickerVector(sticker)?.label ?? emojiName(sticker);

export function calendarStickerFromAsset(asset: {
  icon?: string;
  emoji?: string;
  color?: string;
}): string | null {
  const sticker =
    asset.emoji ??
    (asset.icon ? `vector:${asset.icon}:${asset.color ?? "#355344"}` : "");
  return isCalendarSticker(sticker) ? sticker : null;
}
