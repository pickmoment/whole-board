import { expect, test, type Page } from "@playwright/test";
import { shortcutKey } from "../src/lib/keyboard-shortcuts";

async function koreanKey(
  page: Page,
  code: string,
  key = "Process",
  modifiers: { ctrlKey?: boolean; shiftKey?: boolean } = {},
) {
  await page.locator("body").dispatchEvent("keydown", {
    code,
    key,
    isComposing: true,
    keyCode: 229,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
}

test("physical key mapping works for Korean letters and punctuation", () => {
  expect(shortcutKey({ code: "KeyV", key: "ㅍ", shiftKey: false })).toBe("v");
  expect(shortcutKey({ code: "KeyZ", key: "Process", shiftKey: false })).toBe(
    "z",
  );
  expect(shortcutKey({ code: "Slash", key: "Process", shiftKey: true })).toBe(
    "?",
  );
  expect(shortcutKey({ code: "Digit0", key: ")", shiftKey: true })).toBe(")");
});

test("Korean input mode switches tools and supports selection, grouping, duplicate and undo", async ({
  page,
}) => {
  await page.goto("/");
  for (const [code, key, tool] of [
    ["KeyH", "ㅗ", "hand"],
    ["KeyT", "ㅅ", "text"],
    ["KeyN", "ㅜ", "sticky"],
    ["KeyC", "ㅊ", "connect"],
    ["KeyP", "ㅔ", "pen"],
    ["KeyB", "ㅠ", "path"],
    ["KeyV", "ㅍ", "select"],
  ]) {
    await koreanKey(page, code, key);
    await expect(page.locator(".canvas")).toHaveClass(
      new RegExp(`tool-${tool}`),
    );
  }
  await koreanKey(page, "KeyS", "ㄴ");
  await expect(page.locator(".panel-shapes")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await koreanKey(page, "KeyG", "ㅎ", { ctrlKey: true });
  await expect(page.locator(".group-label")).toHaveText("그룹");
  await koreanKey(page, "KeyD", "ㅇ", { ctrlKey: true });
  await expect(page.locator(".board-node")).toHaveCount(12);
  await koreanKey(page, "KeyZ", "ㅜ", { ctrlKey: true });
  await expect(page.locator(".board-node")).toHaveCount(10);
  await koreanKey(page, "KeyZ", "ㅜ", { ctrlKey: true, shiftKey: true });
  await expect(page.locator(".board-node")).toHaveCount(12);
  await koreanKey(page, "KeyA", "ㅁ", { ctrlKey: true });
  await expect(page.locator(".node-selected")).toHaveCount(12);
});

test("Korean composition inside board titles, text editors and rich text stays native", async ({
  page,
}) => {
  await page.goto("/");
  const title = page.getByRole("textbox", { name: "보드 이름" });
  await title.focus();
  await title.dispatchEvent("keydown", {
    code: "KeyT",
    key: "Process",
    isComposing: true,
    keyCode: 229,
    bubbles: true,
  });
  await title.dispatchEvent("keydown", {
    code: "KeyA",
    key: "ㅁ",
    ctrlKey: true,
    bubbles: true,
  });
  await expect(page.locator(".canvas")).toHaveClass(/tool-select/);
  await expect(page.locator(".node-selected")).toHaveCount(0);
  await title.fill("한글 제목");
  await page.locator("#node-label").dblclick();
  const editor = page.locator("#node-label textarea");
  await editor.fill("한글 조합 중");
  await editor.dispatchEvent("keydown", {
    code: "KeyB",
    key: "Process",
    isComposing: true,
    keyCode: 229,
    bubbles: true,
  });
  await expect(editor).toHaveValue("한글 조합 중");
  await expect(page.locator(".canvas")).toHaveClass(/tool-select/);
  await editor.press("Control+Enter");
  await expect(page.locator("#node-label")).toContainText("한글 조합 중");
});

test("only the existing left panel help button remains", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator(
      ".board-header [title='도움말'], .help-button, .sidebar-help-button",
    ),
  ).toHaveCount(0);
  await page.locator(".sidebar-footer").click();
  await expect(page.locator(".help-modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await koreanKey(page, "Slash", "Process", { shiftKey: true });
  await expect(page.locator(".help-modal")).toBeVisible();
});

for (const presentation of [false, true]) {
  test(`both + and = zoom in and - zooms out in ${presentation ? "presentation" : "editing"}`, async ({
    page,
  }) => {
    await page.goto("/");
    if (presentation)
      await page
        .getByRole("button", { name: "발표 모드", exact: true })
        .click();
    const zoom = () => page.locator(".zoom-value");
    const reset = () => zoom().click();
    await reset();
    await page.keyboard.press("=");
    const fromEqual = await zoom().textContent();
    expect(Number(fromEqual?.replace(/\D/g, ""))).toBeGreaterThan(100);
    await reset();
    await page.keyboard.press("+");
    await expect(zoom()).toHaveText(fromEqual!);
    await page.keyboard.press("-");
    await expect(zoom()).toHaveText("100%");
    const title = page.getByRole("textbox", { name: "보드 이름", exact: true });
    if (!presentation) {
      await title.focus();
      await title.press("=");
      await expect(zoom()).toHaveText("100%");
    }
  });
}
