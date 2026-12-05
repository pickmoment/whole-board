import { useEffect, useMemo, useState } from "react";
import type { ChartSpec } from "../lib/chart";
import {
  candleDateRangeError,
  candleVisibleIndices,
  chartDate,
} from "../lib/chart-date-range";

export function CandleDateRange({
  spec,
  onChange,
  immediate = false,
}: {
  spec: ChartSpec;
  onChange: (spec: ChartSpec) => void;
  immediate?: boolean;
}) {
  const [from, setFrom] = useState(spec.dateRange?.from ?? "");
  const [to, setTo] = useState(spec.dateRange?.to ?? "");
  const first = spec.data[1]?.[spec.x],
    last = spec.data.at(-1)?.[spec.x];
  useEffect(() => {
    setFrom(spec.dateRange?.from ?? "");
    setTo(spec.dateRange?.to ?? "");
  }, [spec.dateRange?.from, spec.dateRange?.to, spec.x, first, last]);
  const next: ChartSpec = {
    ...spec,
    dateRange:
      from || to ? { from: from || undefined, to: to || undefined } : undefined,
  };
  const error = candleDateRangeError(next);
  const dates = useMemo(
    () =>
      spec.data
        .slice(1)
        .map((row) => chartDate(row[spec.x] ?? ""))
        .filter((value): value is string => value !== null)
        .sort(),
    [spec.data, spec.x],
  );
  const changed =
    from !== (spec.dateRange?.from ?? "") || to !== (spec.dateRange?.to ?? "");
  return (
    <fieldset className="candle-date-range">
      <legend>표시 날짜 구간</legend>
      <div className="candle-date-fields">
        <label>
          <span>시작일</span>
          <input
            type="date"
            aria-label="표시 시작일"
            value={from}
            onChange={(e) => {
              const value = e.target.value;
              setFrom(value);
              if (immediate)
                onChange({
                  ...spec,
                  dateRange:
                    value || to
                      ? { from: value || undefined, to: to || undefined }
                      : undefined,
                });
            }}
          />
        </label>
        <label>
          <span>종료일</span>
          <input
            type="date"
            aria-label="표시 종료일"
            value={to}
            onChange={(e) => {
              const value = e.target.value;
              setTo(value);
              if (immediate)
                onChange({
                  ...spec,
                  dateRange:
                    from || value
                      ? { from: from || undefined, to: value || undefined }
                      : undefined,
                });
            }}
          />
        </label>
      </div>
      <p className="candle-date-help">
        {dates.length
          ? `원본 ${dates[0]} ~ ${dates.at(-1)}`
          : "기간을 설정하려면 날짜 열에 연·월·일을 입력해 주세요."}
      </p>
      <p className="candle-date-help">
        {error
          ? ""
          : `${candleVisibleIndices(next).length} / ${spec.data.length - 1}개 봉 · 양 끝 날짜 포함`}
      </p>
      {error && (
        <p className="candle-date-error" role="alert">
          {error}
        </p>
      )}
      <div className="candle-date-actions">
        {!immediate && (
          <button
            type="button"
            disabled={!changed || !!error}
            onClick={() => onChange(next)}
          >
            기간 적용
          </button>
        )}
        <button
          type="button"
          disabled={!from && !to && !spec.dateRange}
          onClick={() => {
            setFrom("");
            setTo("");
            if (spec.dateRange) onChange({ ...spec, dateRange: undefined });
          }}
        >
          전체 기간
        </button>
      </div>
      <p className="candle-date-help">
        비워 둔 쪽은 제한하지 않아요. 지표는 원본 전체에서 계산해요.
      </p>
    </fieldset>
  );
}
