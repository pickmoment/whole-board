import { expect, test } from "@playwright/test";

test("content edits preview locally, apply once, support undo and cancel without changes", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-note").click();
  const node = page.locator("#node-note");
  const before = await node.textContent();
  await expect(page.locator(".inspector textarea")).toHaveCount(0);
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  const editor = dialog.getByRole("textbox", {
    name: "항목 내용",
    exact: true,
  });
  await expect(editor).toBeFocused();
  await editor.fill("# 새 제목\n\n**강조한 내용**");
  await expect(dialog.locator(".item-content-preview h1")).toHaveText(
    "새 제목",
  );
  expect(await node.textContent()).toBe(before);
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  expect(await node.textContent()).toBe(before);
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  await editor.fill("# 새 제목\n\n**강조한 내용**");
  await page.screenshot({ path: "/tmp/whole-board-item-editor-desktop.png" });
  await editor.press("Control+Enter");
  await expect(dialog).toHaveCount(0);
  await expect(node.locator("h1")).toHaveText("새 제목");
  await expect(page.locator(".inspector")).toBeVisible();
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  expect(await node.textContent()).toBe(before);
});

test("rich content preserves formatting, previews edits and cancels safely", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "rich",
        boards: [
          {
            id: "rich",
            view: { x: 0, y: 0, zoom: 1 },
            doc: {
              title: "서식",
              nodes: [
                {
                  id: "rich",
                  type: "text",
                  x: 100,
                  y: 100,
                  w: 400,
                  h: 200,
                  text: "굵은 원문",
                  richText: "<p><strong>굵은 원문</strong></p>",
                  color: "#fff",
                },
              ],
              edges: [],
            },
          },
        ],
      }),
    ),
  );
  await page.goto("/");
  await page.locator("#node-rich").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  const editor = dialog.getByRole("textbox", {
    name: "서식 있는 텍스트 편집",
    exact: true,
  });
  await expect(editor.locator("strong")).toHaveText("굵은 원문");
  await editor.press("ControlOrMeta+End");
  await editor.pressSequentially(" 추가");
  await expect(dialog.locator(".item-content-preview")).toContainText("추가");
  await dialog.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-rich strong")).toContainText("굵은 원문");
  await expect(page.locator("#node-rich")).toContainText("추가");
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  await editor.fill("취소할 내용");
  await editor.press("Escape");
  await expect(page.locator("#node-rich")).not.toContainText("취소할 내용");
});

test.describe("mobile content editor", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("switches between editing and preview and keeps apply above a tall keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("#node-note").click();
    const properties = (await page.locator(".inspector").boundingBox())!;
    expect(properties.height).toBeLessThan(540);
    await page.screenshot({
      path: "/tmp/whole-board-inspector-without-content-mobile.png",
    });
    await page.getByRole("button", { name: "내용 편집", exact: true }).tap();
    const dialog = page.getByRole("dialog", {
      name: "항목 내용 편집",
      exact: true,
    });
    await dialog
      .getByRole("textbox", { name: "항목 내용", exact: true })
      .fill("## 모바일 미리보기");
    await dialog.getByRole("tab", { name: "미리보기", exact: true }).tap();
    await expect(
      dialog.getByRole("heading", { name: "모바일 미리보기", exact: true }),
    ).toBeVisible();
    await dialog.getByRole("tab", { name: "편집", exact: true }).tap();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        value: 340,
      });
      Object.defineProperty(window.visualViewport!, "offsetTop", {
        configurable: true,
        value: 120,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    const apply = dialog.getByRole("button", { name: "적용", exact: true });
    await expect
      .poll(async () => {
        const box = (await apply.boundingBox())!;
        return box.y + box.height;
      })
      .toBeLessThanOrEqual(460);
    await page.screenshot({
      path: "/tmp/whole-board-item-editor-mobile-keyboard.png",
    });
    await apply.tap();
    await expect(page.locator("#node-note h2")).toHaveText("모바일 미리보기");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
  });
});
