type Point = { x: number; y: number };

/** Taper along the curve's normal so steep branches retain their width. */
export function mindMapEdgePath(
  start: Point,
  end: Point,
  widths: { start: number; end: number },
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const steps = Math.min(
    192,
    Math.max(24, Math.ceil((Math.abs(dx) + Math.abs(dy)) / 8)),
  );
  const upper: Point[] = [];
  const lower: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    // Cubic Bézier with horizontal handles halfway between the endpoints.
    const x = start.x + dx * (1.5 * u * u * t + 1.5 * u * t * t + t ** 3);
    const y = start.y + dy * (3 * u * t * t + t ** 3);
    const tangentX = dx * (1.5 * u * u + 1.5 * t * t);
    const tangentY = dy * 6 * u * t;
    const length = Math.hypot(tangentX, tangentY) || 1;
    const halfWidth = (widths.start * u + widths.end * t) / 2;
    const offsetX = (-tangentY / length) * halfWidth;
    const offsetY = (tangentX / length) * halfWidth;
    upper.push({ x: x + offsetX, y: y + offsetY });
    lower.push({ x: x - offsetX, y: y - offsetY });
  }
  return (
    [...upper, ...lower.reverse()]
      .map(
        (point, i) =>
          `${i ? "L" : "M"}${point.x.toFixed(3)} ${point.y.toFixed(3)}`,
      )
      .join(" ") + " Z"
  );
}
