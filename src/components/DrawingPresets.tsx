import { NumberInput } from "./NumberInput";
import { useState } from "react";
import { Check, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { DRAWING_PRESETS } from "../lib/drawing-presets";
import type { DrawingStyle, DrawingPreset } from "../lib/drawing-presets";
import { useOutsideDismiss } from "../hooks/useOutsideDismiss";

export function DrawingPresets({
  style,
  custom,
  onChange,
  onSave,
  onDelete,
}: {
  style: DrawingStyle;
  custom: DrawingPreset[];
  onChange: (s: DrawingStyle) => void;
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  useOutsideDismiss(open, ".drawing-presets", () => setOpen(false));
  return (
    <div
      className="drawing-presets canvas-overlay"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="drawing-preset-row"
        role="toolbar"
        aria-label="펜·패스 프리셋"
      >
        {[...DRAWING_PRESETS, ...custom].map((p) => {
          const active =
            p.color === style.color &&
            p.opacity === style.opacity &&
            p.strokeWidth === style.strokeWidth;
          return (
            <button
              key={p.id}
              className={active ? "chosen" : ""}
              title={`${p.name} · ${p.strokeWidth}px · ${Math.round(p.opacity * 100)}%`}
              aria-label={p.name}
              aria-pressed={active}
              onClick={() => onChange(p)}
            >
              <svg
                width="27"
                height="27"
                viewBox="0 0 32 32"
                aria-hidden="true"
              >
                <path
                  d="M7 24L25 8"
                  stroke={p.color}
                  strokeOpacity={p.opacity}
                  strokeWidth={Math.min(12, p.strokeWidth)}
                  strokeLinecap="round"
                />
              </svg>
              {active && <Check className="preset-check" size={9} />}
            </button>
          );
        })}
        <span className="drawing-width-value">{style.strokeWidth}px</span>
        <button
          aria-label="그리기 스타일 설정"
          title="두께·색상·프리셋 설정"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal size={16} />
        </button>
      </div>
      {open && (
        <div
          className="drawing-style-menu"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <div className="drawing-style-heading">
            <strong>그리기 스타일</strong>
            <button
              aria-label="그리기 설정 닫기"
              onClick={() => setOpen(false)}
            >
              <X size={14} />
            </button>
          </div>
          <label>
            선 두께{" "}
            <NumberInput
              aria-label="그리기 선 두께"
              type="number"
              min="0.5"
              max="64"
              step="0.5"
              value={style.strokeWidth}
              onChange={(e) => {
                const v = e.target.valueAsNumber;
                if (v >= 0.5 && v <= 64) onChange({ ...style, strokeWidth: v });
              }}
            />
            <span>px</span>
          </label>
          <label>
            색상{" "}
            <input
              aria-label="그리기 색상"
              type="color"
              value={style.color}
              onChange={(e) => onChange({ ...style, color: e.target.value })}
            />
          </label>
          <label>
            불투명도{" "}
            <input
              aria-label="그리기 불투명도"
              type="range"
              min="0"
              max="100"
              value={Math.round(style.opacity * 100)}
              onChange={(e) =>
                onChange({ ...style, opacity: Number(e.target.value) / 100 })
              }
            />
            <output>{Math.round(style.opacity * 100)}%</output>
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSave(name.trim() || `내 프리셋 ${custom.length + 1}`);
              setName("");
            }}
          >
            <input
              aria-label="프리셋 이름"
              placeholder="프리셋 이름"
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              title="프리셋 저장"
              aria-label="프리셋 저장"
              disabled={custom.length >= 16}
            >
              <Plus size={15} />
            </button>
          </form>
          {custom.map((p) => (
            <div className="custom-preset" key={p.id}>
              <span>{p.name}</span>
              <button
                aria-label={`${p.name} 삭제`}
                onClick={() => onDelete(p.id)}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <p>
            펜과 패스에 함께 적용됩니다. 사용자 프리셋은 이 브라우저에
            저장됩니다.
          </p>
        </div>
      )}
    </div>
  );
}
