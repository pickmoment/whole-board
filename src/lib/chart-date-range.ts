import type { ChartSpec } from "./chart";

/** Calendar dates are compared as written, without timezone-dependent day shifts. */
export function chartDate(source: string): string | null {
  const text = source.trim();
  const match =
    /^(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\.?$/.exec(text) ??
    /^(\d{4})(\d{2})(\d{2})$/.exec(text) ??
    /^(\d{4})-(\d{2})-(\d{2})[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(
      text,
    );
  if (!match) return null;
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  if (
    day >
    [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  )
    return null;
  if (
    /[T ]\d{2}:/.test(text) &&
    !Number.isFinite(Date.parse(text.replace(" ", "T")))
  )
    return null;
  return `${match[1]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
export function validDateRange(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return ["from", "to"].every((key) => {
    const date = (value as Record<string, unknown>)[key];
    return (
      date === undefined ||
      date === "" ||
      (typeof date === "string" && chartDate(date) === date)
    );
  });
}
export function candleVisibleIndices(c: ChartSpec): number[] {
  const from = c.dateRange?.from,
    to = c.dateRange?.to;
  return c.data.slice(1).flatMap((row, index) => {
    if (!from && !to) return [index];
    const date = chartDate(row[c.x] ?? "");
    return date && (!from || date >= from) && (!to || date <= to)
      ? [index]
      : [];
  });
}
export function candleDateRangeError(c: ChartSpec): string | null {
  if (!validDateRange(c.dateRange))
    return "표시 기간은 YYYY-MM-DD 형식으로 입력해 주세요.";
  const from = c.dateRange?.from,
    to = c.dateRange?.to;
  if (!from && !to) return null;
  if (from && to && from > to) return "시작일은 종료일 이전이거나 같아야 해요.";
  const invalid = c.data
    .slice(1)
    .findIndex((row) => !chartDate(row[c.x] ?? ""));
  if (invalid >= 0)
    return `${invalid + 2}행: 날짜 열에 연·월·일을 입력해 주세요. 예: 2026-12-05`;
  return candleVisibleIndices(c).length
    ? null
    : "선택한 날짜 구간에 데이터가 없어요.";
}
