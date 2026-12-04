/** Physical keys keep board shortcuts stable across English and Korean input. */
export function shortcutKey(
  event: Pick<KeyboardEvent, "code" | "key" | "shiftKey">,
) {
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(event.code))
    return event.shiftKey ? event.key : event.code.slice(5);
  if (event.code === "Space") return " ";
  if (event.code === "Slash") return event.shiftKey ? "?" : "/";
  if (event.code === "Equal") return event.shiftKey ? "+" : "=";
  if (event.code === "Minus") return event.shiftKey ? "_" : "-";
  return event.key;
}
