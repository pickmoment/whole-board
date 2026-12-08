import { expect, test } from "@playwright/test";

test("automatic properties can be disabled, opened manually, edited and remembered", async ({
  page,
}) => {
  await page.goto("/");
  const auto = page.getByRole("switch", { name: "선택 시 속성창 자동 열기" });
  const trigger = page.getByRole("button", {
    name: "선택 항목 속성",
    exact: true,
  });
  const inspector = page.locator(".inspector");
  await expect(auto).toBeChecked();
  await expect(trigger).toBeDisabled();
  await auto.press("Space");
  await expect(auto).not.toBeChecked();
  await auto.press("Space");
  await expect(auto).toBeChecked();
  await page.locator("#node-step1").click();
  await expect(inspector).toBeVisible();
  await auto.click();
  await expect(auto).not.toBeChecked();
  await expect(inspector).toHaveCount(0);
  await expect(page.locator("#node-step1")).toHaveClass(/node-selected/);
  await page.locator("#node-step2").click();
  await expect(inspector).toHaveCount(0);
  await page.locator("#node-step2").click();
  await expect(inspector).toHaveCount(0);
  await trigger.click();
  await expect(inspector).toBeVisible();
  await expect(auto).not.toBeChecked();
  await inspector.getByRole("spinbutton", { name: "회전 각도" }).fill("20");
  await inspector.getByRole("spinbutton", { name: "회전 각도" }).blur();
  await expect(inspector).toBeVisible();
  await expect(
    inspector.getByRole("spinbutton", { name: "회전 각도" }),
  ).toHaveValue("20");
  await trigger.click();
  await expect(inspector).toHaveCount(0);
  await page.reload();
  await expect(auto).not.toBeChecked();
  await page.locator("#node-step1").click();
  await expect(inspector).toHaveCount(0);
  await auto.click();
  await expect(inspector).toBeVisible();
  await expect(auto).toBeChecked();
  await page.locator("#node-step2").click();
  await expect(inspector).toBeVisible();
  await expect(
    page.getByRole("group", { name: "속성창 설정" }),
  ).toBeInViewport();
  await page.screenshot({
    path: "/tmp/whole-board-properties-auto-desktop.png",
  });
});

test("edge selection respects auto-open and manual properties remain available on narrow screens", async ({
  page,
}) => {
  await page.goto("/");
  const auto = page.getByRole("switch", { name: "선택 시 속성창 자동 열기" });
  const trigger = page.getByRole("button", {
    name: "선택 항목 속성",
    exact: true,
  });
  await auto.click();
  // Select an actual point on the connection rather than its bounding-box center.
  const point = await page
    .locator(".edge-hit")
    .first()
    .evaluate((el) => {
      const path = el as SVGPathElement;
      const p = path.getPointAtLength(path.getTotalLength() * 0.25);
      const screen = new DOMPoint(p.x, p.y).matrixTransform(
        path.getScreenCTM()!,
      );
      return { x: screen.x, y: screen.y };
    });
  await page.mouse.click(point.x, point.y);
  await expect(trigger).toBeEnabled();
  await expect(page.locator(".edge-inspector")).toHaveCount(0);
  await trigger.click();
  await expect(page.locator(".edge-inspector")).toBeVisible();
  await trigger.click();
  await expect(page.locator(".edge-inspector")).toHaveCount(0);
  await auto.click();
  await expect(page.locator(".edge-inspector")).toBeVisible();
  await auto.click();
  await expect(page.locator(".edge-inspector")).toHaveCount(0);
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  await expect(page.getByRole("group", { name: "연결선 속성" })).toBeVisible();
  await page.getByRole("button", { name: "선택", exact: true }).click();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const group = page.getByRole("group", { name: "속성창 설정" });
    await expect(group).toBeInViewport();
    const box = (await group.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await auto.click();
    await expect(auto).toBeChecked();
    await auto.click();
    await expect(auto).not.toBeChecked();
  }
  await page.screenshot({
    path: "/tmp/whole-board-properties-auto-mobile.png",
  });
});

test("I toggles selected properties with Korean input and leaves text fields alone", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("switch", { name: "선택 시 속성창 자동 열기" }).click();
  await page.locator("#node-step1").click();
  await page
    .locator("body")
    .dispatchEvent("keydown", { key: "ㅑ", code: "KeyI" });
  await expect(page.locator(".inspector")).toBeVisible();
  const angle = page.getByRole("spinbutton", { name: "회전 각도" });
  await angle.focus();
  await angle.press("i");
  await expect(page.locator(".inspector")).toBeVisible();
  await angle.blur();
  await page.keyboard.press("i");
  await expect(page.locator(".inspector")).toHaveCount(0);
  await expect(
    page.getByRole("switch", { name: "선택 시 속성창 자동 열기" }),
  ).not.toBeChecked();
});
