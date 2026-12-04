import { arrowGeometry, arrowMetrics, type ArrowHead } from "../lib/arrowheads";
export function ArrowMarker({
  id,
  type,
  color,
  width,
}: {
  id: string;
  type: ArrowHead;
  color: string;
  width: number;
}) {
  if (type === "none") return null;
  const shape = arrowGeometry[type];
  const metrics = arrowMetrics(width);
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX={shape.refX}
      refY="5"
      markerWidth={metrics.size}
      markerHeight={metrics.size}
      markerUnits="userSpaceOnUse"
      orient="auto-start-reverse"
    >
      <path
        d={shape.d}
        fill={shape.filled ? color : "none"}
        stroke={shape.filled ? "none" : color}
        strokeWidth={metrics.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </marker>
  );
}
