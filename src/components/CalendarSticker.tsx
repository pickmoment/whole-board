import {
  calendarStickerLabel,
  calendarStickerVector,
} from "../lib/calendar-sticker";

export function CalendarSticker({ sticker }: { sticker: string }) {
  const vector = calendarStickerVector(sticker);
  const Icon = vector?.Icon;
  return (
    <span
      className="calendar-sticker"
      data-calendar-sticker={sticker}
      role="img"
      aria-label={calendarStickerLabel(sticker)}
      title={calendarStickerLabel(sticker)}
      style={
        vector
          ? {
              color: vector.technical ? vector.color : "#355344",
              background: vector.technical ? undefined : vector.color,
            }
          : undefined
      }
    >
      {Icon ? <Icon width="1em" height="1em" strokeWidth={1.7} /> : sticker}
    </span>
  );
}
