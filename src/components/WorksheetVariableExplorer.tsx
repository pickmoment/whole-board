import type { WorksheetVariable } from "../lib/math-worksheet";

export function WorksheetVariableExplorer({
  row,
  index,
  onChange,
}: {
  row: WorksheetVariable;
  index: number;
  onChange: (value: Partial<WorksheetVariable>) => void;
}) {
  const numeric = row.value.trim() !== "" && Number.isFinite(Number(row.value));
  const range = row.range;
  const valid =
    range &&
    Number.isFinite(range.min) &&
    Number.isFinite(range.max) &&
    range.min < range.max &&
    Number.isFinite(range.step) &&
    range.step > 0;
  return (
    <div className="worksheet-variable-explorer">
      <button
        type="button"
        aria-expanded={!!range}
        disabled={!numeric && !range}
        onClick={() =>
          onChange({
            range: range
              ? undefined
              : {
                  min: Math.min(0, Number(row.value) * 2),
                  max: Math.max(10, Number(row.value) * 2),
                  step: 1,
                },
          })
        }
      >
        {range ? "탐구 슬라이더 끄기" : "탐구 슬라이더 켜기"}
      </button>
      {range && (
        <>
          <div className="worksheet-graph-fields">
            {(["min", "max", "step"] as const).map((key) => (
              <label key={key}>
                {{ min: "최솟값", max: "최댓값", step: "간격" }[key]}
                <input
                  type="number"
                  step="any"
                  aria-label={`변수 ${index + 1} 탐구 ${{ min: "최솟값", max: "최댓값", step: "간격" }[key]}`}
                  value={Number.isFinite(range[key]) ? range[key] : ""}
                  onChange={(e) =>
                    onChange({
                      range: { ...range, [key]: e.target.valueAsNumber },
                    })
                  }
                />
              </label>
            ))}
          </div>
          {valid && numeric ? (
            <label className="worksheet-slider-label">
              {row.name} = {row.value}
              {row.unit ? ` ${row.unit}` : ""}
              <input
                type="range"
                aria-label={`변수 ${index + 1} 값 탐구`}
                min={range.min}
                max={range.max}
                step={range.step}
                value={Math.max(
                  range.min,
                  Math.min(range.max, Number(row.value)),
                )}
                onChange={(e) => onChange({ value: e.target.value })}
              />
            </label>
          ) : (
            <small>
              숫자 값과 올바른 범위를 입력하면 슬라이더로 탐구할 수 있어요.
            </small>
          )}
        </>
      )}
    </div>
  );
}
