import { ChevronRight, Expand, Minimize } from "lucide-react";
import type { BoardScene } from "../lib/board-types";

export function PresentationControls({
  scenes,
  index,
  onSceneChange,
  fullscreen,
  onToggleFullscreen,
}: {
  scenes: BoardScene[];
  index: number;
  onSceneChange: (index: number) => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const scene = scenes[index];
  if (!scene) return null;
  return (
    <>
      <div
        className="canvas-top-right canvas-overlay"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <button
          aria-label={fullscreen ? "전체 화면 나가기" : "전체 화면 보기"}
          data-tooltip={fullscreen ? "전체 화면 나가기" : "전체 화면 보기"}
          aria-pressed={fullscreen}
          onClick={onToggleFullscreen}
        >
          {fullscreen ? <Minimize size={15} /> : <Expand size={15} />}
        </button>
      </div>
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
    </>
  );
}
