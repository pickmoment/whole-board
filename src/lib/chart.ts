import { candleDateRangeError, validDateRange } from "./chart-date-range";
export const CHART_TYPES = {
  table: "데이터 시트 (차트 없음)",
  bar: "막대 차트",
  line: "선 차트",
  area: "영역 차트",
  pie: "원형 차트",
  donut: "도넛 차트",
  scatter: "산점도",
  histogram: "히스토그램",
  box: "박스플롯",
  candlestick: "캔들스틱",
} as const;
export type ChartType = keyof typeof CHART_TYPES;
export type ChartIndicator =
  | { type: "sma" | "ema"; period: number; color: string }
  | { type: "column"; column: number; color: string };
export const MAX_CHART_INDICATORS = 8;
export type ChartSpec = {
  version: 1;
  type: ChartType;
  title: string;
  data: string[][];
  x: number;
  series: number[];
  open: number;
  high: number;
  low: number;
  close: number;
  indicators?: ChartIndicator[];
  volume?: number;
  dateRange?: { from?: string; to?: string };
  showLegend?: boolean;
  showRowNumbers?: boolean;
  lastChartType?: Exclude<ChartType, "table">;
};
export const MAX_CHART_ROWS = 1000;
export const MAX_CHART_COLUMNS = 30;
export const DEFAULT_CHART: ChartSpec = {
  version: 1,
  type: "bar",
  title: "월별 실적",
  x: 0,
  series: [1, 2],
  open: 1,
  high: 2,
  low: 3,
  close: 4,
  data: [
    ["월", "매출", "목표"],
    ["1월", "120", "100"],
    ["2월", "180", "150"],
    ["3월", "150", "160"],
    ["4월", "240", "200"],
  ],
};
/** Excel/Sheets TSV and CSV, including quoted separators and multiline cells. */
export function parseChartSheet(source: string): string[][] {
  source = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (source.length > 1_000_000)
    throw Error("데이터는 1MB 이하로 입력해 주세요.");
  let quoted = false,
    hasTab = false;
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '"') {
      if (quoted && source[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (source[i] === "\t" && !quoted) hasTab = true;
  }
  const separator = hasTab ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "";
  quoted = false;
  const pushRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = "";
    if (rows.length > MAX_CHART_ROWS + 2)
      throw Error("데이터는 머리글을 제외하고 최대 1,000행까지 지원해요.");
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"' && (quoted || cell === "")) {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && char === separator) {
      row.push(cell);
      cell = "";
      if (row.length >= MAX_CHART_COLUMNS)
        throw Error("데이터는 최대 30열까지 지원해요.");
    } else if (!quoted && char === "\n") pushRow();
    else cell += char;
  }
  if (quoted)
    throw Error("닫히지 않은 따옴표가 있어요. 복사한 범위를 확인해 주세요.");
  pushRow();
  while (rows.length && rows.at(-1)!.every((v) => !v.trim())) rows.pop();
  if (!rows.length) throw Error("머리글과 데이터를 붙여넣어 주세요.");
  if (rows.length > MAX_CHART_ROWS + 1)
    throw Error("데이터는 머리글을 제외하고 최대 1,000행까지 지원해요.");
  const width = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
}
export function sheetText(data: string[][]) {
  return data
    .map((row) =>
      row
        .map((cell) =>
          /[\t\n\r"]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell,
        )
        .join("\t"),
    )
    .join("\n");
}
export function chartNumber(cell: string): number | null {
  const clean = cell.trim();
  if (!clean) return null;
  // Accept spreadsheet thousands separators without silently changing malformed numbers.
  const normalized = /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(clean)
    ? clean.replaceAll(",", "")
    : clean;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized))
    return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
