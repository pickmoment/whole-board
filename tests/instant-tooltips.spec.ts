import { expect, test } from "@playwright/test";

test("icon buttons show a single immediate tooltip without native title popups", async ({
  page,
}) => {
  await page.goto("/");
  const tip = page.getByRole("tooltip");
  const select = page.getByRole("button", { name: "선택", exact: true });
  await select.hover();
  await expect(tip).toHaveText("선택 (V)", { timeout: 500 });
  await expect(select).toHaveAttribute("title", "");
  await expect(page.locator(".tooltip")).toHaveCount(0);
  const mindmap = page.getByRole("button", {
    name: "마인드맵 추가",
    exact: true,
  });
  await mindmap.hover();
  await expect(tip).toHaveText("마인드맵", { timeout: 500 });
  const exportButton = page.getByRole("button", {
    name: "내보내기",
    exact: true,
  });
  await exportButton.hover();
  await expect(tip).toHaveText("내보내기", { timeout: 500 });
  await expect(exportButton).toHaveAttribute("title", "");
  const exportColor = await exportButton.evaluate((el) => ({
    background: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
  }));
  const peerColor = await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .evaluate((el) => ({
      background: getComputedStyle(el).backgroundColor,
      color: getComputedStyle(el).color,
    }));
  // Compare normal states rather than the export button's hover state.
  await page.mouse.move(2, 2);
  await expect(tip).toHaveCount(0);
  await expect
    .poll(() =>
      exportButton.evaluate((el) => ({
        background: getComputedStyle(el).backgroundColor,
        color: getComputedStyle(el).color,
      })),
    )
    .toEqual(peerColor);
  expect(exportColor.color).not.toBe("rgb(255, 255, 255)");
  await expect(exportButton).toHaveAttribute("title", "내보내기");
  await exportButton.click();
  await expect(tip).toHaveCount(0);
  await page.getByRole("button", { name: /^JSON 파일/ }).hover();
  await expect(tip).toHaveCount(0);
});

test("text buttons have no tooltip, including native titles on nested labels", async ({
  page,
}) => {
  await page.goto("/");
  const layers = page.getByRole("button", { name: "레이어", exact: true });
  await layers.locator(".current-layer-name").hover();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(layers).toHaveAttribute("title", "");
  await expect(layers.locator(".current-layer-name")).toHaveAttribute(
    "title",
    "",
  );
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .hover();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .click();
  const close = page.getByRole("button", { name: "새 보드 창 닫기" });
  await close.hover();
  await expect(page.getByRole("tooltip")).toHaveText("닫기", {
    timeout: 500,
  });
  await close.click();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("keyboard, disabled and bottom-edge icons use the same tooltip and touch stays clear", async ({
  page,
}) => {
  await page.goto("/");
  const tip = page.getByRole("tooltip");
  const undo = page.getByTitle("실행 취소 (⌘Z)", { exact: true });
  await undo.hover();
  await expect(tip).toHaveText("실행 취소 (⌘Z)", { timeout: 500 });
  await page.mouse.move(2, 2);
  await page.keyboard.press("Tab");
  const fullscreen = page.getByRole("button", {
    name: "전체 화면 보기",
    exact: true,
  });
  await fullscreen.focus();
  await expect(tip).toHaveText("전체 화면 보기", { timeout: 500 });
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 844 });
  const help = page.getByRole("button", {
    name: "도움말 및 단축키",
    exact: true,
  });
  await help.hover();
  await expect(tip).toHaveText("도움말 · 단축키", { timeout: 500 });
  const box = (await tip.boundingBox())!;
  const buttonBox = (await help.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y + box.height).toBeLessThan(buttonBox.y);
  await page.screenshot({
    path: "/tmp/whole-board-instant-tooltip-mobile.png",
  });
  await page
    .locator("body")
    .dispatchEvent("pointerdown", { pointerType: "touch", bubbles: true });
  await expect(tip).toHaveCount(0);
});
