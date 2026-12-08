import * as holidayPresets from "@hyunbinseo/holidays-kr/all";

/** Official Korean calendar data is bundled for offline use, with no API key. */
const years: Record<
  string,
  Readonly<Record<string, readonly string[]>>
> = Object.fromEntries(
  Object.entries(holidayPresets).map(([year, dates]) => [year.slice(1), dates]),
);
export const KOREAN_HOLIDAY_YEARS = Object.keys(years).sort();
export const hasKoreanHolidayData = (date: string) =>
  Object.hasOwn(years, date.slice(0, 4));
export const koreanHolidayNames = (date: string): readonly string[] =>
  years[date.slice(0, 4)]?.[date] ?? [];