function validIndicators(
  value: unknown,
): value is ChartIndicator[] | undefined {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length <= MAX_CHART_INDICATORS &&
      value.every(
        (v) =>
          v &&
          typeof v === "object" &&
          typeof v.color === "string" &&
          /^#[0-9a-f]{6}$/i.test(v.color) &&
          (v.type === "column"
            ? Number.isInteger(v.column) &&
              v.column >= 0 &&
              v.column <= MAX_CHART_COLUMNS
            : ["sma", "ema"].includes(v.type) &&
              Number.isInteger(v.period) &&
              v.period >= 1 &&
              v.period <= MAX_CHART_ROWS),
      ))
  );
}
export function readChart(text: string): ChartSpec {
  const c = JSON.parse(text) as ChartSpec;
  if (
    !c ||
    c.version !== 1 ||
    !Object.hasOwn(CHART_TYPES, c.type) ||
    typeof c.title !== "string" ||
    !Array.isArray(c.data) ||
    c.data.length < 2 ||
    c.data.length > MAX_CHART_ROWS + 1 ||
    !Array.isArray(c.data[0]) ||
    c.data[0].length < 1 ||
    c.data[0].length > MAX_CHART_COLUMNS ||
    !c.data.every(
      (r) =>
        Array.isArray(r) &&
        r.length === c.data[0].length &&
        r.every((v) => typeof v === "string"),
    ) ||
    (c.volume !== undefined &&
      (!Number.isInteger(c.volume) ||
        c.volume < 0 ||
        c.volume >= MAX_CHART_COLUMNS)) ||
    (c.showLegend !== undefined && typeof c.showLegend !== "boolean") ||
    (c.lastChartType !== undefined &&
      (c.lastChartType === ("table" as ChartType) ||
        !Object.hasOwn(CHART_TYPES, c.lastChartType))) ||
    (c.showRowNumbers !== undefined && typeof c.showRowNumbers !== "boolean") ||
    !validDateRange(c.dateRange) ||
    !validIndicators(c.indicators) ||
    !Array.isArray(c.series) ||
    (c.type !== "table" && !c.series.length) ||
    ![c.x, ...c.series, c.open, c.high, c.low, c.close].every(
      (v) => Number.isInteger(v) && v >= 0 && v <= MAX_CHART_COLUMNS,
    )
  )
    throw Error("차트 데이터 형식을 확인해 주세요.");
  return c;
}
export function chartError(c: ChartSpec): string | null {
  const header = c.data[0];
  if (!header || header.length < 1 || c.data.length < 2)
    return "첫 행에 머리글, 그 아래에 데이터를 입력해 주세요.";
  if (c.data.length > MAX_CHART_ROWS + 1 || header.length > MAX_CHART_COLUMNS)
    return "최대 1,000행, 30열까지 지원해요.";
  if (c.type === "table") return null;
  if (c.x >= header.length) return "가로축 열을 선택해 주세요.";
  const columns =
    c.type === "candlestick" ? [c.open, c.high, c.low, c.close] : c.series;
  if (!columns.length || columns.some((i) => i < 0 || i >= header.length))
    return "차트에 사용할 값 열을 선택해 주세요.";
  if (c.type === "candlestick" && new Set([c.x, ...columns]).size !== 5)
    return "날짜·시가·고가·저가·종가는 서로 다른 열로 지정해 주세요.";
  if (c.showLegend !== undefined && typeof c.showLegend !== "boolean")
    return "범례 표시 설정을 확인해 주세요.";
  if (!validIndicators(c.indicators))
    return "지표 설정을 확인해 주세요. 기간은 1~1,000, 지표는 최대 8개까지 지원해요.";
  if (
    c.type === "candlestick" &&
    c.volume !== undefined &&
    (!Number.isInteger(c.volume) ||
      c.volume < 0 ||
      c.volume >= header.length ||
      [c.x, ...columns].includes(c.volume))
  )
    return "거래량은 날짜·가격과 다른 열로 선택해 주세요.";
  const indicatorColumns =
    c.type === "candlestick"
      ? (c.indicators ?? [])
          .filter((v) => v.type === "column")
          .map((v) => v.column)
      : [];
  if (indicatorColumns.some((col) => col >= header.length || col === c.x))
    return "지표 라인에 사용할 숫자 열을 다시 선택해 주세요.";
  for (let r = 1; r < c.data.length; r++) {
    const row = c.data[r];
    for (const col of c.type === "scatter" ? [c.x, ...columns] : columns) {
      if (chartNumber(row[col] ?? "") === null)
        return `${r + 1}행 · ${header[col]}: 숫자를 입력해 주세요. 빈 셀은 0으로 처리하지 않아요.`;
    }
    if (c.type === "candlestick" && c.volume !== undefined) {
      const cell = row[c.volume] ?? "",
        volume = chartNumber(cell);
      if (cell.trim() && (volume === null || volume < 0))
        return `${r + 1}행 · ${header[c.volume]}: 거래량은 0 이상의 숫자로 입력해 주세요.`;
    }
    for (const col of indicatorColumns) {
      const cell = row[col] ?? "";
      if (cell.trim() && chartNumber(cell) === null)
        return `${r + 1}행 · ${header[col]}: 지표 값은 숫자 또는 빈 셀로 입력해 주세요.`;
    }
    if (["pie", "donut"].includes(c.type) && chartNumber(row[columns[0]])! < 0)
      return "원형·도넛 차트에는 0 이상의 값을 입력해 주세요.";
    if (c.type === "candlestick") {
      const [o, h, l, close] = columns.map((i) => chartNumber(row[i])!);
      if (h < Math.max(o, close) || l > Math.min(o, close) || h < l)
        return `${r + 1}행: 고가는 시가·종가 이상, 저가는 시가·종가 이하여야 해요.`;
    }
  }
  if (c.type === "candlestick") {
    const error = candleDateRangeError(c);
    if (error) return error;
  }
  if (
    ["pie", "donut"].includes(c.type) &&
    c.data.slice(1).every((r) => chartNumber(r[columns[0]]) === 0)
  )
    return "원형·도넛 차트에는 0보다 큰 값이 하나 이상 필요해요.";
  return null;
}
export function quantile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p,
    lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}
