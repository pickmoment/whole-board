import { useId, type PointerEvent } from "react";
import type { WorksheetGraph as GraphConfig } from "../lib/math-worksheet";
import {
  graphTicks,
  type WorksheetGraphValue,
  type GraphPoint,
} from "../lib/math-worksheet-graph";
import { MathNotation } from "./MathNotation";

const label = (n: number) => Number(n.toPrecision(4)).toString();
export function WorksheetGraph({
  graph,
  value,
  label: controlLabel = "그래프",
  onPointChange,
  onInteractionStart,
}: {
  graph: GraphConfig;
  value: WorksheetGraphValue;
  label?: string;
  onPointChange?: (point: string) => void;
  onInteractionStart?: () => void;
}) {
  const id = useId().replace(/:/g, "");
  if (value.error)
    return (
      <p className="worksheet-error" role="status">
        {value.error}
      </p>
    );
  const px = (x: number) =>
    48 + ((x - graph.min) / (graph.max - graph.min)) * 300;
  const py = (y: number) =>
    190 - ((y - value.yMin) / (value.yMax - value.yMin)) * 165;
  const pathFor = (points: (GraphPoint | null)[]) => {
    let path = "",
      connected = false;
    for (const point of points) {
      if (!point || point.y < value.yMin || point.y > value.yMax) {
        connected = false;
        continue;
      }
      path += `${connected ? "L" : "M"}${px(point.x).toFixed(2)},${py(point.y).toFixed(2)} `;
      connected = true;
    }
    return path;
  };
  const path = pathFor(value.points);
  let area = "",
    start: GraphPoint | null = null,
    last: GraphPoint | null = null;
  if (value.shade)
    for (const p of [...value.points, null]) {
      if (p) {
        if (!start) {
          start = p;
          area += `M${px(p.x)} ${py(0)} `;
        }
        area += `L${px(p.x)} ${py(p.y)} `;
        last = p;
      } else if (start && last) {
        area += `L${px(last.x)} ${py(0)} Z `;
        start = last = null;
      }
    }
  const point = value.point;
  const inRange =
    point &&
    point.x >= graph.min &&
    point.x <= graph.max &&
    point.y >= value.yMin &&
    point.y <= value.yMax;
  const setPoint = (x: number) =>
    onPointChange?.(
      String(
        Number(Math.min(graph.max, Math.max(graph.min, x)).toPrecision(12)),
      ),
    );
  const movePoint = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const position = event.currentTarget.createSVGPoint();
    position.x = event.clientX;
    position.y = event.clientY;
    const local = position.matrixTransform(matrix.inverse());
    setPoint(graph.min + ((local.x - 48) / 300) * (graph.max - graph.min));
  };
  return (
    <figure className="worksheet-graph">
      <figcaption>
        <strong>{graph.title || "함수 그래프"}</strong>
        <MathNotation
          expression={`y = ${graph.expression.replace(/^y\s*=\s*/, "")}`}
        />
      </figcaption>
      <svg
        viewBox="0 0 390 230"
        role={onPointChange ? "slider" : "img"}
        tabIndex={onPointChange ? 0 : undefined}
        data-worksheet-control={onPointChange ? "" : undefined}
        aria-label={
          onPointChange
            ? `${controlLabel} 지점 이동`
            : `${graph.title || "함수 그래프"}: ${graph.expression}, ${graph.variable} ${graph.min}부터 ${graph.max}`
        }
        aria-valuemin={onPointChange ? graph.min : undefined}
        aria-valuemax={onPointChange ? graph.max : undefined}
        aria-valuenow={
          onPointChange
            ? Math.min(
                graph.max,
                Math.max(graph.min, value.pointX ?? graph.min),
              )
            : undefined
        }
        aria-valuetext={
          onPointChange && point
            ? `${graph.variable} ${label(point.x)}, y ${label(point.y)}`
            : undefined
        }
        onPointerDown={
          onPointChange
            ? (event) => {
                if (event.button !== 0) return;
                event.stopPropagation();
                event.preventDefault();
                event.currentTarget.focus({ preventScroll: true });
                onInteractionStart?.();
                event.currentTarget.setPointerCapture(event.pointerId);
                movePoint(event);
              }
            : undefined
        }
        onPointerMove={
          onPointChange
            ? (event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  movePoint(event);
              }
            : undefined
        }
        onPointerUp={
          onPointChange
            ? (event) => {
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  event.currentTarget.releasePointerCapture(event.pointerId);
              }
            : undefined
        }
        onKeyDown={
          onPointChange
            ? (event) => {
                if (
                  ![
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Home",
                    "End",
                  ].includes(event.key)
                )
                  return;
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) onInteractionStart?.();
                const current = value.pointX ?? graph.min;
                const step =
                  ((graph.max - graph.min) / 200) * (event.shiftKey ? 10 : 1);
                setPoint(
                  event.key === "Home"
                    ? graph.min
                    : event.key === "End"
                      ? graph.max
                      : current +
                        (["ArrowLeft", "ArrowDown"].includes(event.key)
                          ? -step
                          : step),
                );
              }
            : undefined
        }
      >
        <defs>
          <clipPath id={id}>
            <rect x="48" y="25" width="300" height="165" />
          </clipPath>
        </defs>
        {graphTicks(graph.min, graph.max).map((x) => (
          <g key={`x${x}`}>
            <path d={`M${px(x)} 25V190`} stroke="#e4eadf" fill="none" />
            <text x={px(x)} y="205" textAnchor="middle">
              {label(x)}
            </text>
          </g>
        ))}
        {graphTicks(value.yMin, value.yMax).map((y) => (
          <g key={`y${y}`}>
            <path d={`M48 ${py(y)}H348`} stroke="#e4eadf" fill="none" />
            <text x="43" y={py(y) + 3} textAnchor="end">
              {label(y)}
            </text>
          </g>
        ))}
        {graph.min <= 0 && graph.max >= 0 && (
          <path d={`M${px(0)} 25V190`} stroke="#a7b7a4" />
        )}
        {value.yMin <= 0 && value.yMax >= 0 && (
          <path d={`M48 ${py(0)}H348`} stroke="#a7b7a4" />
        )}
        <g clipPath={`url(#${id})`}>
          {value.shade && (
            <path
              className="worksheet-graph-area"
              d={area}
              fill="#8aab6f"
              opacity="0.23"
            />
          )}
          {value.overlays?.map((series, i) => (
            <path
              key={i}
              className="worksheet-graph-overlay"
              d={pathFor(series.points)}
              fill="none"
              stroke={series.color}
              strokeWidth="2"
            />
          ))}
          <path
            className="worksheet-graph-line"
            d={path}
            fill="none"
            stroke="#487454"
            strokeWidth="2"
          />
          {value.features
            ?.filter(
              (p) =>
                p.x >= graph.min &&
                p.x <= graph.max &&
                p.y >= value.yMin &&
                p.y <= value.yMax,
            )
            .map((p, i) => (
              <circle
                key={i}
                className="worksheet-graph-feature"
                cx={px(p.x)}
                cy={py(p.y)}
                r="3.5"
                fill="#fff"
                stroke="#885a9d"
                strokeWidth="1.5"
              >
                <title>
                  {p.label}: ({label(p.x)}, {label(p.y)})
                </title>
              </circle>
            ))}
          {inRange && (
            <>
              <path
                d={`M48 ${py(point.y)}H${px(point.x)}V190`}
                fill="none"
                stroke="#b77c37"
                strokeDasharray="3 3"
              />
              <circle cx={px(point.x)} cy={py(point.y)} r="4" fill="#b77c37" />
            </>
          )}
        </g>
        <text x="348" y="224" textAnchor="end">
          {graph.variable}
          {graph.xUnit ? ` (${graph.xUnit})` : ""}
        </text>
        <text x="48" y="14">
          y{value.yUnit ? ` (${value.yUnit})` : ""}
        </text>
      </svg>
      {value.overlays?.length ? (
        <ul className="worksheet-graph-legend">
          <li style={{ color: "#487454" }}>
            f({graph.variable}) = {graph.expression}
          </li>
          {value.overlays.map((s, i) => (
            <li key={i} style={{ color: s.color }}>
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {onPointChange && (
        <label className="worksheet-board-point" data-worksheet-control="">
          <span>그래프를 누르거나 점을 끌어 함수값 확인</span>
          <input
            type="range"
            aria-label={`${controlLabel} 지점 탐색`}
            min={graph.min}
            max={graph.max}
            step={(graph.max - graph.min) / 200}
            value={Math.min(
              graph.max,
              Math.max(graph.min, value.pointX ?? graph.min),
            )}
            onPointerDown={onInteractionStart}
            onKeyDown={(event) => {
              if (
                !event.repeat &&
                [
                  "ArrowLeft",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowDown",
                  "Home",
                  "End",
                  "PageUp",
                  "PageDown",
                ].includes(event.key)
              )
                onInteractionStart?.();
            }}
            onChange={(event) => onPointChange(event.target.value)}
          />
        </label>
      )}
      {point && (
        <p className="worksheet-graph-point">
          {graph.variable} = {label(point.x)}
          {graph.xUnit ? ` ${graph.xUnit}` : ""} → y = {label(point.y)}
          {value.yUnit ? ` ${value.yUnit}` : ""}
          {!inRange && " · 표시 범위 밖"}
        </p>
      )}
      {value.pointError && (
        <p className="worksheet-error">지점 확인: {value.pointError}</p>
      )}
      <details className="worksheet-value-table" data-worksheet-control="">
        <summary>일정 간격의 좌표값 5개 보기</summary>
        <table>
          <thead>
            <tr>
              <th>
                {graph.variable}
                {graph.xUnit ? ` (${graph.xUnit})` : ""}
              </th>
              <th>y{value.yUnit ? ` (${value.yUnit})` : ""}</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4].map((i) => {
              const x = graph.min + ((graph.max - graph.min) * i) / 4;
              const p = value.points.find(
                (point) =>
                  point &&
                  Math.abs(point.x - x) <= (graph.max - graph.min) * 1e-8,
              );
              return (
                <tr key={i}>
                  <td>{label(x)}</td>
                  <td>{p ? label(p.y) : "정의되지 않음"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
