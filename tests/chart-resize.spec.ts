import { expect, test } from "@playwright/test";
import { DEFAULT_CHART } from "../src/lib/chart";

for (const { type, zoom, rotation, scale } of (
  ["chart", "mermaid", "math", "graph"] as const
).flatMap((type) =>
  [
    { zoom: 1, rotation: 0, scale: 1 },
    { zoom: 0.75, rotation: 25, scale: 1.2 },
  ].map((configuration) => ({ type, ...configuration })),
)) {
  test(`${type} corner handles remain exposed and draggable at zoom ${zoom}`, async ({
    page,
  }) => {
    const original = {
      id: "chart",
      type,
      font: "d2coding",
      x: 240,
      y: 220,
      w: rotation ? 420 : 600,
      h: rotation ? 260 : 180,
      scale,
      rotation,
      text:
        type === "chart"
          ? JSON.stringify(DEFAULT_CHART)
          : type === "mermaid"
            ? "flowchart LR\n  A[Start] --> B[Finish]"
            : type === "math"
              ? "sqrt(144)"
              : "sin(x)",
      color: "#ffffff",
    };
    await page.addInitScript(
      ({ original, zoom }) =>
        localStorage.setItem(
          "whole-board-workspace",
          JSON.stringify({
            activeId: "chart-board",
            boards: [
              {
                id: "chart-board",
                doc: {
                  title: "차트 크기 조절",
                  nodes: [original],
                  edges: [],
                },
                view: { x: 0, y: 0, zoom },
              },
            ],
          }),
        ),
      { original, zoom },
    );
    await page.goto("/");
    const node = page.locator("#node-chart");
    if (type === "mermaid")
      await expect(node.locator(".mermaid-content > svg")).toHaveCount(1);
    const corners = [
      { id: "tl", sx: -1, sy: -1 },
      { id: "tr", sx: 1, sy: -1 },
      { id: "bl", sx: -1, sy: 1 },
      { id: "br", sx: 1, sy: 1 },
    ];
    for (const corner of corners) {
      await node.click();
      const handle = node.locator(`[data-resize-corner="${corner.id}"]`);
      // Visibility alone cannot detect clipping by a parent's overflow and radius.
      expect(
        await handle.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return [
            [0, 0],
            [-3, 0],
            [3, 0],
            [0, -3],
            [0, 3],
          ].every(([dx, dy]) =>
            el.contains(
              document.elementFromPoint(
                box.x + box.width / 2 + dx,
                box.y + box.height / 2 + dy,
              ),
            ),
          );
        }),
      ).toBe(true);
      const bounds = (await handle.boundingBox())!;
      const x = bounds.x + bounds.width / 2,
        y = bounds.y + bounds.height / 2,
        r = (rotation * Math.PI) / 180;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(
        x +
          (corner.sx * 60 * Math.cos(r) - corner.sy * 40 * Math.sin(r)) * zoom,
        y +
          (corner.sx * 60 * Math.sin(r) + corner.sy * 40 * Math.cos(r)) * zoom,
        { steps: 6 },
      );
      await page.mouse.up();
      const dimensions = await node.evaluate((el) => ({
        w: parseFloat((el as HTMLElement).style.width),
        h: parseFloat((el as HTMLElement).style.height),
      }));
      expect(dimensions.w * scale).toBeCloseTo(original.w + 60, 1);
      expect(dimensions.h * scale).toBeCloseTo(original.h + 40, 1);
      if (type === "chart") {
        const chart = node.locator("svg.data-chart");
        // Text keeps the board's uniform zoom/scale, independently of the chart's aspect ratio.
        await expect
          .poll(async () =>
            chart.locator("text").evaluateAll(
              (texts, expected) =>
                Math.max(
                  ...texts.map((text) => {
                    const matrix = (text as SVGTextElement).getScreenCTM()!;
                    return Math.max(
                      Math.abs(Math.hypot(matrix.a, matrix.b) - expected),
                      Math.abs(Math.hypot(matrix.c, matrix.d) - expected),
                    );
                  }),
                ),
              zoom * scale,
            ),
          )
          .toBeLessThan(0.005);
        // Plot content must fill the viewport after nonuniform resizing, without letterboxing.
        const content = await chart.evaluate((svg) => {
          const viewport = svg.getBoundingClientRect(),
            background = svg.querySelector("rect")!.getBoundingClientRect();
          return {
            viewport: { w: viewport.width, h: viewport.height },
            background: { w: background.width, h: background.height },
          };
        });
        expect(content.background.w).toBeCloseTo(content.viewport.w, 1);
        expect(content.background.h).toBeCloseTo(content.viewport.h, 1);
      } else if (type === "mermaid") {
        await expect(node.locator(".mermaid-content")).toHaveCSS(
          "overflow",
          "hidden",
        );
        await expect(node.locator(".mermaid-content > svg")).toBeVisible();
      }
      if (type === "math")
        await expect(node.locator(".math-item-viewport")).toHaveCSS(
          "overflow",
          "hidden",
        );
      if (type === "graph")
        await expect(node.locator(".graph-svg")).toBeVisible();
      await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    }
    await node.click();
    await page.screenshot({
      path: `/tmp/whole-board-${type}-resize-${zoom}.png`,
    });
  });
}