export function boxSummary(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b),
    q1 = quantile(sorted, 0.25),
    median = quantile(sorted, 0.5),
    q3 = quantile(sorted, 0.75),
    iqr = q3 - q1;
  return {
    q1,
    median,
    q3,
    low: sorted.find((v) => v >= q1 - 1.5 * iqr)!,
    high: [...sorted].reverse().find((v) => v <= q3 + 1.5 * iqr)!,
    outliers: sorted.filter((v) => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr),
  };
}
export function histogram(values: number[]) {
  const min = Math.min(...values),
    max = Math.max(...values),
    count = min === max ? 1 : Math.min(20, Math.ceil(Math.sqrt(values.length))),
    step = max === min ? 1 : (max - min) / count;
  const bins = Array.from({ length: count }, (_, i) => ({
    from: min + i * step,
    to: min + (i + 1) * step,
    count: 0,
  }));
  values.forEach(
    (v) => bins[Math.min(count - 1, Math.floor((v - min) / step))].count++,
  );
  return bins;
}

/** Full-window SMA; EMA is seeded with the first full-window SMA. No look-ahead. */
export function movingAverage(
  values: number[],
  period: number,
  type: "sma" | "ema",
): (number | null)[] {
  if (!Number.isInteger(period) || period < 1 || period > MAX_CHART_ROWS)
    throw Error("이동평균 기간을 확인해 주세요.");
  let average = 0;
  const alpha = 2 / (period + 1);
  return values.map((value, i) => {
    if (i < period) average += value / period;
    else if (type === "ema") average += alpha * (value - average);
    else average += (value - values[i - period]) / period;
    return i < period - 1 ? null : average;
  });
}
export function candleIndicators(c: ChartSpec) {
  if (c.type !== "candlestick") return [];
  const close = c.data.slice(1).map((row) => chartNumber(row[c.close])!);
  return (c.indicators ?? []).map((indicator) => ({
    color: indicator.color,
    label:
      indicator.type === "column"
        ? c.data[0][indicator.column] || `열 ${indicator.column + 1}`
        : `${indicator.type.toUpperCase()} ${indicator.period}`,
    values:
      indicator.type === "column"
        ? c.data.slice(1).map((row) => chartNumber(row[indicator.column] ?? ""))
        : movingAverage(close, indicator.period, indicator.type),
  }));
}
