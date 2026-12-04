import {
  itemZIndex,
  edgeZIndex,
  isItemVisible,
  layerOpacity,
  orderedLayerItems,
} from "../lib/board-layers";
import { EdgePath } from "./EdgePath";
import { useEffect, useLayoutEffect, useRef, useState, useId } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { BoardScene, Doc, Item } from "../lib/board-types";
import { backgroundStyle } from "../lib/board-background";
import {
  connectionPoint,
  itemBounds,
  itemRotation,
} from "../lib/selection-geometry";
import { fontFamily } from "../lib/fonts";
import {
  paintColor,
  textBackgroundColor,
  textBackgroundInk,
} from "../lib/colors";
export function SceneThumbnail({
  scene,
  doc,
  index,
  onPreview,
  renderNode,
  label,
}: {
  scene: BoardScene;
  doc: Doc;
  index: number;
  label?: string;
  onPreview: () => void;
  renderNode: (n: Item) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null),
    marker = useId().replace(/:/g, "");
  const [size, setSize] = useState({ w: 280, h: 150 }),
    [visible, setVisible] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current!;
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[0].isIntersecting),
      { rootMargin: "100px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(size.w / scene.w, size.h / scene.h),
    nodes = orderedLayerItems(doc).filter((n) => {
      const b = itemBounds(n);
      return (
        isItemVisible(doc, n) &&
        b.x < scene.x + scene.w &&
        b.x + b.w > scene.x &&
        b.y < scene.y + scene.h &&
        b.y + b.h > scene.y
      );
    });
  return (
    <div
      ref={ref}
      className="journey-thumbnail"
      role="button"
      tabIndex={0}
      aria-label={label || `${index + 1}번 장면 미리보기`}
      style={{ aspectRatio: `${scene.w}/${scene.h}` }}
      onClick={onPreview}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onPreview();
        }
      }}
    >
      {visible && (
        <div
          className="journey-scene-surface canvas-snapshot"
          inert
          style={{
            ...backgroundStyle(doc.background, {
              x: -scene.x,
              y: -scene.y,
              zoom: 1,
            }),
            width: scene.w,
            height: scene.h,
            transform: `translate(${(size.w - scene.w * scale) / 2}px,${(size.h - scene.h * scale) / 2}px) scale(${scale})`,
          }}
        >
          <svg className="edges" width="1" height="1">
            <defs>
              <marker
                id={marker}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M0 0L10 5L0 10" fill="none" stroke="#82907f" />
              </marker>
            </defs>
          </svg>
          {doc.edges.map((e) => {
            const a = doc.nodes.find((n) => n.id === e.from),
              b = doc.nodes.find((n) => n.id === e.to);
            if (!a || !b || !isItemVisible(doc, a) || !isItemVisible(doc, b))
              return null;
            const right = b.x + b.w / 2 >= a.x + a.w / 2,
              start = connectionPoint(a, e.fromPort ?? right),
              end = connectionPoint(b, e.toPort ?? !right),
              length = Math.max(
                45,
                Math.hypot(end.x - start.x, end.y - start.y) / 2,
              );
            return (
              <svg
                className="edges"
                width="1"
                height="1"
                key={e.id}
                style={{ zIndex: edgeZIndex(doc, a, b) }}
              >
                <EdgePath
                  edge={e}
                  opacity={Math.min(layerOpacity(doc, a), layerOpacity(doc, b))}
                  markerId={`${marker}-${e.id}`}
                  d={`M${start.x - scene.x} ${start.y - scene.y} C${start.x + start.dx * length - scene.x} ${start.y + start.dy * length - scene.y},${end.x + end.dx * length - scene.x} ${end.y + end.dy * length - scene.y},${end.x - scene.x} ${end.y - scene.y}`}
                />
              </svg>
            );
          })}
          {nodes.map((n) => (
            <div
              key={n.id}
              className={`board-node node-${n.type}`}
              data-auto-fit={n.autoFit}
              style={
                {
                  opacity: layerOpacity(doc, n),
                  left: n.x - scene.x,
                  top: n.y - scene.y,
                  width: n.w / (n.scale ?? 1),
                  height: n.h / (n.scale ?? 1),
                  transform: `translate(${n.w / 2}px,${n.h / 2}px) rotate(${itemRotation(n)}deg) translate(${-n.w / 2}px,${-n.h / 2}px) scale(${n.scale ?? 1})`,
                  transformOrigin: "0 0",
                  background:
                    n.type === "text"
                      ? textBackgroundColor(n)
                      : ["pen", "path", "diamond", "image", "mindmap"].includes(
                            n.type,
                          )
                        ? "transparent"
                        : paintColor(n.color, n.opacity),
                  "--node-color": paintColor(n.color, n.opacity),
                  "--item-font": fontFamily(n.font || doc.font),
                  "--item-font-size": `${n.fontSize ?? doc.fontSize ?? 16}px`,
                  "--item-line-height": n.lineHeight ?? doc.lineHeight ?? 1.8,
                  "--item-text-align": n.textAlign,
                  "--item-vertical-align":
                    n.verticalAlign === "top"
                      ? "flex-start"
                      : n.verticalAlign === "bottom"
                        ? "flex-end"
                        : n.verticalAlign === "middle"
                          ? "center"
                          : undefined,
                  fontFamily: fontFamily(n.font || doc.font),
                  color:
                    n.type === "text"
                      ? textBackgroundInk(n, doc.background?.color)
                      : n.color === "#243e35" && (n.opacity ?? 1) > 0.6
                        ? "#fff"
                        : undefined,
                  zIndex: itemZIndex(doc, n),
                } as CSSProperties
              }
            >
              {renderNode(n)}
            </div>
          ))}
        </div>
      )}
      <span className="journey-scene-number">{index + 1}</span>
    </div>
  );
}
