import { expect, test } from "@playwright/test";
import { DEFAULT_CHART } from "../src/lib/chart";

for (const { zoom, rotation, scale } of [
  { zoom: 1, rotation: 0, scale: 1 },
  { zoom: 0.75, rotation: 25, scale: 1.2 },
]) {
  test(`chart corner handles remain exposed and draggable at zoom ${zoom}`, async ({
    page,
  }) => {
    const original = {
      id: "chart",
      type: "chart",
      x: 240,
      y: 220,
      w: rotation ? 420 : 600,
      h: rotation ? 260 : 180,
      scale,
      rotation,
      text: JSON.stringify(DEFAULT_CHART),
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
                doc: { title: "차트 크기 조절", nodes: [original], edges: [] },
                view: { x: 0, y: 0, zoom },
              },
            ],
          }),
        ),
      { original, zoom },
    );
    await page.goto("/");
    const node = page.locator("#node-chart");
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
          return el.contains(
            document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2,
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
      await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    }
    await node.click();
    await page.screenshot({
      path: `/tmp/whole-board-chart-resize-${zoom}.png`,
    });
  });
}
