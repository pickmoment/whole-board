import { CandleDateRange } from "./CandleDateRange";
import { CANDLE_EXAMPLE } from "../lib/chart-examples";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import {
  CHART_TYPES,
  DEFAULT_CHART,
  MAX_CHART_COLUMNS,
  MAX_CHART_ROWS,
  chartError,
  parseChartSheet,
  readChart,
  sheetText,
  type ChartSpec,
  type ChartType,
} from "../lib/chart";
import { DataChart } from "./DataChart";
import { CandleIndicatorSettings } from "./CandleIndicatorSettings";

export function ChartEditor({
  text,
  background = "#ffffff",
  ink,
  fontSize,
  fontFamily,
  lineHeight,
  onApply,
  onClose,
}: {
  text?: string;
  background?: string;
  ink?: string;
  fontSize?: number;
  fontFamily?: string;
  lineHeight?: number;
  onApply: (text: string) => void;
  onClose: () => void;
}) {
  const [spec, setSpec] = useState<ChartSpec>(() => {
    try {
      return text
        ? readChart(text)
        : { ...structuredClone(DEFAULT_CHART), type: "table" };
    } catch {
      return structuredClone(DEFAULT_CHART);
    }
  });
  const [mode, setMode] = useState<"sheet" | "paste">("sheet");
  const [source, setSource] = useState(() => sheetText(spec.data));
  const [inputError, setInputError] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const error = useMemo(() => chartError(spec), [spec]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => {
      previous?.focus();
    };
  }, []);
  const change = (patch: Partial<ChartSpec>) =>
    setSpec((s) => ({ ...s, ...patch }));
  const setData = (data: string[][]) => {
    setSpec((s) => ({
      ...s,
      data,
      x: Math.min(s.x, data[0].length - 1),
      series: s.series.filter((i) => i < data[0].length).length
        ? s.series.filter((i) => i < data[0].length)
        : [Math.min(1, data[0].length - 1)],
    }));
    setSource(sheetText(data));
    setInputError("");
  };
  const paste = (raw: string, row = 0, col = 0) => {
    try {
      const incoming = parseChartSheet(raw);
      if (row === 0 && col === 0) {
        setData(incoming);
        return;
      }
      const h = Math.max(spec.data.length, row + incoming.length),
        w = Math.max(spec.data[0].length, col + incoming[0].length);
      if (h > MAX_CHART_ROWS + 1 || w > MAX_CHART_COLUMNS)
        throw Error("최대 1,000행, 30열까지 붙여넣을 수 있어요.");
      const data = Array.from({ length: h }, (_, r) =>
        Array.from({ length: w }, (_, c) => spec.data[r]?.[c] ?? ""),
      );
      incoming.forEach((line, r) =>
        line.forEach((v, c) => {
          data[row + r][col + c] = v;
        }),
      );
      setData(data);
    } catch (e) {
      setInputError(e instanceof Error ? e.message : "데이터를 확인해 주세요.");
    }
  };
  const apply = () => {
    if (!error && !inputError) onApply(JSON.stringify(spec));
  };
  const columnSelect = (
    label: string,
    key: "x" | "open" | "high" | "low" | "close",
  ) => (
    <label className="chart-field" key={key}>
      <span>{label}</span>
      <select
        aria-label={label}
        value={spec[key]}
        onChange={(e) => change({ [key]: Number(e.target.value) })}
      >
        {spec[key] >= spec.data[0].length && (
          <option value={spec[key]}>열을 선택하세요</option>
        )}
        {spec.data[0].map((name, i) => (
          <option key={i} value={i}>
            {name || `열 ${i + 1}`} ({i + 1})
          </option>
        ))}
      </select>
    </label>
  );
  const single = ["pie", "donut", "histogram", "scatter"].includes(spec.type);
  return (
    <div className="modal-backdrop chart-backdrop" onClick={onClose}>
      <div
        className="chart-dialog"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="데이터 시트 편집"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            apply();
          }
          if (e.key === "Tab") {
            const elements = [
              ...dialog.current!.querySelectorAll<HTMLElement>(
                "button:not(:disabled),input,textarea,select",
              ),
            ].filter((el) => el.getClientRects().length);
            const first = elements[0],
              last = elements.at(-1);
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="panel-header">
          <div>
            <h2>{text ? "데이터 시트 편집" : "데이터 시트 만들기"}</h2>
            <p>엑셀·구글시트에서 복사한 범위를 그대로 붙여넣으세요.</p>
          </div>
          <button
            className="icon-button"
            aria-label="데이터 시트 편집 닫기"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="chart-editor-body">
          <div className="chart-settings">
            <label className="chart-field">
              <span>시트 제목</span>
              <input
                aria-label="시트 제목"
                value={spec.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <label className="chart-field">
              <span>표시 유형</span>
              <select
                aria-label="표시 유형"
                value={spec.type}
                onChange={(e) => {
                  const type = e.target.value as ChartType;
                  change({
                    type,
                    lastChartType:
                      type === "table"
                        ? spec.type === "table"
                          ? spec.lastChartType
                          : spec.type
                        : type,
                    series: ["pie", "donut", "histogram", "scatter"].includes(
                      type,
                    )
                      ? spec.series.slice(0, 1)
                      : spec.series,
                  });
                }}
              >
                {Object.entries(CHART_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {spec.type === "table" && (
              <label className="chart-legend-toggle">
                <input
                  type="checkbox"
                  aria-label="줄번호 표시"
                  checked={spec.showRowNumbers !== false}
                  onChange={(e) => change({ showRowNumbers: e.target.checked })}
                />
                줄번호 표시
              </label>
            )}
            {spec.type !== "table" && (
              <label className="chart-legend-toggle">
                <input
                  type="checkbox"
                  aria-label="범례 표시"
                  checked={spec.showLegend !== false}
                  onChange={(e) => change({ showLegend: e.target.checked })}
                />
                범례 표시
              </label>
            )}
            {!["histogram", "box", "table"].includes(spec.type) &&
              columnSelect(
                spec.type === "candlestick" ? "날짜 열" : "가로축·항목 열",
                "x",
              )}
            {spec.type === "candlestick" && (
              <CandleDateRange spec={spec} onChange={setSpec} immediate />
            )}
            {spec.type === "candlestick" ? (
              <div className="chart-ohlc">
                {columnSelect("시가 열", "open")}
                {columnSelect("고가 열", "high")}
                {columnSelect("저가 열", "low")}
                {columnSelect("종가 열", "close")}
              </div>
            ) : spec.type !== "table" ? (
              <fieldset className="chart-series">
                <legend>
                  {single ? "값 열 선택" : "값 열 선택 (여러 개 가능)"}
                </legend>
                {spec.data[0].map((name, i) => (
                  <label key={i}>
                    <input
                      type={single ? "radio" : "checkbox"}
                      name="chart-series"
                      aria-label={`값 열 ${name || i + 1}`}
                      checked={spec.series.includes(i)}
                      onChange={(e) =>
                        change({
                          series: single
                            ? [i]
                            : e.target.checked
                              ? [...spec.series, i]
                              : spec.series.filter((n) => n !== i),
                        })
                      }
                    />
                    {name || `열 ${i + 1}`}
                  </label>
                ))}
              </fieldset>
            ) : null}
            {spec.type === "candlestick" && (
              <label className="chart-field">
                <span>거래량 열</span>
                <select
                  aria-label="거래량 열"
                  value={spec.volume ?? ""}
                  onChange={(e) =>
                    change({
                      volume:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                >
                  <option value="">표시 안 함</option>
                  {spec.volume !== undefined &&
                    (spec.volume >= spec.data[0].length ||
                      [
                        spec.x,
                        spec.open,
                        spec.high,
                        spec.low,
                        spec.close,
                      ].includes(spec.volume)) && (
                      <option value={spec.volume}>열을 다시 선택하세요</option>
                    )}
                  {spec.data[0].map(
                    (name, col) =>
                      ![
                        spec.x,
                        spec.open,
                        spec.high,
                        spec.low,
                        spec.close,
                      ].includes(col) && (
                        <option key={col} value={col}>
                          {name || `열 ${col + 1}`}
                        </option>
                      ),
                  )}
                </select>
                <span className="chart-note">
                  별도 거래량 막대 · 빈 셀은 표시하지 않아요.
                </span>
              </label>
            )}
            {spec.type === "candlestick" && (
              <CandleIndicatorSettings
                spec={spec}
                onChange={(indicators) => change({ indicators })}
              />
            )}
            <p className="chart-note">
              {spec.type === "table"
                ? "표의 셀은 보드에서도 바로 수정할 수 있어요. 숫자·텍스트·빈 셀을 그대로 표시해요."
                : spec.type === "candlestick"
                  ? "시가·고가·저가·종가를 숫자로 입력하세요. 상승은 빨강, 하락은 파랑으로 표시해요."
                  : spec.type === "box"
                    ? "각 값 열을 하나의 집단으로 비교해요. 상자: Q1–Q3, 수염: 1.5×IQR 내 관측값, 점: 이상치."
                    : spec.type === "histogram"
                      ? "선택한 값 열의 빈도를 자동 구간으로 나눠 표시해요."
                      : spec.type === "scatter"
                        ? "가로축과 값 열 모두 숫자를 입력하세요."
                        : "첫 행은 머리글이에요. 숫자에 포함된 천 단위 쉼표도 읽을 수 있어요."}
            </p>
            <div className="chart-examples">
              <span>예제 데이터로 바꾸기</span>
              <button
                onClick={() => {
                  setSpec(structuredClone(DEFAULT_CHART));
                  setSource(sheetText(DEFAULT_CHART.data));
                  setInputError("");
                }}
              >
                월별 실적
              </button>
              <button
                title="가상 주가 90거래일 · 거래량 · SMA 5/20/60 · EMA 12 · 볼린저밴드"
                onClick={() => {
                  const next = structuredClone(CANDLE_EXAMPLE);
                  setSpec(next);
                  setSource(sheetText(next.data));
                  setInputError("");
                }}
              >
                캔들스틱 예제
              </button>
            </div>
          </div>
          <div className="chart-workspace">
            <div
              className="chart-live-preview"
              aria-label="차트 미리보기"
              style={{ background, fontFamily }}
            >
              <DataChart
                spec={spec}
                ink={ink}
                fontSize={fontSize}
                lineHeight={lineHeight}
              />
            </div>
            <div className="chart-sheet-heading">
              <div role="tablist" aria-label="시트 데이터 입력 방식">
                <button
                  role="tab"
                  aria-selected={mode === "sheet"}
                  onClick={() => setMode("sheet")}
                >
                  데이터 시트
                </button>
                <button
                  role="tab"
                  aria-selected={mode === "paste"}
                  onClick={() => {
                    setMode("paste");
                  }}
                >
                  텍스트 붙여넣기
                </button>
              </div>
              <span>
                {spec.data.length - 1}행 × {spec.data[0].length}열
              </span>
            </div>
            {mode === "paste" ? (
              <div className="chart-paste">
                <textarea
                  aria-label="시트 데이터 붙여넣기"
                  placeholder="머리글을 포함한 범위를 붙여넣으세요 (탭 또는 CSV)"
                  spellCheck={false}
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setInputError("붙여넣은 내용을 시트에 반영해 주세요.");
                  }}
                />
                <button
                  className="secondary-button"
                  onClick={() => paste(source)}
                >
                  시트에 반영
                </button>
              </div>
            ) : (
              <div className="chart-sheet-scroll">
                <table className="chart-sheet" aria-label="시트 데이터 시트">
                  <tbody>
                    {spec.data.map((row, r) => (
                      <tr key={r}>
                        <th scope="row">{r === 0 ? "제목" : r}</th>
                        {row.map((cell, col) => (
                          <td key={col}>
                            <input
                              aria-label={`${r + 1}행 ${col + 1}열`}
                              value={cell}
                              onChange={(e) => {
                                const data = spec.data.map((line) => [...line]);
                                data[r][col] = e.target.value;
                                setData(data);
                              }}
                              onPaste={(e) => {
                                const raw =
                                  e.clipboardData.getData("text/plain");
                                if (/[\t\n\r]/.test(raw)) {
                                  e.preventDefault();
                                  paste(raw, r, col);
                                }
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="chart-sheet-actions">
              <button
                disabled={spec.data.length >= MAX_CHART_ROWS + 1}
                onClick={() =>
                  setData([...spec.data, spec.data[0].map(() => "")])
                }
              >
                <Plus size={13} />행 추가
              </button>
              <button
                disabled={spec.data[0].length >= MAX_CHART_COLUMNS}
                onClick={() =>
                  setData(
                    spec.data.map((r, i) => [
                      ...r,
                      i === 0 ? `열 ${r.length + 1}` : "",
                    ]),
                  )
                }
              >
                <Plus size={13} />열 추가
              </button>
              <button
                disabled={spec.data.length <= 2}
                onClick={() => setData(spec.data.slice(0, -1))}
              >
                마지막 행 삭제
              </button>
              <button
                disabled={spec.data[0].length <= 1}
                onClick={() =>
                  setData(spec.data.map((row) => row.slice(0, -1)))
                }
              >
                마지막 열 삭제
              </button>
              <span>첫 셀에 범위를 붙여넣으면 시트 전체를 교체해요.</span>
            </div>
            {(inputError || error) && (
              <p className="chart-validation" role="alert">
                {inputError || error}
              </p>
            )}
          </div>
        </div>
        <div className="item-content-footer">
          <span className="chart-note">
            최대 1,000행 · 30열 · 적용 시 보드에 저장됩니다.
          </span>
          <div>
            <button className="secondary-button" onClick={onClose}>
              취소
            </button>
            <button
              className="primary-button"
              disabled={!!error || !!inputError}
              onClick={apply}
            >
              <Check size={16} />
              {text ? "시트 적용" : "시트 추가"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
