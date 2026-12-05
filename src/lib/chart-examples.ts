import { movingAverage, type ChartSpec } from "./chart";

/** Deterministic fictional OHLCV data: rally, consolidation, selloff and recovery. */
function candleExampleData(): string[][] {
  const anchors = [
    [0, 49000],
    [18, 55500],
    [32, 52600],
    [45, 57000],
    [60, 51500],
    [72, 53700],
    [89, 61000],
  ];
  const roundPrice = (value: number) => Math.round(value / 50) * 50;
  const rows: string[][] = [];
  const closes: number[] = [];
  const date = new Date("2026-07-27T00:00:00Z");
  for (let i = 0; i < 90; i++) {
    while (date.getUTCDay() === 0 || date.getUTCDay() === 6)
      date.setUTCDate(date.getUTCDate() + 1);
    const segment = anchors.findIndex((point) => point[0] >= i);
    const [start, from] = anchors[Math.max(0, segment - 1)];
    const [end, to] = anchors[segment];
    const trend =
      end === start ? from : from + ((to - from) * (i - start)) / (end - start);
    const close = roundPrice(
      trend + Math.sin(i * 1.7) * 600 + Math.sin(i * 0.48) * 450,
    );
    const open = roundPrice(
      (closes.at(-1) ?? 48700) +
        Math.sin(i * 2.3) * 350 +
        (i === 49 ? -1600 : i === 73 ? 1400 : 0),
    );
    const high =
      Math.max(open, close) + roundPrice(200 + (Math.sin(i * 0.9) + 1) * 350);
    const low =
      Math.min(open, close) - roundPrice(200 + (Math.cos(i * 1.3) + 1) * 300);
    const spike = [18, 45, 49, 60, 73, 80, 89].includes(i) ? 2.2 : 1;
    const volume =
      Math.round(
        ((550000 +
          Math.abs(close - open) * 300 +
          (Math.sin(i * 0.6) + 1) * 170000) *
          spike) /
          1000,
      ) * 1000;
    closes.push(close);
    rows.push([
      date.toISOString().slice(0, 10),
      String(open),
      String(high),
      String(low),
      String(close),
      String(volume),
    ]);
    date.setUTCDate(date.getUTCDate() + 1);
  }
  const middle = movingAverage(closes, 20, "sma");
  return [
    [
      "날짜",
      "시가",
      "고가",
      "저가",
      "종가",
      "거래량",
      "BB 상단(20, 2σ)",
      "BB 하단(20, 2σ)",
    ],
    ...rows.map((row, i) => {
      if (middle[i] === null) return [...row, "", ""];
      const mean = middle[i]!;
      const deviation = Math.sqrt(
        closes
          .slice(i - 19, i + 1)
          .reduce((sum, value) => sum + (value - mean) ** 2, 0) / 20,
      );
      return [
        ...row,
        (mean + deviation * 2).toFixed(2),
        (mean - deviation * 2).toFixed(2),
      ];
    }),
  ];
}
export const CANDLE_EXAMPLE: ChartSpec = {
  version: 1,
  type: "candlestick",
  title: "가상 주가 · 90거래일",
  data: candleExampleData(),
  x: 0,
  series: [4],
  open: 1,
  high: 2,
  low: 3,
  close: 4,
  volume: 5,
  indicators: [
    { type: "sma", period: 5, color: "#d69a4d" },
    { type: "sma", period: 20, color: "#775caa" },
    { type: "sma", period: 60, color: "#48765f" },
    { type: "ema", period: 12, color: "#6c8fbd" },
    { type: "column", column: 6, color: "#9caeb2" },
    { type: "column", column: 7, color: "#9caeb2" },
  ],
};
