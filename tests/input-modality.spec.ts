import { expect, test } from "@playwright/test";

test("pointer and restored button focus stay quiet while keyboard focus remains visible", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "도움말 및 단축키", exact: true })
    .click();
  const modal = page.locator(".help-modal");
  const close = modal.getByRole("button", { name: "닫기", exact: true });
  await close.focus();
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS("outline-style", "none");
  await expect(page.locator("html")).toHaveAttribute(
    "data-input-modality",
    "pointer",
  );
  await page.keyboard.press("Tab");
  const primary = modal.locator(".primary-button");
  await expect(primary).toBeFocused();
  await expect(primary).toHaveCSS("outline-style", "solid");
  await expect(page.locator("html")).toHaveAttribute(
    "data-input-modality",
    "keyboard",
  );
  // A mouse/touch interaction clears the ring even if the browser keeps its
  // focus-visible heuristic on a button that was focused by keyboard earlier.
  await close.dispatchEvent("pointerdown", { pointerType: "mouse", button: 0 });
  await expect(primary).toHaveCSS("outline-style", "none");
  await close.focus();
  await expect(close).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(primary).toHaveCSS("outline-style", "solid");
  await close.dispatchEvent("pointerdown", { pointerType: "touch", button: 0 });
  await expect(primary).toHaveCSS("outline-style", "none");
});

test("board shortcuts don't turn pointer focus into keyboard navigation focus", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "선택 항목 속성",
    exact: true,
  });
  await page.locator("#node-step1").click();
  await trigger.click();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("i");
  await expect(page.locator(".inspector")).toBeVisible();
  await expect(trigger).toHaveCSS("outline-style", "none");
  await page.keyboard.press("0");
  await expect(trigger).toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(page.locator("html")).toHaveAttribute(
    "data-input-modality",
    "keyboard",
  );
});
