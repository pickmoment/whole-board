import { DEFAULT_BOARD_FONT_SIZE } from "../lib/board-defaults";
import { candleVisibleIndices } from "../lib/chart-date-range";
import { chartCurvePath } from "../lib/chart-line";
import { DataSheet } from "./DataSheet";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  boxSummary,
  candleIndicators,
  chartError,
  chartNumber,
  CHART_TYPES,
  histogram,
  readChart,
  type ChartSpec,
} from "../lib/chart";
const COLORS = [
  "#48765f",
  "#d69a4d",
  "#6c8fbd",
  "#aa739c",
  "#51a3a3",
  "#bd725f",
];
const color = (i: number) => COLORS[i % COLORS.length];
const format = (n: number) =>
  new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 3,
    notation: Math.abs(n) >= 1e6 ? "compact" : "standard",
  }).format(n);
const short = (s: string, length = 14) =>
  s.length > length ? s.slice(0, length - 1) + "…" : s;
export function DataChart({
  text,
  spec,
  onChange,
  ink = "#304c3e",
  fontSize,
  lineHeight,
}: {
  text?: string;
  spec?: ChartSpec;
  onChange?: (text: string) => void;
  ink?: string;
  fontSize?: number;
  lineHeight?: number;
}) {
  const result = useMemo(() => {
    try {
      const chart = spec ?? readChart(text ?? "");
      return { chart, error: chartError(chart) };
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "차트 데이터를 확인해 주세요.",
      };
    }
  }, [text, spec]);
  if (result.error || !result.chart)
    return (
      <div className="chart-error" role="alert">
        {result.error}
      </div>
    );
  return result.chart.type === "table" ? (
    <DataSheet
      spec={result.chart}
      onChange={onChange}
      ink={ink}
      fontSize={fontSize}
      lineHeight={lineHeight}
    />
  ) : (
    <ChartSvg spec={result.chart} ink={ink} fontSize={fontSize} />
  );
}
function ChartSvg({
  spec: c,
  ink,
  fontSize = DEFAULT_BOARD_FONT_SIZE,
}: {
  spec: ChartSpec;
  ink: string;
  fontSize?: number;
}) {
  const fontScale = fontSize / DEFAULT_BOARD_FONT_SIZE;
  const donutMask = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const dark = ink === "#edf3e7";
  const muted = dark ? "#bac9ba" : "#788477";
  const grid = dark ? "#526555" : "#e6ebe5";
  const axis = dark ? "#78907a" : "#bcc8ba";
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 720, h: 430 });
  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const update = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }));
    };
    update(svg.clientWidth, svg.clientHeight);
    const observer = new ResizeObserver(([entry]) =>
      update(entry.contentRect.width, entry.contentRect.height),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const sourceRows = c.data.slice(1);
  const visible =
    c.type === "candlestick"
      ? candleVisibleIndices(c)
      : sourceRows.map((_, i) => i);
  const rows = visible.map((i) => sourceRows[i]),
    headers = c.data[0];
  const single = ["pie", "donut", "histogram", "scatter"].includes(c.type);
  const series = single ? c.series.slice(0, 1) : c.series;
  const values = (col: number) => rows.map((r) => chartNumber(r[col])!);
  const hasVolume = c.type === "candlestick" && c.volume !== undefined;
  const indicators = candleIndicators(c).map((line) => ({
    ...line,
    values: visible.map((i) => line.values[i]),
  }));
  const legend =
    c.type === "candlestick"
      ? indicators.map((line) => line.label)
      : c.type === "pie" || c.type === "donut"
        ? rows.map((r) => r[c.x])
        : series.map((i) => headers[i]);
  const legendColumns = Math.max(
    1,
    Math.min(6, Math.floor((size.w - 40) / (110 * fontScale))),
  );
  const showLegend = c.showLegend !== false && legend.length > 0;
  const legendRows = showLegend
    ? Math.ceil(Math.min(12, legend.length) / legendColumns)
    : 0;
  const legendTop = size.h - legendRows * 18 * fontScale - 10;
  const left = Math.min(78, size.w * 0.22),
    right = Math.max(left + 1, size.w - 24);
  const top = Math.min(
    size.h * 0.4,
    legendTop < 240 ? 48 * fontScale : 78 * fontScale,
  );
  const plotBottom = Math.max(top + 1, legendTop - 34);
  const bottom = hasVolume ? top + (plotBottom - top) * 0.7 : plotBottom;
  const width = right - left,
    height = bottom - top;
  const volumeTop = bottom + 10,
    volumeHeight = Math.max(1, plotBottom - volumeTop);
  const showVolumeLabels = volumeHeight >= 30;
  const volumeBarTop = volumeTop + (showVolumeLabels ? 15 : 0);
  const volumeBarHeight = Math.max(1, plotBottom - volumeBarTop);
  const labelY = plotBottom + 20 * fontScale;
  const xTickCount = Math.max(
    2,
    Math.min(9, Math.floor(width / (85 * fontScale))),
  );
  const bins = c.type === "histogram" ? histogram(values(series[0])) : [];
  const all =
    c.type === "candlestick"
      ? [
          ...values(c.low),
          ...values(c.high),
          ...indicators.flatMap((line) =>
            line.values.filter((v): v is number => v !== null),
          ),
        ]
      : c.type === "histogram"
        ? bins.map((b) => b.count)
        : series.flatMap(values);
  const includeZero = ["bar", "area", "histogram"].includes(c.type);
  let min = Math.min(...all, ...(includeZero ? [0] : [])),
    max = Math.max(...all, ...(includeZero ? [0] : []));
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  } else {
    const pad = (max - min) * 0.08;
    if (!includeZero || min < 0) min -= pad;
    max += pad;
  }
  const y = (v: number) => bottom - ((v - min) / (max - min)) * height;
  const x = (i: number, count = rows.length) =>
    left + ((i + 0.5) / count) * width;
  const zero = y(Math.max(min, Math.min(max, 0)));
  const yTickCount = Math.max(
    2,
    Math.min(5, Math.floor(height / (32 * fontScale)) + 1),
  );
  const axes = (
    <g>
      {Array.from({ length: yTickCount }, (_, i) => {
        const value = min + ((max - min) * i) / (yTickCount - 1),
          yy = y(value);
        return (
          <g key={i}>
            <line x1={left} x2={right} y1={yy} y2={yy} stroke={grid} />
            <text
              x={left - 10}
              y={yy + 4}
              textAnchor="end"
              fill={muted}
              fontSize={11 * fontScale}
            >
              {format(value)}
            </text>
          </g>
        );
      })}
      <line x1={left} x2={right} y1={bottom} y2={bottom} stroke={axis} />
    </g>
  );
  const labels = (items: string[]) =>
    items.map(
      (label, i) =>
        i % Math.max(1, Math.ceil(items.length / xTickCount)) === 0 && (
          <text
            key={i}
            x={x(i, items.length)}
            y={labelY}
            textAnchor="middle"
            fill={muted}
            fontSize={11 * fontScale}
          >
            <title>{label}</title>
            {short(label, 11)}
          </text>
        ),
    );
  let plot;
  if (c.type === "pie" || c.type === "donut") {
    const vs = values(series[0]),
      total = vs.reduce((a, b) => a + b, 0),
      cx = (left + right) / 2,
      cy = (top + bottom) / 2,
      radius = Math.max(1, Math.min(width, height) * 0.44);
    let angle = -Math.PI / 2;
    plot = (
      <g>
        {c.type === "donut" && (
          <defs>
            <mask id={donutMask}>
              <rect width={size.w} height={size.h} fill="white" />
              <circle cx={cx} cy={cy} r={radius * 0.58} fill="black" />
            </mask>
          </defs>
        )}
        <g mask={c.type === "donut" ? `url(#${donutMask})` : undefined}>
          {vs.map((v, i) => {
            const start = angle;
            angle += (v / total) * Math.PI * 2;
            const title = `${rows[i][c.x]}: ${format(v)} (${format((v / total) * 100)}%)`;
            if (!v) return null;
            return (
              <g key={i}>
                {v === total ? (
                  <circle cx={cx} cy={cy} r={radius} fill={color(i)}>
                    <title>{title}</title>
                  </circle>
                ) : (
                  <path
                    d={`M${cx},${cy} L${cx + radius * Math.cos(start)},${cy + radius * Math.sin(start)} A${radius},${radius} 0 ${angle - start > Math.PI ? 1 : 0} 1 ${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)} Z`}
                    fill={color(i)}
                    stroke="white"
                    strokeWidth="2"
                  >
                    <title>{title}</title>
                  </path>
                )}
                {v / total > 0.045 && (
                  <text
                    x={cx + radius * 0.78 * Math.cos((start + angle) / 2)}
                    y={cy + radius * 0.78 * Math.sin((start + angle) / 2) + 4}
                    textAnchor="middle"
                    fill="white"
                    fontSize={12 * fontScale}
                  >
                    {Math.round((v / total) * 100)}%
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {c.type === "donut" && (
          <g>
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              fontSize={12 * fontScale}
              fill={muted}
            >
              합계
            </text>
            <text
              x={cx}
              y={cy + 24}
              textAnchor="middle"
              fontSize={24 * fontScale}
              fontWeight="700"
              fill={ink}
            >
              {format(total)}
            </text>
          </g>
        )}
      </g>
    );
  } else if (c.type === "candlestick") {
    // Reserve 80% of each interval for the body and 20% for the gap.
    const candleWidth = (width / rows.length) * 0.8;
    const volumes = hasVolume
      ? rows.map((row) => chartNumber(row[c.volume!] ?? ""))
      : [];
    const maxVolume = Math.max(
      0,
      ...volumes.filter((v): v is number => v !== null),
    );
    plot = (
      <>
        {axes}
        {rows.map((r, i) => {
          const [o, h, l, close] = [c.open, c.high, c.low, c.close].map((col) =>
              chartNumber(r[col])!,
            ),
            fill = close >= o ? "#d6665b" : "#527fb4";
          return (
            <g key={i} className="chart-candle">
              <title>{`${r[c.x]} · 시가 ${format(o)} · 고가 ${format(h)} · 저가 ${format(l)} · 종가 ${format(close)}`}</title>
              <line x1={x(i)} x2={x(i)} y1={y(h)} y2={y(l)} stroke={fill} />
              <rect
                x={x(i) - candleWidth / 2}
                y={Math.min(y(o), y(close))}
                width={candleWidth}
                height={Math.max(1, Math.abs(y(o) - y(close)))}
                fill={fill}
              />
            </g>
          );
        })}
        {hasVolume && (
          <g className="chart-volume-panel">
            <line
              x1={left}
              x2={right}
              y1={volumeTop}
              y2={volumeTop}
              stroke={grid}
            />
            {showVolumeLabels && (
              <>
                <text
                  x={left}
                  y={volumeTop + 11}
                  fontSize={10 * fontScale}
                  fill={muted}
                >
                  거래량
                </text>
                <text
                  x={left - 10}
                  y={volumeBarTop + 4}
                  textAnchor="end"
                  fontSize={10 * fontScale}
                  fill={muted}
                >
                  {format(maxVolume)}
                </text>
                <text
                  x={left - 10}
                  y={plotBottom}
                  textAnchor="end"
                  fontSize={10 * fontScale}
                  fill={muted}
                >
                  0
                </text>
              </>
            )}
            {volumes.map(
              (volume, i) =>
                volume !== null && (
                  <rect
                    key={i}
                    className="chart-volume"
                    x={x(i) - candleWidth / 2}
                    y={
                      plotBottom - (volume / (maxVolume || 1)) * volumeBarHeight
                    }
                    width={candleWidth}
                    height={(volume / (maxVolume || 1)) * volumeBarHeight}
                    fill={
                      chartNumber(rows[i][c.close])! >=
                      chartNumber(rows[i][c.open])!
                        ? "#d6665b"
                        : "#527fb4"
                    }
                    fillOpacity=".65"
                  >
                    <title>{`${rows[i][c.x]} · 거래량: ${format(volume)}`}</title>
                  </rect>
                ),
            )}
            <line
              x1={left}
              x2={right}
              y1={plotBottom}
              y2={plotBottom}
              stroke={axis}
            />
          </g>
        )}
        {indicators.map((line, index) => {
          const d = chartCurvePath(
            line.values.map((value, i) =>
              value === null ? null : [x(i), y(value)],
            ),
          );
          return (
            <g key={index} className="chart-indicator" data-label={line.label}>
              <path
                d={d}
                fill="none"
                stroke={line.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <title>{line.label}</title>
              </path>
            </g>
          );
        })}
        {labels(rows.map((r) => r[c.x]))}
      </>
    );
  } else if (c.type === "histogram") {
    plot = (
      <>
        {axes}
        {bins.map((b, i) => (
          <g key={i}>
            <rect
              x={left + (width * i) / bins.length + 1}
              y={y(b.count)}
              width={Math.max(0.5, width / bins.length - 2)}
              height={Math.max(0, zero - y(b.count))}
              fill={color(0)}
            >
              <title>{`${format(b.from)}–${format(b.to)}: ${b.count}개`}</title>
            </rect>
          </g>
        ))}
        {labels(bins.map((b) => `${format(b.from)}~${format(b.to)}`))}
      </>
    );
  } else if (c.type === "box") {
    plot = (
      <>
        {axes}
        {series.map((s, i) => {
          const b = boxSummary(values(s)),
            xx = x(i, series.length),
            bw = Math.min(70, (width / series.length) * 0.5);
          return (
            <g key={s}>
              <title>{`${headers[s]} · Q1 ${format(b.q1)} · 중앙값 ${format(b.median)} · Q3 ${format(b.q3)} · 수염 ${format(b.low)}–${format(b.high)}`}</title>
              <line
                x1={xx}
                x2={xx}
                y1={y(b.low)}
                y2={y(b.high)}
                stroke={color(i)}
              />
              <path
                d={`M${xx - bw / 3} ${y(b.low)}h${(bw * 2) / 3} M${xx - bw / 3} ${y(b.high)}h${(bw * 2) / 3}`}
                stroke={color(i)}
              />
              <rect
                x={xx - bw / 2}
                y={y(b.q3)}
                width={bw}
                height={Math.max(1, y(b.q1) - y(b.q3))}
                fill={color(i)}
                fillOpacity=".2"
                stroke={color(i)}
              />
              <line
                x1={xx - bw / 2}
                x2={xx + bw / 2}
                y1={y(b.median)}
                y2={y(b.median)}
                stroke={color(i)}
                strokeWidth="3"
              />
              {b.outliers.map((v, j) => (
                <circle key={j} cx={xx} cy={y(v)} r="3" fill={color(i)} />
              ))}
            </g>
          );
        })}
        {labels(series.map((s) => headers[s]))}
      </>
    );
  } else if (c.type === "scatter") {
    const xs = values(c.x),
      lo = Math.min(...xs),
      hi = Math.max(...xs),
      span = hi - lo || 1;
    const sx = (v: number) => left + 12 + ((v - lo) / span) * (width - 24);
    plot = (
      <>
        {axes}
        {rows.map((r, i) => (
          <circle
            key={i}
            cx={sx(xs[i])}
            cy={y(chartNumber(r[series[0]])!)}
            r="4"
            fill={color(0)}
            fillOpacity=".7"
          >
            <title>{`${headers[c.x]}: ${r[c.x]}, ${headers[series[0]]}: ${r[series[0]]}`}</title>
          </circle>
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <text
            key={i}
            x={sx(lo + ((hi - lo) * i) / 4)}
            y={labelY}
            textAnchor="middle"
            fontSize={11 * fontScale}
            fill={muted}
          >
            {format(lo + ((hi - lo) * i) / 4)}
          </text>
        ))}
      </>
    );
  } else {
    plot = (
      <>
        {axes}
        {series.map((s, j) => {
          const vs = values(s);
          if (c.type === "bar")
            return (
              <g key={s}>
                {vs.map((v, i) => {
                  const groupWidth = (width / rows.length) * 0.8,
                    bw = groupWidth / series.length;
                  return (
                    <rect
                      key={i}
                      x={x(i) - groupWidth / 2 + j * bw}
                      y={Math.min(y(v), zero)}
                      width={Math.max(0.2, bw - 1)}
                      height={Math.max(0.5, Math.abs(zero - y(v)))}
                      fill={color(j)}
                    >
                      <title>{`${rows[i][c.x]} · ${headers[s]}: ${format(v)}`}</title>
                    </rect>
                  );
                })}
              </g>
            );
          const path = vs
            .map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`)
            .join(" ");
          return (
            <g key={s}>
              {c.type === "area" && (
                <path
                  d={`${path} L${x(vs.length - 1)},${zero} L${x(0)},${zero} Z`}
                  fill={color(j)}
                  fillOpacity=".16"
                />
              )}
              <path d={path} fill="none" stroke={color(j)} strokeWidth="2.5" />
              {vs.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={rows.length > 100 ? 1.5 : 3.5}
                  fill={color(j)}
                >
                  <title>{`${rows[i][c.x]} · ${headers[s]}: ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {labels(rows.map((r) => r[c.x]))}
      </>
    );
  }
  return (
    <svg
      ref={svgRef}
      className="data-chart"
      viewBox={`0 0 ${size.w} ${size.h}`}
      data-plot-top={top}
      data-plot-bottom={bottom}
      role="img"
      aria-label={`${c.title || CHART_TYPES[c.type]} · ${CHART_TYPES[c.type]}`}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        fontFamily: "inherit",
      }}
    >
      <rect
        className="chart-background"
        width={size.w}
        height={size.h}
        rx="12"
        fill="transparent"
      />
      <text
        x="22"
        y={30 * fontScale}
        fontSize={20 * fontScale}
        fontWeight="700"
        fill={ink}
      >
        <title>{c.title}</title>
        {short(
          c.title || CHART_TYPES[c.type],
          Math.max(1, Math.floor((size.w - 44) / 12)),
        )}
      </text>
      {top >= 70 && (
        <text x="22" y={50 * fontScale} fontSize={11 * fontScale} fill={muted}>
          {CHART_TYPES[c.type]} ·{" "}
          {rows.length === sourceRows.length
            ? rows.length
            : `${rows.length}/${sourceRows.length}`}
          개 데이터
        </text>
      )}
      {plot}
      {showLegend && (
        <g className="chart-legend">
          {legend.slice(0, 12).map((label, i) => (
            <g
              key={i}
              transform={`translate(${22 + (i % legendColumns) * ((size.w - 44) / legendColumns)},${legendTop + Math.floor(i / legendColumns) * 18 * fontScale})`}
            >
              <rect
                width="9"
                height="9"
                rx="2"
                fill={c.type === "candlestick" ? indicators[i].color : color(i)}
              />
              <text x="14" y="9" fontSize={10 * fontScale} fill={muted}>
                <title>{label}</title>
                {short(
                  label,
                  Math.max(
                    3,
                    Math.floor(((size.w - 44) / legendColumns - 18) / 7),
                  ),
                )}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
