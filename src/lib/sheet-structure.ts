import { MAX_CHART_COLUMNS, MAX_CHART_ROWS, type ChartSpec } from "./chart";
export type SheetAction =
  | "row-above"
  | "row-below"
  | "column-left"
  | "column-right"
  | "delete-row"
  | "delete-column";
export function changeSheetStructure(
  sheet: ChartSpec,
  action: SheetAction,
  row: number,
  column: number,
): { sheet: ChartSpec; focus: { row: number; column: number } } {
  const height = sheet.data.length,
    width = sheet.data[0].length;
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= height ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= width
  )
    throw Error("편집할 셀을 다시 선택해 주세요.");
  if (action.startsWith("row-")) {
    if (height >= MAX_CHART_ROWS + 1)
      throw Error("최대 1,000행까지 입력할 수 있어요.");
    const at = Math.max(1, row + (action === "row-below" ? 1 : 0));
    const data = sheet.data.map((r) => [...r]);
    data.splice(at, 0, Array(width).fill(""));
    return { sheet: { ...sheet, data }, focus: { row: at, column } };
  }
  if (action === "delete-row") {
    if (row === 0 || height <= 2)
      throw Error("머리글과 데이터 한 행은 남겨 두어야 해요.");
    return {
      sheet: { ...sheet, data: sheet.data.filter((_, i) => i !== row) },
      focus: { row: Math.min(row, height - 2), column },
    };
  }
  const inserting = action !== "delete-column";
  if (inserting && width >= MAX_CHART_COLUMNS)
    throw Error("최대 30열까지 입력할 수 있어요.");
  if (!inserting && width <= 1) throw Error("데이터 한 열은 남겨 두어야 해요.");
  const at = column + (action === "column-right" ? 1 : 0);
  const data = sheet.data.map((r, i) => {
    const next = [...r];
    if (inserting) next.splice(at, 0, i === 0 ? `열 ${width + 1}` : "");
    else next.splice(at, 1);
    return next;
  });
  // 30 is a missing-column sentinel, outside every supported sheet's data indices.
  const map = (index: number) =>
    index === MAX_CHART_COLUMNS
      ? index
      : inserting
        ? index >= at
          ? index + 1
          : index
        : index === at
          ? MAX_CHART_COLUMNS
          : index > at
            ? index - 1
            : index;
  const next: ChartSpec = {
    ...sheet,
    data,
    x: map(sheet.x),
    series: sheet.series.filter((i) => inserting || i !== at).map(map),
    open: map(sheet.open),
    high: map(sheet.high),
    low: map(sheet.low),
    close: map(sheet.close),
    volume:
      sheet.volume === undefined || (!inserting && sheet.volume === at)
        ? undefined
        : map(sheet.volume),
    indicators: sheet.indicators
      ?.filter(
        (line) => inserting || line.type !== "column" || line.column !== at,
      )
      .map((line) =>
        line.type === "column" ? { ...line, column: map(line.column) } : line,
      ),
  };
  return {
    sheet: next,
    focus: { row, column: Math.min(at, data[0].length - 1) },
  };
}
