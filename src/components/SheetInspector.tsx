import { CandleDateRange } from "./CandleDateRange";
import { readChart, type ChartSpec } from "../lib/chart";

export function SheetInspector({
  text,
  onChange,
}: {
  text: string;
  onChange: (text: string) => void;
}) {
  let sheet: ChartSpec;
  try {
    sheet = readChart(text);
  } catch {
    return null;
  }
  if (sheet.type === "candlestick")
    return (
      <section
        className="inspector-section sheet-inspector"
        aria-label="캔들스틱 표시 기간"
      >
        <CandleDateRange
          spec={sheet}
          onChange={(next) => onChange(JSON.stringify(next))}
        />
      </section>
    );
  if (sheet.type !== "table") return null;
  return (
    <section
      className="inspector-section sheet-inspector"
      aria-label="데이터 시트 속성"
    >
      <div className="inspector-section-heading">
        <span>표시 · 데이터</span>
        <span>
          {sheet.data.length - 1}행 × {sheet.data[0].length}열
        </span>
      </div>
      {sheet.type === "table" && (
        <label className="sheet-inspector-checkbox">
          <input
            type="checkbox"
            aria-label="줄번호 표시"
            checked={sheet.showRowNumbers !== false}
            onChange={(e) =>
              onChange(
                JSON.stringify({ ...sheet, showRowNumbers: e.target.checked }),
              )
            }
          />
          줄번호 표시
        </label>
      )}
    </section>
  );
}
