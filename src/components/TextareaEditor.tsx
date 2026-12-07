import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithRef,
} from "react";
import { indentText, newlineWithIndent } from "../lib/text-indentation";
import { revealTextareaCaret } from "../lib/textarea-caret";

type Props = Omit<ComponentPropsWithRef<"textarea">, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
};

/** Shared plain-text editing without taking over shortcuts in specialized editors. */
export function TextareaEditor({
  value,
  onValueChange,
  onKeyDown,
  ...props
}: Props) {
  const revealFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(revealFrame.current), []);
  const pending = useRef<{
    element: HTMLTextAreaElement;
    start: number;
    end: number;
    direction: "forward" | "backward" | "none";
  } | null>(null);
  useLayoutEffect(() => {
    const selection = pending.current;
    if (selection && document.activeElement === selection.element)
      selection.element.setSelectionRange(
        selection.start,
        selection.end,
        selection.direction,
      );
    pending.current = null;
  });
  return (
    <textarea
      {...props}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229 ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          props.readOnly ||
          props.disabled
        )
          return;
        if (event.key !== "Tab" && event.key !== "Enter") return;
        const element = event.currentTarget;
        const next =
          event.key === "Tab"
            ? indentText(
                element.value,
                element.selectionStart,
                element.selectionEnd,
                event.shiftKey,
              )
            : newlineWithIndent(
                element.value,
                element.selectionStart,
                element.selectionEnd,
              );
        event.preventDefault();
        event.stopPropagation();
        const direction = element.selectionDirection;
        if (next.text !== element.value) {
          // Replace only the changed span so native undo remains available.
          let first = 0,
            beforeEnd = element.value.length,
            afterEnd = next.text.length;
          while (
            first < beforeEnd &&
            first < afterEnd &&
            element.value[first] === next.text[first]
          )
            first++;
          while (
            beforeEnd > first &&
            afterEnd > first &&
            element.value[beforeEnd - 1] === next.text[afterEnd - 1]
          ) {
            beforeEnd--;
            afterEnd--;
          }
          element.setSelectionRange(first, beforeEnd);
          const inserted = next.text.slice(first, afterEnd);
          if (!document.execCommand("insertText", false, inserted))
            onValueChange(next.text);
        }
        element.setSelectionRange(next.start, next.end, direction);
        pending.current = {
          element,
          start: next.start,
          end: next.end,
          direction,
        };
        cancelAnimationFrame(revealFrame.current);
        revealFrame.current = requestAnimationFrame(() =>
          revealTextareaCaret(element),
        );
      }}
    />
  );
}
