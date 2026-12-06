import { shaftMask } from "../lib/arrowheads";
import { ArrowMarker } from "./ArrowMarker";
import { useState, type PointerEventHandler } from "react";
import type { Edge } from "../lib/board-types";
import { edgeDash } from "../lib/edge-style";
import { EdgeLabelEditor } from "./EdgeLabel";
export function EdgePath({
  edge,
  d,
  markerId,
  selected,
  preview,
  opacity,
  onPointerDown,
  labelPosition,
  labelBackground = "#ffffff",
  onLabelChange,
}: {
  edge: Edge;
  d: string;
  markerId: string;
  selected?: boolean;
  preview?: boolean;
  opacity?: number;
  onPointerDown?: PointerEventHandler<SVGElement>;
  labelPosition?: { x: number; y: number };
  labelBackground?: string;
  onLabelChange?: (text: string) => void;
}) {
  const [editingLabel, setEditingLabel] = useState(false);
  const width = edge.strokeWidth ?? 1.5;
  const start = edge.startArrow ?? "none",
    end = edge.endArrow ?? "open";
  const mask = shaftMask(d, start, end, width);
  return (
    <g
      opacity={opacity}
      onDoubleClick={
        onLabelChange
          ? (event) => {
              event.stopPropagation();
              setEditingLabel(true);
            }
          : undefined
      }
    >
      <defs>
        <ArrowMarker
          id={markerId + "-start"}
          type={start}
          color={edge.color}
          width={width}
        />
        <ArrowMarker
          id={markerId + "-end"}
          type={end}
          color={edge.color}
          width={width}
        />
        {mask && (
          <mask
            id={markerId + "-shaft"}
            maskUnits="userSpaceOnUse"
            x={mask.x}
            y={mask.y}
            width={mask.w}
            height={mask.h}
          >
            <rect
              x={mask.x}
              y={mask.y}
              width={mask.w}
              height={mask.h}
              fill="white"
            />
            {mask.points.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={mask.radius} fill="black" />
            ))}
          </mask>
        )}
      </defs>
      {selected && (
        <path
          d={d}
          fill="none"
          stroke="#8dab72"
          strokeWidth={width + 6}
          opacity="0.3"
          pointerEvents="none"
        />
      )}
      <path
        className={preview ? "connection-preview" : "edge-path"}
        data-edge-id={edge.id}
        d={d}
        fill="none"
        stroke={edge.color}
        strokeWidth={width}
        strokeDasharray={edgeDash(edge) ?? (preview ? "4 4" : undefined)}
        strokeLinecap="round"
        mask={mask ? `url(#${markerId}-shaft)` : undefined}
        pointerEvents="none"
      />
      <path
        className={preview ? "connection-preview-heads" : "edge-heads"}
        d={d}
        fill="none"
        stroke="none"
        pointerEvents="none"
        markerStart={start === "none" ? undefined : `url(#${markerId}-start)`}
        markerEnd={end === "none" ? undefined : `url(#${markerId}-end)`}
      />
      {onPointerDown && (
        <path
          className="edge-hit"
          data-edge-id={edge.id}
          d={d}
          fill="none"
          stroke="transparent"
          strokeWidth={Math.max(14, width + 8)}
          onPointerDown={onPointerDown}
        />
      )}
      {labelPosition &&
        (editingLabel && onLabelChange ? (
          <EdgeLabelEditor
            text={edge.text ?? ""}
            {...labelPosition}
            onCommit={onLabelChange}
            onClose={() => setEditingLabel(false)}
          />
        ) : edge.text ? (
          <text
            className="edge-label"
            data-edge-id={edge.id}
            x={labelPosition.x}
            y={labelPosition.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="sans-serif"
            fontSize="14"
            fill={edge.color}
            stroke={labelBackground}
            strokeWidth="6"
            strokeLinejoin="round"
            paintOrder="stroke"
            pointerEvents={onPointerDown ? "auto" : "none"}
            onPointerDown={onPointerDown}
          >
            {edge.text}
          </text>
        ) : null)}
    </g>
  );
}
