import { expect, test } from "@playwright/test";

for (const width of [390, 640, 768, 900, 901, 1100]) {
  test(`workspace uses the available width at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const compact = width <= 900;
    const sidebar = page.locator(".sidebar");
    const boards = page.getByRole("button", { name: "보드 목록", exact: true });
    if (compact) {
      await expect(sidebar).toBeHidden();
      await expect(boards).toBeVisible();
    } else {
      await expect(sidebar).toBeVisible();
      await expect(boards).toBeHidden();
    }
    const canvas = (await page.locator(".canvas").boundingBox())!;
    if (compact) {
      expect(canvas.x).toBe(0);
      expect(canvas.width).toBe(width);
      await boards.click();
      await expect(page.locator(".panel-boards")).toBeVisible();
      await page.locator(".panel-boards .panel-header button").last().click();
    }
    await page.getByRole("button", { name: "레이어", exact: true }).click();
    const layers = (await page.locator(".layers-panel").boundingBox())!;
    expect(layers.x).toBeGreaterThanOrEqual(0);
    expect(layers.x + layers.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

test("resizing switches layout automatically and preserves a manual sidebar preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto("/");
  await expect(page.locator(".sidebar")).toBeVisible();
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.locator(".sidebar")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "보드 목록", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(page.locator(".sidebar")).toBeVisible();
  await page.getByTitle("사이드바 접기", { exact: true }).click();
  await page.setViewportSize({ width: 800, height: 900 });
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(page.locator(".sidebar")).toBeHidden();
  await page.getByTitle("사이드바 펼치기", { exact: true }).click();
  await expect(page.locator(".sidebar")).toBeVisible();
});
