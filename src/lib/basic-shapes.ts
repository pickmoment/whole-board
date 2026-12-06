export type ShapeOptions = {
  rotateText?: boolean;
  cornerRadius?: number;
  arrowHeadLength?: number;
  arrowShaftWidth?: number;
};
export type ShapeGeometry = ShapeOptions & {
  type?: string;
  w?: number;
  h?: number;
  scale?: number;
};
export const isBasicShape = (type: string) =>
  ["rect", "ellipse", "diamond", "triangle", "arrow"].includes(type);

export const arrowHeadLength = (shape: ShapeOptions) =>
  Math.max(0.1, Math.min(0.8, shape.arrowHeadLength ?? 0.35));
export const arrowShaftWidth = (shape: ShapeOptions) =>
  Math.max(0.1, Math.min(0.9, shape.arrowShaftWidth ?? 0.5));
export const shapeCornerRadius = (shape: ShapeGeometry) =>
  Math.max(0, shape.cornerRadius ?? (shape.type === "rect" ? 8 : 0));

type Point = { x: number; y: number };
function vertices(
  type: string,
  w: number,
  h: number,
  options: ShapeOptions,
): Point[] | null {
  const shoulder = 1 - arrowHeadLength(options);
  const inset = (1 - arrowShaftWidth(options)) / 2;
  const points =
    type === "diamond"
      ? [
          [0.5, 0],
          [1, 0.5],
          [0.5, 1],
          [0, 0.5],
        ]
      : type === "triangle"
        ? [
            [0.5, 0],
            [1, 1],
            [0, 1],
          ]
        : type === "arrow"
          ? [
              [0, inset],
              [shoulder, inset],
              [shoulder, 0],
              [1, 0.5],
              [shoulder, 1],
              [shoulder, 1 - inset],
              [0, 1 - inset],
            ]
          : null;
  return points?.map(([x, y]) => ({ x: x * w, y: y * h })) ?? null;
}

/** Normalized polygon vertices shared by the board and SVG export. */
export function shapePoints(
  type: string,
  w = 100,
  h = 100,
  options: ShapeOptions = {},
): string | null {
  return (
    vertices(type, w, h, options)
      ?.map(({ x, y }) => `${x},${y}`)
      .join(" ") ?? null
  );
}

function roundedCorner(points: Point[], index: number, radius: number) {
  const corner = points[index];
  const previous = points[(index + points.length - 1) % points.length];
  const next = points[(index + 1) % points.length];
  const before = Math.hypot(previous.x - corner.x, previous.y - corner.y);
  const after = Math.hypot(next.x - corner.x, next.y - corner.y);
  // Each corner consumes at most half an edge, including concave arrow shoulders.
  const distance = Math.min(radius, before / 2, after / 2);
  const toward = (point: Point, length: number): Point => ({
    x: corner.x + ((point.x - corner.x) * distance) / length,
    y: corner.y + ((point.y - corner.y) * distance) / length,
  });
  return { start: toward(previous, before), corner, end: toward(next, after) };
}
const coordinate = (point: Point) =>
  `${Number(point.x.toFixed(4))} ${Number(point.y.toFixed(4))}`;

/** The same quadratic curves drive CSS clipping, exported paths and connection points. */
export function roundedShapePath(
  shape: ShapeGeometry,
  w: number,
  h: number,
): string | null {
  const points = vertices(shape.type ?? "", w, h, shape);
  const radius = shapeCornerRadius(shape);
  if (!points || !radius) return null;
  return (
    points
      .map((_, index) => {
        const { start, corner, end } = roundedCorner(points, index, radius);
        return `${index ? "L" : "M"}${coordinate(start)} Q${coordinate(corner)} ${coordinate(end)}`;
      })
      .join(" ") + " Z"
  );
}

/** A cardinal port on a rounded vertex follows the visible curve, rather than its clipped tip. */
export function roundedShapePort(
  shape: ShapeGeometry,
  port: "top" | "right" | "bottom" | "left",
): Point | null {
  const radius = shapeCornerRadius(shape);
  const w = (shape.w ?? 100) / (shape.scale ?? 1),
    h = (shape.h ?? 100) / (shape.scale ?? 1);
  const points = vertices(shape.type ?? "", w, h, shape);
  if (!radius || !points) return null;
  const index =
    shape.type === "diamond"
      ? ["top", "right", "bottom", "left"].indexOf(port)
      : shape.type === "triangle" && port === "top"
        ? 0
        : shape.type === "arrow"
          ? { top: 2, right: 3, bottom: 4, left: -1 }[port]
          : -1;
  if (index < 0) return null;
  const { start, corner, end } = roundedCorner(points, index, radius);
  const axis = port === "left" || port === "right" ? "x" : "y";
  const denominator = start[axis] - 2 * corner[axis] + end[axis];
  const t = denominator
    ? Math.max(0, Math.min(1, (start[axis] - corner[axis]) / denominator))
    : 0.5;
  const value = (key: "x" | "y") =>
    (1 - t) ** 2 * start[key] +
    2 * (1 - t) * t * corner[key] +
    t ** 2 * end[key];
  return { x: value("x") / w, y: value("y") / h };
}

/** Keep text padding consistent between the live editor and exported labels. */
export function shapeTextBox(shape: ShapeGeometry, w: number, h: number) {
  let left = 8,
    right = 8,
    top = 8,
    bottom = 8;
  if (shape.type === "triangle") [left, right, top, bottom] = [40, 40, 50, 12];
  if (shape.type === "arrow") {
    if (
      shape.arrowHeadLength === undefined &&
      shape.arrowShaftWidth === undefined
    )
      [left, right, top, bottom] = [12, 70, 30, 30];
    else {
      left = 12;
      right = w * arrowHeadLength(shape) + 8;
      top = bottom = (h * (1 - arrowShaftWidth(shape))) / 2 + 4;
    }
  }
  return {
    x: left,
    y: top,
    w: Math.max(1, w - left - right),
    h: Math.max(1, h - top - bottom),
    padding: `${top}px ${right}px ${bottom}px ${left}px`,
  };
}
