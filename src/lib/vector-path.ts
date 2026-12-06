export type PathPart = "anchor" | "in" | "out";
import { itemRotation, rotatePoint } from "./selection-geometry";
export type Point = { x: number; y: number };
export type PathAnchor = Point & { in?: Point; out?: Point };
export const validAnchor = (p: PathAnchor) =>
  p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  [p.in, p.out].every(
    (c) =>
      c === undefined ||
      (!!c &&
        typeof c === "object" &&
        Number.isFinite(c.x) &&
        Number.isFinite(c.y)),
  );
export function pathData(points: PathAnchor[], closed = false) {
  if (!points.length) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  const segment = (a: PathAnchor, b: PathAnchor) =>
    a.out || b.in
      ? ` C ${(a.out || a).x} ${(a.out || a).y} ${(b.in || b).x} ${(b.in || b).y} ${b.x} ${b.y}`
      : ` L ${b.x} ${b.y}`;
  for (let i = 1; i < points.length; i++)
    d += segment(points[i - 1], points[i]);
  if (closed) {
    d += segment(points[points.length - 1], points[0]);
    d += " Z";
  }
  return d;
}
export function normalizeAnchors(points: PathAnchor[]) {
  const all = points.flatMap((p) => [
    p,
    ...(p.in ? [p.in] : []),
    ...(p.out ? [p.out] : []),
  ]);
  const x = Math.min(...all.map((p) => p.x)),
    y = Math.min(...all.map((p) => p.y));
  const w = Math.max(3, Math.max(...all.map((p) => p.x)) - x),
    h = Math.max(3, Math.max(...all.map((p) => p.y)) - y);
  return {
    x,
    y,
    w,
    h,
    path: points.map((p) => ({
      x: p.x - x,
      y: p.y - y,
      ...(p.in ? { in: { x: p.in.x - x, y: p.in.y - y } } : {}),
      ...(p.out ? { out: { x: p.out.x - x, y: p.out.y - y } } : {}),
    })),
  };
}
export type PathItem = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  scale?: number;
  rotation?: number;
  type?: string;
  path?: PathAnchor[];
};
export function pathPointToWorld(node: PathItem, point: Point): Point {
  const scale = node.scale ?? 1;
  return rotatePoint(
    { x: node.x + point.x * scale, y: node.y + point.y * scale },
    { x: node.x + node.w / 2, y: node.y + node.h / 2 },
    itemRotation(node),
  );
}
export function worldToPathPoint(node: PathItem, point: Point): Point {
  const p = rotatePoint(
      point,
      { x: node.x + node.w / 2, y: node.y + node.h / 2 },
      -itemRotation(node),
    ),
    scale = node.scale ?? 1;
  return { x: (p.x - node.x) / scale, y: (p.y - node.y) / scale };
}
export function normalizePathItem<T extends PathItem>(node: T): T {
  if (!node.path?.length) return node;
  const normalized = normalizeAnchors(node.path),
    scale = node.scale ?? 1;
  const center = pathPointToWorld(node, {
    x: normalized.x + normalized.w / 2,
    y: normalized.y + normalized.h / 2,
  });
  return {
    ...node,
    x: center.x - (normalized.w * scale) / 2,
    y: center.y - (normalized.h * scale) / 2,
    w: normalized.w * scale,
    h: normalized.h * scale,
    path: normalized.path,
  };
}
