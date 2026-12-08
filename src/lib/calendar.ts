import { currentTimeValue } from "./current-time";
import { calendarStickerLabel, isCalendarSticker } from "./calendar-sticker";

export type CalendarEntry = {
  stickers: string[];
  diary: string;
  keyword?: string;
};
export type CalendarData = {
  version: 1;
  title: string;
  month: string;
  stickerPalette?: string[];
  monthlyNotes?: Record<string, string | string[]>;
  showDailyRecords?: boolean;
  entries: Record<string, CalendarEntry>;
};
export const EMPTY_CALENDAR_ENTRY: CalendarEntry = { stickers: [], diary: "" };
export const calendarToday = () => currentTimeValue("date");

export function validCalendarMonth(month: string): boolean {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month);
}
export function validCalendarDate(date: string): boolean {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}
export function createCalendar(
  month = calendarToday().slice(0, 7),
): CalendarData {
  return {
    version: 1,
    title: "하루 기록",
    month,
    stickerPalette: [],
    entries: {},
  };
}
export function isCalendarData(value: unknown): value is CalendarData {
  if (!value || typeof value !== "object") return false;
  const data = value as CalendarData;
  return (
    data.version === 1 &&
    typeof data.title === "string" &&
    data.title.length <= 120 &&
    typeof data.month === "string" &&
    validCalendarMonth(data.month) &&
    (data.showDailyRecords === undefined ||
      typeof data.showDailyRecords === "boolean") &&
    (data.monthlyNotes === undefined ||
      (!!data.monthlyNotes &&
        typeof data.monthlyNotes === "object" &&
        !Array.isArray(data.monthlyNotes) &&
        Object.entries(data.monthlyNotes).every(
          ([month, note]) =>
            validCalendarMonth(month) &&
            (typeof note === "string"
              ? note.length <= 2000
              : Array.isArray(note) &&
                note.every(
                  (block) => typeof block === "string" && block.length <= 2000,
                )),
        ))) &&
    (data.stickerPalette === undefined ||
      (Array.isArray(data.stickerPalette) &&
        data.stickerPalette.every(isCalendarSticker) &&
        new Set(data.stickerPalette).size === data.stickerPalette.length)) &&
    !!data.entries &&
    typeof data.entries === "object" &&
    !Array.isArray(data.entries) &&
    Object.entries(data.entries).every(
      ([date, entry]) =>
        validCalendarDate(date) &&
        !!entry &&
        typeof entry === "object" &&
        typeof entry.diary === "string" &&
        entry.diary.length <= 5000 &&
        (entry.keyword === undefined ||
          (typeof entry.keyword === "string" && entry.keyword.length <= 40)) &&
        Array.isArray(entry.stickers) &&
        entry.stickers.length <= 4 &&
        entry.stickers.every(isCalendarSticker) &&
        new Set(entry.stickers).size === entry.stickers.length,
    )
  );
}
export function readCalendar(text: string): CalendarData {
  try {
    const data: unknown = JSON.parse(text);
    if (isCalendarData(data)) return data;
  } catch {
    /* Empty or invalid drafts preview as a new calendar. */
  }
  return createCalendar();
}
export const writeCalendar = (data: CalendarData) => JSON.stringify(data);

export function calendarMonthlyNotes(
  data: CalendarData,
  month: string,
): string[] {
  const notes = data.monthlyNotes?.[month];
  return typeof notes === "string" ? (notes ? [notes] : []) : (notes ?? []);
}

/** Older calendars start with their existing stickers available for reuse. */
export const calendarStickerPalette = (data: CalendarData): string[] =>
  data.stickerPalette ?? [
    ...new Set(Object.values(data.entries).flatMap((entry) => entry.stickers)),
  ];

export function calendarMonthDays(month: string): (string | null)[] {
  const first = new Date(`${month}-01T12:00:00Z`);
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const weeks = Math.ceil((first.getUTCDay() + days) / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const day = index - first.getUTCDay() + 1;
    return day > 0 && day <= days
      ? `${month}-${String(day).padStart(2, "0")}`
      : null;
  });
}
export function shiftCalendarMonth(
  month: string,
  delta: number,
): string | null {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  const next = date.toISOString().slice(0, 7);
  return validCalendarMonth(next) ? next : null;
}
export function updateCalendarEntry(
  data: CalendarData,
  date: string,
  entry: CalendarEntry,
): CalendarData {
  const entries = { ...data.entries };
  if (entry.stickers.length || entry.diary || entry.keyword)
    entries[date] = entry;
  else delete entries[date];
  return { ...data, entries };
}
export function calendarPlainText(data: CalendarData): string {
  return [
    data.title,
    data.month,
    ...Object.keys(data.monthlyNotes ?? {}).map(
      (month) => `${month}\n${calendarMonthlyNotes(data, month).join("\n")}`,
    ),
    ...Object.entries(data.entries)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([date, entry]) =>
          `${date} ${entry.keyword ?? ""} ${entry.stickers.map(calendarStickerLabel).join(" ")}\n${entry.diary}`,
      ),
  ].join("\n");
}
