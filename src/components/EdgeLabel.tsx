import { useRef, useState } from "react";

export function EdgeLabelEditor({
  text,
  x,
  y,
  onCommit,
  onClose,
}: {
  text: string;
  x: number;
  y: number;
  onCommit: (text: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(text);
  const finished = useRef(false);
  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    if (save && draft !== text) onCommit(draft);
    onClose();
  };
  return (
    <foreignObject
      x={x - 120}
      y={y - 18}
      width="240"
      height="36"
      className="edge-label-editor canvas-overlay"
    >
      <input
        autoFocus
        aria-label="연결선 텍스트 편집"
        maxLength={500}
        value={draft}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => finish(true)}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" || event.key === "Escape") {
            event.preventDefault();
            finish(event.key === "Enter");
          }
        }}
      />
    </foreignObject>
  );
}
