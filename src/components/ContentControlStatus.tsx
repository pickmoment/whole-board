import { Keyboard, SquareMousePointer } from "lucide-react";

export function ContentControlStatus({
  focused,
  canvas = false,
}: {
  focused: boolean;
  canvas?: boolean;
}) {
  const label = focused ? "키보드 제어 중" : "제어 중";
  const Icon = focused ? Keyboard : SquareMousePointer;
  return (
    <span
      className={`content-control-status${focused && canvas ? " canvas-keyboard-status" : ""}`}
      role="status"
      aria-label={label}
    >
      <Icon size={13} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
