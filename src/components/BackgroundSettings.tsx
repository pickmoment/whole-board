import { NumberInput } from "./NumberInput";
import { useState } from "react";
import {
  Check,
  Grid2X2,
  Grip,
  Minus,
  PaintBucket,
  Square,
  RotateCcw,
} from "lucide-react";
import { useOutsideDismiss } from "../hooks/useOutsideDismiss";
import { DEFAULT_BACKGROUND } from "../lib/board-background";
import type { BoardBackground } from "../lib/board-background";
export function BackgroundSettings({
  value,
  onChange,
  onStart,
}: {
  value?: BoardBackground;
  onChange: (b: BoardBackground | undefined, history?: boolean) => void;
  onStart: () => void;
}) {
  const [open, setOpen] = useState(false),
    b = value || DEFAULT_BACKGROUND;
  useOutsideDismiss(open, ".background-control", () => setOpen(false));
  return (
    <div
      className="background-control"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        className="secondary-button background-trigger"
        title="보드 배경 설정"
        aria-label="보드 배경 설정"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <PaintBucket size={15} />
      </button>
      {open && (
        <div
          className="background-menu"
          role="group"
          aria-label="보드 배경 설정"
        >
          <div className="background-heading">
            <strong>보드 배경</strong>
            <button
              title="기본 배경으로 복원"
              aria-label="기본 배경으로 복원"
              onClick={() => onChange(undefined)}
            >
              <RotateCcw size={13} />
            </button>
          </div>
          <div className="background-swatches">
            {[
              ["#f8f9f5", "기본 종이"],
              ["#ffffff", "흰색"],
              ["#fff8e8", "크림"],
              ["#edf3fa", "파란 종이"],
              ["#f4eef8", "보라 종이"],
              ["#202b36", "짙은 회색"],
            ].map(([color, label]) => (
              <button
                key={color}
                title={label}
                aria-label={`${label} 배경`}
                aria-pressed={b.color === color}
                style={{
                  background: color,
                  color: color === "#202b36" ? "white" : "#4a673d",
                }}
                onClick={() =>
                  onChange({
                    ...b,
                    color,
                    patternColor:
                      color === "#202b36"
                        ? "#465361"
                        : b.color === "#202b36"
                          ? DEFAULT_BACKGROUND.patternColor
                          : b.patternColor,
                  })
                }
              >
                {b.color === color && <Check size={13} />}
              </button>
            ))}
            <input
              type="color"
              aria-label="보드 배경색"
              title="사용자 지정 배경색"
              value={b.color}
              onFocus={onStart}
              onChange={(e) => onChange({ ...b, color: e.target.value }, false)}
            />
          </div>
          <div
            className="background-patterns"
            role="group"
            aria-label="배경 패턴"
          >
            {(
              [
                ["dots", "점", Grip],
                ["grid", "격자", Grid2X2],
                ["lines", "가로줄", Minus],
                ["none", "없음", Square],
              ] as const
            ).map(([pattern, label, Icon]) => (
              <button
                key={pattern}
                aria-label={`${label} 패턴`}
                aria-pressed={b.pattern === pattern}
                onClick={() => onChange({ ...b, pattern })}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="background-fields">
            <label>
              패턴 색
              <input
                type="color"
                aria-label="배경 패턴 색상"
                value={b.patternColor}
                disabled={b.pattern === "none"}
                onFocus={onStart}
                onChange={(e) =>
                  onChange({ ...b, patternColor: e.target.value }, false)
                }
              />
            </label>
            <label>
              간격
              <NumberInput
                aria-label="배경 패턴 간격"
                type="number"
                min="12"
                max="96"
                step="4"
                value={b.spacing}
                disabled={b.pattern === "none"}
                onFocus={onStart}
                onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (n >= 12 && n <= 96) onChange({ ...b, spacing: n }, false);
                }}
              />
            </label>
          </div>
          <p>이 보드에 저장되며 발표와 내보내기에도 적용됩니다.</p>
        </div>
      )}
    </div>
  );
}
