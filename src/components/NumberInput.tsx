import { useLayoutEffect, useState } from "react";
import type { ChangeEvent, InputHTMLAttributes } from "react";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue"
> & {
  value: string | number;
};

/** Keep incomplete numeric drafts local; enforce limits only when editing ends. */
export function NumberInput({
  value,
  min,
  max,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  readOnly,
  ...props
}: Props) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const lower = min === undefined ? -Infinity : Number(min);
  const upper = max === undefined ? Infinity : Number(max);
  useLayoutEffect(() => {
    if (!focused || readOnly) setDraft(String(value));
  }, [value, focused, readOnly]);
  return (
    <input
      {...props}
      type="number"
      readOnly={readOnly}
      min={min}
      max={max}
      value={draft}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onChange={(event) => {
        setDraft(event.currentTarget.value);
        const number = event.currentTarget.valueAsNumber;
        if (
          event.currentTarget.value !== "" &&
          Number.isFinite(number) &&
          number >= lower &&
          number <= upper
        )
          onChange?.(event);
      }}
      onBlur={(event) => {
        const input = event.currentTarget;
        const number = input.valueAsNumber;
        if (!readOnly && input.value !== "" && Number.isFinite(number)) {
          const bounded = Math.max(lower, Math.min(upper, number));
          if (bounded !== number && bounded !== Number(value)) {
            input.value = String(bounded);
            // The same input is the target; existing change handlers can read the
            // committed value/valueAsNumber without receiving an empty draft.
            onChange?.(event as unknown as ChangeEvent<HTMLInputElement>);
          }
        }
        setFocused(false);
        setDraft(String(value));
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.key === "Enter" &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}
