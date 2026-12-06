import type { CSSProperties, ReactNode } from "react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { backgroundStyle } from "../lib/board-background";
import {
  createBoardIndex,
  edgeZIndex,
  isItemVisible,
  layerOpacity,
  orderedLayerItems,
} from "../lib/board-layers";
import { boardItemStyle, edgeGeometry } from "../lib/board-rendering";
import type { BoardScene, Doc, Item } from "../lib/board-types";
import { itemBounds } from "../lib/selection-geometry";
import { EdgePath } from "./EdgePath";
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
  const docIndex = useMemo(() => createBoardIndex(doc), [doc]);
  const scale = Math.min(size.w / scene.w, size.h / scene.h),
    nodes = orderedLayerItems(doc, docIndex).filter((n) => {
      const b = itemBounds(n);
      return (
        isItemVisible(doc, n, docIndex) &&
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
            const a = docIndex.nodesById.get(e.from),
              b = docIndex.nodesById.get(e.to);
            if (
              !a ||
              !b ||
              !isItemVisible(doc, a, docIndex) ||
              !isItemVisible(doc, b, docIndex)
            )
              return null;
            const { path, label } = edgeGeometry(e, a, b, scene);
            return (
              <svg
                className="edges"
                width="1"
                height="1"
                key={e.id}
                style={{ zIndex: edgeZIndex(doc, a, b, docIndex) }}
              >
                <EdgePath
                  edge={e}
                  labelPosition={label}
                  labelBackground={doc.background?.color}
                  opacity={Math.min(
                    layerOpacity(doc, a, docIndex),
                    layerOpacity(doc, b, docIndex),
                  )}
                  markerId={`${marker}-${e.id}`}
                  d={path}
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
                  ...boardItemStyle(doc, n, scene, docIndex),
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
