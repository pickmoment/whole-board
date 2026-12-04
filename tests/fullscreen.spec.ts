import { expect, test } from "@playwright/test";

test("top-right toggles fullscreen without fitting while bottom-right still fits", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("확대", { exact: true }).click();
  const zoom = await page
    .getByTitle("100%로 보기", { exact: true })
    .textContent();
  const enter = page.getByRole("button", {
    name: "전체 화면 보기",
    exact: true,
  });
  await enter.click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.fullscreenElement === document.documentElement,
      ),
    )
    .toBe(true);
  const exit = page.getByRole("button", {
    name: "전체 화면 나가기",
    exact: true,
  });
  await expect(exit).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTitle("100%로 보기", { exact: true })).toHaveText(
    zoom!,
  );
  await exit.click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
  await expect(enter).toHaveAttribute("aria-pressed", "false");
  await page.getByTitle("화면에 맞추기 (0)", { exact: true }).click();
  await expect(page.getByTitle("100%로 보기", { exact: true })).not.toHaveText(
    zoom!,
  );
});

test("external fullscreen exit synchronizes the toggle state", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "전체 화면 보기", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(
    page.getByRole("button", { name: "전체 화면 보기", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("fullscreen request failures give feedback without changing the toggle", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () =>
      Promise.reject(new Error("Denied"));
  });
  await page.goto("/");
  const button = page.getByRole("button", {
    name: "전체 화면 보기",
    exact: true,
  });
  await button.click();
  await expect(page.locator(".toast")).toContainText(
    "전체 화면으로 전환하지 못했습니다",
  );
  await expect(button).toHaveAttribute("aria-pressed", "false");
});
