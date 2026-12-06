/** Normalized polygon vertices shared by the board and SVG export. */
export function shapePoints(type: string, w = 100, h = 100): string | null {
  const points =
    type === "triangle"
      ? [
          [0.5, 0],
          [1, 1],
          [0, 1],
        ]
      : type === "arrow"
        ? [
            [0, 0.25],
            [0.65, 0.25],
            [0.65, 0],
            [1, 0.5],
            [0.65, 1],
            [0.65, 0.75],
            [0, 0.75],
          ]
        : null;
  return points?.map(([x, y]) => `${x * w},${y * h}`).join(" ") ?? null;
}
