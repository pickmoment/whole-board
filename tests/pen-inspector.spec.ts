import { expect, test } from "@playwright/test";
import { inspectorPlacement } from "../src/lib/inspector-placement";

test("inspector placement stays near its anchor and inside the viewport", () => {
  const p = inspectorPlacement(
    { x: 200, y: 180, w: 100, h: 100 },
    { w: 1000, h: 700 },
    { w: 232, h: 450 },
  );
  expect(p.x).toBe(312);
  expect(p.y).toBe(180);
  expect(p.x + p.w).toBeLessThanOrEqual(988);
  expect(p.y + p.h).toBeLessThanOrEqual(688);
});
for (const [name, start, end, zoom] of [
  ["horizontal", [700, 820], [950, 820], false],
  ["vertical", [800, 720], [800, 900], false],
  ["reverse", [950, 850], [700, 850], true],
] as const) {
  test(`pen follows the pointer exactly for a ${name} stroke`, async ({
    page,
  }) => {
    await page.goto("/");
    if (zoom) await page.getByTitle("축소", { exact: true }).click();
    await page.getByRole("button", { name: "펜", exact: true }).click();
    await page.mouse.move(start[0], start[1]);
    await page.mouse.down();
    await page.mouse.move(end[0], end[1], { steps: 6 });
    await page.mouse.up();
    const actual = await page.locator(".node-pen polyline").evaluate((el) => {
      const line = el as SVGPolylineElement,
        svg = line.ownerSVGElement!,
        matrix = line.getScreenCTM()!;
      return [0, line.points.numberOfItems - 1].map((index) => {
        const p = svg.createSVGPoint(),
          original = line.points.getItem(index);
        p.x = original.x;
        p.y = original.y;
        const world = p.matrixTransform(matrix);
        return { x: world.x, y: world.y };
      });
    });
    expect(Math.abs(actual[0].x - start[0])).toBeLessThan(0.15);
    expect(Math.abs(actual[0].y - start[1])).toBeLessThan(0.15);
    expect(Math.abs(actual[1].x - end[0])).toBeLessThan(0.15);
    expect(Math.abs(actual[1].y - end[1])).toBeLessThan(0.15);
  });
}

test("marquee does not select UI text while text fields remain editable", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.mouse.move(1300, 850);
  await page.mouse.down();
  await page.mouse.move(850, 450, { steps: 9 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
  await page.keyboard.press("Escape");
  await page.locator("#node-label").dblclick();
  const editor = page.locator("#node-label textarea");
  await editor.fill("입력창 텍스트");
  await editor.press("Home");
  await editor.press("Shift+ArrowRight");
  await expect(editor).toHaveCSS("user-select", "text");
  expect(
    await editor.evaluate(
      (el) =>
        (el as HTMLTextAreaElement).selectionEnd -
        (el as HTMLTextAreaElement).selectionStart,
    ),
  ).toBe(1);
});

test("content cards omit permanent type headings", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#node-graph .node-card-header")).toHaveCount(0);
  await expect(page.locator("#node-graph .graph-foot")).toHaveCount(0);
  await expect(page.locator("#node-graph")).toContainText("sin(x)");
});
