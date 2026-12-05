import { expect, test } from "@playwright/test";
import { DEFAULT_CHART } from "../src/lib/chart";

for (const viewport of [
  { width: 1440, height: 360 },
  { width: 390, height: 844 },
  { width: 390, height: 240 },
  { width: 768, height: 320 },
]) {
  test(`inspector preserves inner and outer bottom space at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(
      (sheet) =>
        localStorage.setItem(
          "whole-board-workspace",
          JSON.stringify({
            activeId: "spacing",
            boards: [
              {
                id: "spacing",
                view: { x: 0, y: 0, zoom: 1 },
                doc: {
                  title: "속성창 여백",
                  nodes: [
                    {
                      id: "sheet",
                      type: "chart",
                      x: 20,
                      y: 110,
                      w: 260,
                      h: 120,
                      text: JSON.stringify(sheet),
                      color: "#ffffff",
                    },
                  ],
                  edges: [],
                },
              },
            ],
          }),
        ),
      { ...DEFAULT_CHART, type: "table" },
    );
    await page.goto("/");
    await page.locator("#node-sheet h3").click();
    const inspector = page.locator(".inspector");
    await expect(inspector).toBeVisible();
    const metrics = () =>
      inspector.evaluate((el) => {
        const panel = el as HTMLElement;
        panel.scrollTop = panel.scrollHeight;
        const box = panel.getBoundingClientRect(),
          canvas = panel.closest(".canvas")!.getBoundingClientRect(),
          style = getComputedStyle(panel);
        return {
          outer: Math.min(canvas.bottom, window.innerHeight) - box.bottom,
          inner:
            box.bottom -
            parseFloat(style.borderBottomWidth) -
            panel.lastElementChild!.getBoundingClientRect().bottom,
          padding: parseFloat(style.paddingBottom),
          scrollable: panel.scrollHeight > panel.clientHeight,
        };
      });
    await expect
      .poll(async () => (await metrics()).outer)
      .toBeGreaterThanOrEqual(11);
    await expect
      .poll(async () => (await metrics()).inner)
      .toBeGreaterThanOrEqual(9);
    await expect(
      inspector.getByRole("spinbutton", { name: "회전 각도", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `/tmp/whole-board-inspector-spacing-${viewport.width}-${viewport.height}.png`,
    });
  });
}

test("same-item inspector content growth preserves bottom padding", async ({
  page,
}) => {
  await page.addInitScript(
    (chart) =>
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "grow",
          boards: [
            {
              id: "grow",
              view: { x: 0, y: 0, zoom: 1 },
              doc: {
                title: "설정 추가 시 여백",
                nodes: [
                  {
                    id: "chart",
                    type: "chart",
                    x: 180,
                    y: 160,
                    w: 400,
                    h: 240,
                    text: JSON.stringify(chart),
                    color: "#ffffff",
                  },
                ],
                edges: [],
              },
            },
          ],
        }),
      ),
    DEFAULT_CHART,
  );
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#node-chart").click();
  const inspector = page.locator(".inspector");
  await page.getByRole("button", { name: "시트로 전환", exact: true }).click();
  await expect(
    inspector.getByRole("checkbox", { name: "줄번호 표시", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      inspector.evaluate((el) => {
        const panel = el as HTMLElement;
        panel.scrollTop = panel.scrollHeight;
        return (
          panel.getBoundingClientRect().bottom -
          panel.lastElementChild!.getBoundingClientRect().bottom -
          1
        );
      }),
    )
    .toBeGreaterThanOrEqual(9);
});
