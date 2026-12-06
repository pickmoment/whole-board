import {
  arrowHeadLength,
  roundedShapePort,
  type ShapeGeometry,
  type ShapeOptions,
} from "./basic-shapes";
export type Bounds = { x: number; y: number; w: number; h: number };
type ScalableItem = Bounds & { id: string; scale?: number };

export function selectionBounds(items: RotatableItem[]): Bounds | null {
  const boxes = items.map(itemBounds);
  if (!items.length) return null;
  const x = Math.min(...boxes.map((n) => n.x)),
    y = Math.min(...boxes.map((n) => n.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((n) => n.x + n.w)) - x,
    h: Math.max(...boxes.map((n) => n.y + n.h)) - y,
  };
}

/** Apply one common factor to geometry and content, anchored at the group origin. */
export function scaleSelection<T extends ScalableItem>(
  items: T[],
  ids: string[],
  bounds: Bounds,
  factor: number,
): T[] {
  const chosen = new Set(ids);
  return items.map((n) =>
    chosen.has(n.id)
      ? {
          ...n,
          x: bounds.x + (n.x - bounds.x) * factor,
          y: bounds.y + (n.y - bounds.y) * factor,
          w: n.w * factor,
          h: n.h * factor,
          scale: (n.scale ?? 1) * factor,
        }
      : n,
  );
}

export type RotatableItem = ScalableItem &
  ShapeOptions & { rotation?: number; type?: string };
export const itemRotation = (item: RotatableItem) =>
  item.rotation ?? (item.type === "sticky" ? -3 : 0);
export const normalizeAngle = (angle: number) =>
  ((((angle + 180) % 360) + 360) % 360) - 180;
export function rotatePoint(
  point: { x: number; y: number },
  pivot: { x: number; y: number },
  degrees: number,
) {
  const r = (degrees * Math.PI) / 180,
    c = Math.cos(r),
    s = Math.sin(r),
    x = point.x - pivot.x,
    y = point.y - pivot.y;
  return { x: pivot.x + x * c - y * s, y: pivot.y + x * s + y * c };
}
export function itemBounds(item: RotatableItem): Bounds {
  const r = (itemRotation(item) * Math.PI) / 180,
    c = Math.abs(Math.cos(r)),
    s = Math.abs(Math.sin(r));
  const w = item.w * c + item.h * s,
    h = item.w * s + item.h * c;
  return { x: item.x + (item.w - w) / 2, y: item.y + (item.h - h) / 2, w, h };
}
export function rotateSelection<T extends RotatableItem>(
  items: T[],
  ids: string[],
  pivot: { x: number; y: number },
  degrees: number,
): T[] {
  const chosen = new Set(ids);
  return items.map((n) => {
    if (!chosen.has(n.id)) return n;
    const center = rotatePoint(
      { x: n.x + n.w / 2, y: n.y + n.h / 2 },
      pivot,
      degrees,
    );
    return {
      ...n,
      x: center.x - n.w / 2,
      y: center.y - n.h / 2,
      rotation: normalizeAngle(itemRotation(n) + degrees),
    };
  });
}
export type Port = "top" | "right" | "bottom" | "left";
/** Normalized outline positions, shared by visible ports and edge geometry. */
export function connectionPortPosition(item: ShapeGeometry, port: Port) {
  const rounded = roundedShapePort(item, port);
  if (rounded) return rounded;
  if (item.type === "triangle" && (port === "left" || port === "right"))
    return { x: port === "left" ? 0.25 : 0.75, y: 0.5 };
  if (item.type === "arrow" && (port === "top" || port === "bottom"))
    return { x: 1 - arrowHeadLength(item), y: port === "top" ? 0 : 1 };
  return {
    x: port === "left" ? 0 : port === "right" ? 1 : 0.5,
    y: port === "top" ? 0 : port === "bottom" ? 1 : 0.5,
  };
}
export function connectionPoint(item: RotatableItem, side: Port | boolean) {
  const port = typeof side === "boolean" ? (side ? "right" : "left") : side;
  const vectors = {
    top: { x: 0, y: -1 },
    right: { x: 1, y: 0 },
    bottom: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
  };
  const d = vectors[port],
    r = (itemRotation(item) * Math.PI) / 180,
    c = Math.cos(r),
    s = Math.sin(r);
  const position = connectionPortPosition(item, port);
  const x = (position.x - 0.5) * item.w,
    y = (position.y - 0.5) * item.h;
  return {
    x: item.x + item.w / 2 + x * c - y * s,
    y: item.y + item.h / 2 + x * s + y * c,
    dx: d.x * c - d.y * s,
    dy: d.x * s + d.y * c,
  };
}
