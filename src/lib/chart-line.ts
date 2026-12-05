type Point = readonly [number, number];
/** Monotone cubic Hermite interpolation: smooth joins without overshooting the data. */
export function chartCurvePath(points: (Point | null)[]): string {
  const segments: Point[][] = [];
  let segment: Point[] = [];
  for (const point of points) {
    if (point === null) {
      if (segment.length) segments.push(segment);
      segment = [];
    } else segment.push(point);
  }
  if (segment.length) segments.push(segment);
  const number = (value: number) => Number(value.toFixed(3));
  return segments
    .map((points) => {
      const start = `M${number(points[0][0])},${number(points[0][1])}`;
      if (points.length === 1) return start;
      const slopes = points
        .slice(1)
        .map(
          (point, i) => (point[1] - points[i][1]) / (point[0] - points[i][0]),
        );
      const tangents = points.map((_, i) =>
        i === 0
          ? slopes[0]
          : i === points.length - 1
            ? slopes.at(-1)!
            : slopes[i - 1] * slopes[i] <= 0
              ? 0
              : (slopes[i - 1] + slopes[i]) / 2,
      );
      slopes.forEach((slope, i) => {
        if (slope === 0) {
          tangents[i] = 0;
          tangents[i + 1] = 0;
          return;
        }
        const length = Math.hypot(tangents[i] / slope, tangents[i + 1] / slope);
        if (length > 3) {
          tangents[i] *= 3 / length;
          tangents[i + 1] *= 3 / length;
        }
      });
      return (
        start +
        points
          .slice(1)
          .map((point, i) => {
            const previous = points[i],
              third = (point[0] - previous[0]) / 3;
            return ` C${number(previous[0] + third)},${number(previous[1] + tangents[i] * third)} ${number(point[0] - third)},${number(point[1] - tangents[i + 1] * third)} ${number(point[0])},${number(point[1])}`;
          })
          .join("")
      );
    })
    .join(" ");
}
