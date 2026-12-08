import { ChevronRight } from "lucide-react";
import type { BoardScene } from "../lib/board-types";

export function PresentationControls({
  scenes,
  index,
  onSceneChange,
}: {
  scenes: BoardScene[];
  index: number;
  onSceneChange: (index: number) => void;
}) {
  const scene = scenes[index];
  if (!scene) return null;
  return (
    <div
      className="presentation-navigation canvas-overlay"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        aria-label="이전 장면"
        data-tooltip="이전 장면 (←)"
        disabled={index === 0}
        onClick={() => onSceneChange(index - 1)}
      >
        <ChevronRight className="previous-scene-icon" size={18} />
      </button>
      <div>
        <span className="scene-counter">
          {index + 1} / {scenes.length}
        </span>
        <strong>{scene.title}</strong>
      </div>
      <button
        aria-label="다음 장면"
        data-tooltip="다음 장면 (→ · Space)"
        disabled={index === scenes.length - 1}
        onClick={() => onSceneChange(index + 1)}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
