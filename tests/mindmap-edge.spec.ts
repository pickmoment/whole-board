import { expect, test } from "@playwright/test";
import { mindMapEdgePath } from "../src/lib/mindmap-edge";
import { layoutMindMap, parseMindMap } from "../src/lib/mindmap";

for (const dx of [44, -44]) {
  test(`steep ${dx > 0 ? "right" : "left"} branches keep perpendicular width`, async ({
    page,
  }) => {
    const path = mindMapEdgePath(
      { x: 100, y: 0 },
      { x: 100 + dx, y: 1000 },
      { start: 14, end: 4.8 },
    );
    await page.setContent(
      `<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}" /></svg>`,
    );
    const result = await page.locator("path").evaluate((el) => {
      const path = el as SVGPathElement;
      const points = Array.from(
        path.getAttribute("d")!.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g),
        (m) => ({ x: +m[1], y: +m[2] }),
      );
      const count = points.length / 2;
      const inside: boolean[] = [];
      const outside: boolean[] = [];
      const widths: number[] = [];
      for (let i = 0; i < count; i++) {
        const a = points[i],
          b = points[points.length - 1 - i];
        widths.push(Math.hypot(a.x - b.x, a.y - b.y));
        if (i < count * 0.25 || i > count * 0.75) continue;
        const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        inside.push(
          path.isPointInFill(
            new DOMPoint(
              center.x + (a.x - b.x) * 0.4,
              center.y + (a.y - b.y) * 0.4,
            ),
          ),
        );
        outside.push(
          path.isPointInFill(
            new DOMPoint(
              center.x + (a.x - b.x) * 0.65,
              center.y + (a.y - b.y) * 0.65,
            ),
          ),
        );
      }
      return { widths, inside, outside };
    });
    expect(result.widths[0]).toBeCloseTo(14, 2);
    expect(result.widths.at(-1)).toBeCloseTo(4.8, 2);
    expect(Math.min(...result.widths)).toBeGreaterThan(4.79);
    expect(result.inside.every(Boolean)).toBe(true);
    expect(result.outside.some(Boolean)).toBe(false);
  });
}

test("tall mindmap renders substantial upper branches", async ({ page }) => {
  const text =
    "2030은 왜 술을 덜 마실까?\n" +
    Array.from(
      { length: 5 },
      (_, i) =>
        `  ${["출발점: 두 가지 질문", "현장 취재: 신촌 → 종각 → 강남", "직접 마셔 본 경험", "영상이 짚은 절주 이유", "결론과 한계"][i]}\n` +
        Array.from(
          { length: 3 },
          (_, j) =>
            `    관찰과 경험 ${j + 1}\n      구체적인 내용\n      관련된 사례\n      추가로 확인할 점`,
        ).join("\n"),
    ).join("\n");
  const [, , w, h] = layoutMindMap(parseMindMap(text))
    .viewBox.split(" ")
    .map(Number);
  await page.addInitScript(
    ({ text, w, h }) =>
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "긴 연결선 확인",
          nodes: [
            {
              id: "map",
              type: "mindmap",
              text,
              x: 50,
              y: 50,
              w: w + 14,
              h: h + 14,
              color: "#e1ebdd",
            },
          ],
          edges: [],
        }),
      ),
    { text, w, h },
  );
  await page.goto("/");
  const svg = page.locator("#node-map svg");
  await expect(svg.locator("[data-mindmap-edge]")).toHaveCount(65);
  await page.keyboard.press("0");
  await page.evaluate(() => document.fonts.ready);
  await svg.screenshot({ path: "/tmp/whole-board-mindmap-normal-width.png" });
});
