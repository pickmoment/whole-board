import type { PointerEvent } from "react";
import type { PathAnchor, Point } from "../lib/vector-path";
export type PathPart = "anchor" | "in" | "out";
export function PathHandles({
  points,
  zoom,
  toWorld,
  onDown,
  onSmooth,
  onClose,
  draft = false,
}: {
  points: PathAnchor[];
  zoom: number;
  toWorld: (p: Point) => Point;
  onDown?: (event: PointerEvent, index: number, part: PathPart) => void;
  onSmooth?: (index: number) => void;
  onClose?: () => void;
  draft?: boolean;
}) {
  return (
    <div className={"path-handles " + (draft ? "is-draft" : "")}>
      <svg width="1" height="1" className="path-control-lines">
        {points.flatMap((p, index) =>
          (["in", "out"] as const).flatMap((part) => {
            const c = p[part];
            if (!c) return [];
            const a = toWorld(p),
              b = toWorld(c);
            return (
              <line
                key={index + part}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#a4b796"
                strokeWidth={1 / zoom}
              />
            );
          }),
        )}
      </svg>
      {points.map((p, index) => {
        const a = toWorld(p);
        return (
          <div key={index}>
            <button
              className="path-anchor"
              aria-label={
                draft && index === 0 ? "패스 닫기" : `앵커 ${index + 1}`
              }
              title={
                draft && index === 0
                  ? "첫 점을 눌러 패스 닫기"
                  : "드래그로 이동 · 더블클릭으로 곡선 제어점"
              }
              style={{ left: a.x, top: a.y, width: 9 / zoom, height: 9 / zoom }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (draft) {
                  if (index === 0) onClose?.();
                } else onDown?.(e, index, "anchor");
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onSmooth?.(index);
              }}
            />
            {(["in", "out"] as const).map((part) => {
              const c = p[part];
              if (!c) return null;
              const b = toWorld(c);
              return (
                <button
                  key={part}
                  className="path-control"
                  aria-label={`제어점 ${index + 1} ${part}`}
                  style={{
                    left: b.x,
                    top: b.y,
                    width: 8 / zoom,
                    height: 8 / zoom,
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onDown?.(e, index, part);
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
