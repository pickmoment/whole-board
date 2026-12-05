import { expect, test } from "@playwright/test";
import { chartCurvePath } from "../src/lib/chart-line";

test("indicator curves preserve gaps and interpolate smoothly without overshooting prices", () => {
  expect(chartCurvePath([])).toBe("");
  expect(chartCurvePath([null, [2, 4], null])).toBe("M2,4");
  expect(chartCurvePath([[0, 2], [3, 2], null, [9, 4], [12, 4]])).toBe(
    "M0,2 C1,2 2,2 3,2 M9,4 C10,4 11,4 12,4",
  );
  for (const values of [
    [0, 1, 100, 101],
    [10, 20, 10, 20],
    [100, 99, 0, -1],
    [5, 5, 5, 5],
  ]) {
    const path = chartCurvePath(values.map((value, i) => [i * 30, value]));
    const curves = [
      ...path.matchAll(
        /C([\d.+-]+),([\d.+-]+) ([\d.+-]+),([\d.+-]+) ([\d.+-]+),([\d.+-]+)/g,
      ),
    ];
    expect(curves).toHaveLength(values.length - 1);
    curves.forEach((curve, i) => {
      const first = Number(curve[2]),
        second = Number(curve[4]),
        end = Number(curve[6]);
      expect(end).toBe(values[i + 1]);
      for (let step = 0; step <= 100; step++) {
        const t = step / 100,
          s = 1 - t;
        const value =
          s ** 3 * values[i] +
          3 * s ** 2 * t * first +
          3 * s * t ** 2 * second +
          t ** 3 * end;
        expect(value).toBeGreaterThanOrEqual(Math.min(values[i], end) - 0.001);
        expect(value).toBeLessThanOrEqual(Math.max(values[i], end) + 0.001);
      }
    });
  }
});
