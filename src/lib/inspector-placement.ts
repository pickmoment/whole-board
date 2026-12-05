import type { Bounds } from "./selection-geometry";
type Obstacle = Bounds & { weight: number };
/** Prefer nearby free space; shorten the panel above/below dense rows if needed. */
export function inspectorPlacement(
  anchor: Bounds,
  canvas: { w: number; h: number },
  panel: { w: number; h: number },
  obstacles: Obstacle[] = [],
) {
  const margin = 12,
    gap = 12,
    w = Math.max(1, Math.min(panel.w, canvas.w - 2 * margin)),
    h = Math.max(1, Math.min(panel.h, canvas.h - 2 * margin));
  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(v, Math.max(min, max)));
  const candidates: Bounds[] = [];
  const add = (x: number, y: number, height = h) =>
    candidates.push({
      x: clamp(x, margin, canvas.w - w - margin),
      y: clamp(y, margin, canvas.h - height - margin),
      w,
      h: height,
    });
  if (anchor.x + anchor.w + gap + w <= canvas.w - margin) {
    add(anchor.x + anchor.w + gap, anchor.y);
    add(anchor.x + anchor.w + gap, anchor.y - h - gap);
  }
  if (anchor.x - gap - w >= margin) {
    add(anchor.x - gap - w, anchor.y);
    add(anchor.x - gap - w, anchor.y - h - gap);
  }
  const above = Math.min(h, anchor.y - gap - margin),
    below = Math.min(h, canvas.h - anchor.y - anchor.h - gap - margin);
  if (above >= Math.min(150, h)) add(anchor.x, anchor.y - gap - above, above);
  if (below >= Math.min(150, h))
    add(anchor.x, anchor.y + anchor.h + gap, below);
  if (!candidates.length) add(anchor.x + anchor.w + gap, anchor.y);
  const overlap = (a: Bounds, b: Bounds) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const distance = (a: Bounds, b: Bounds) =>
    Math.hypot(
      Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w),
      Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h),
    );
  const score = (candidate: Bounds) =>
    distance(candidate, anchor) +
    overlap(candidate, anchor) * 10 +
    (obstacles.reduce((sum, o) => sum + overlap(candidate, o) * o.weight, 0) /
      (w * h)) *
      300 +
    ((panel.h - candidate.h) / panel.h) * 35;
  return candidates.sort((a, b) => score(a) - score(b))[0];
}
