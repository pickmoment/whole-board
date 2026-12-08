import { expect, test } from "@playwright/test";

test("wheel scrolls reference lists and panels without moving the board", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "수식과 그래프", exact: true })
    .click();
  const worldBefore = await page.locator(".world").getAttribute("style");
  const list = page.locator(".reference-list");
  await list.scrollIntoViewIfNeeded();
  const box = (await list.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 150);
  await expect
    .poll(() => list.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.locator(".world").getAttribute("style")).toBe(worldBefore);
  // Exhausting an inner list should scroll the enclosing panel, never the board.
  await page.mouse.wheel(0, 3000);
  expect(await page.locator(".world").getAttribute("style")).toBe(worldBefore);
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await page.mouse.move(1050, 850);
  await page.mouse.wheel(0, 150);
  await expect
    .poll(() => page.locator(".world").getAttribute("style"))
    .not.toBe(worldBefore);
});

test("wheel inside a selected node text editor does not pan the board", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-note").dblclick();
  const editor = page.locator("#node-note textarea");
  await editor.fill(
    Array.from({ length: 30 }, (_, i) => "메모 " + i).join("\n"),
  );
  const before = await page.locator(".world").getAttribute("style");
  const box = (await editor.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 150);
  expect(await page.locator(".world").getAttribute("style")).toBe(before);
});

test("Ctrl+wheel zoom keeps the world point under the mouse fixed", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = (await page.locator(".canvas").boundingBox())!;
  const point = { x: canvas.x + 750, y: canvas.y + 550 };
  const readView = () =>
    page.locator(".world").evaluate((el) => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      return { x: matrix.e, y: matrix.f, zoom: matrix.a };
    });
  const before = await readView();
  await page.mouse.move(point.x, point.y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -50);
  await page.keyboard.up("Control");
  await expect
    .poll(async () => (await readView()).zoom)
    .toBeGreaterThan(before.zoom);
  const after = await readView();
  expect((point.x - canvas.x - after.x) / after.zoom).toBeCloseTo(
    (point.x - canvas.x - before.x) / before.zoom,
    2,
  );
  expect((point.y - canvas.y - after.y) / after.zoom).toBeCloseTo(
    (point.y - canvas.y - before.y) / before.zoom,
    2,
  );
});
