import { Plus, X } from "lucide-react";
import {
  MAX_CHART_INDICATORS,
  MAX_CHART_ROWS,
  type ChartIndicator,
  type ChartSpec,
} from "../lib/chart";
const COLORS = [
  "#d69a4d",
  "#775caa",
  "#31968e",
  "#a35e7c",
  "#48765f",
  "#b47c38",
  "#426b9b",
  "#687d36",
];
export function CandleIndicatorSettings({
  spec,
  onChange,
}: {
  spec: ChartSpec;
  onChange: (indicators: ChartIndicator[]) => void;
}) {
  const indicators = spec.indicators ?? [];
  const update = (index: number, next: ChartIndicator) =>
    onChange(indicators.map((line, i) => (i === index ? next : line)));
  return (
    <section
      className="chart-indicator-settings"
      aria-label="캔들스틱 지표 라인"
    >
      <div className="chart-indicator-heading">
        <strong>지표 라인</strong>
        <button
          disabled={indicators.length >= MAX_CHART_INDICATORS}
          onClick={() =>
            onChange([
              ...indicators,
              {
                type: "sma",
                period: [5, 20, 60][indicators.length] ?? 20,
                color: COLORS[indicators.length],
              },
            ])
          }
        >
          <Plus size={12} />
          지표 추가
        </button>
      </div>
      {indicators.map((line, i) => (
        <div
          key={i}
          className="chart-indicator-setting"
          role="group"
          aria-label={`지표 ${i + 1}`}
        >
          <label className="chart-field">
            <span>종류</span>
            <select
              aria-label={`지표 ${i + 1} 종류`}
              value={line.type}
              onChange={(e) => {
                const type = e.target.value as ChartIndicator["type"];
                update(
                  i,
                  type === "column"
                    ? { type, column: spec.close, color: line.color }
                    : {
                        type,
                        period: line.type === "column" ? 5 : line.period,
                        color: line.color,
                      },
                );
              }}
            >
              <option value="sma">단순이동평균 (SMA)</option>
              <option value="ema">지수이동평균 (EMA)</option>
              <option value="column">데이터 열</option>
            </select>
          </label>
          <div className="chart-indicator-options">
            {line.type === "column" ? (
              <label className="chart-field">
                <span>데이터 열</span>
                <select
                  aria-label={`지표 ${i + 1} 데이터 열`}
                  value={line.column}
                  onChange={(e) =>
                    update(i, { ...line, column: Number(e.target.value) })
                  }
                >
                  {(line.column >= spec.data[0].length ||
                    line.column === spec.x) && (
                    <option value={line.column}>열을 선택하세요</option>
                  )}
                  {spec.data[0].map(
                    (name, col) =>
                      col !== spec.x && (
                        <option key={col} value={col}>
                          {name || `열 ${col + 1}`}
                        </option>
                      ),
                  )}
                </select>
              </label>
            ) : (
              <label className="chart-field">
                <span>기간 (봉)</span>
                <input
                  aria-label={`지표 ${i + 1} 기간`}
                  type="number"
                  min={1}
                  max={MAX_CHART_ROWS}
                  step={1}
                  value={line.period || ""}
                  onChange={(e) =>
                    update(i, { ...line, period: Number(e.target.value) })
                  }
                />
              </label>
            )}
            <label className="chart-field chart-indicator-color">
              <span>색상</span>
              <input
                type="color"
                aria-label={`지표 ${i + 1} 색상`}
                value={line.color}
                onChange={(e) => update(i, { ...line, color: e.target.value })}
              />
            </label>
            <button
              className="icon-button"
              aria-label={`지표 ${i + 1} 삭제`}
              onClick={() =>
                onChange(indicators.filter((_, index) => index !== i))
              }
            >
              <X size={15} />
            </button>
          </div>
          {line.type !== "column" && line.period > spec.data.length - 1 && (
            <p className="chart-note" role="status">
              {line.period}개 봉부터 표시돼요. 현재 {spec.data.length - 1}
              개예요.
            </p>
          )}
        </div>
      ))}
      <p className="chart-note">
        종가 기준 · 최대 8개 · 모든 라인은 가격 축을 공유해요. 데이터 열의 빈
        셀은 선을 끊어 표시해요.
      </p>
    </section>
  );
}
