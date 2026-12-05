import { expect, test } from "@playwright/test";

for (const type of ["mindmap", "tree", "canvas", "mermaid", "math", "graph"]) {
  test(`${type} editor protects its board item when Delete/Backspace are pressed outside the input`, async ({
    page,
  }) => {
    await page.addInitScript(
      (type) =>
        localStorage.setItem(
          "whole-board-workspace",
          JSON.stringify({
            activeId: "edit",
            boards: [
              {
                id: "edit",
                view: { x: 0, y: 0, zoom: 1 },
                doc: {
                  title: "편집 단축키",
                  nodes: [
                    {
                      id: "edit",
                      type: type === "tree" ? "text" : type,
                      variant: type === "tree" ? "tree" : undefined,
                      x: 140,
                      y: 140,
                      w: 360,
                      h: 240,
                      color: "#fff",
                      text:
                        type === "canvas"
                          ? "ctx.fillRect(10,10,20,20)"
                          : type === "mermaid"
                            ? "flowchart LR\nA-->B"
                            : type === "math"
                              ? "1 + 2"
                              : type === "graph"
                                ? "sin(x)"
                                : "제목\n  가지",
                    },
                  ],
                  edges: [],
                },
              },
            ],
          }),
        ),
      type,
    );
    await page.goto("/");
    const node = page.locator("#node-edit");
    await node.click({ position: { x: 2, y: 2 } });
    await page
      .getByRole("button", {
        name:
          type === "tree" || type === "mindmap"
            ? "트리 메모 크게 편집"
            : type === "canvas"
              ? "JavaScript 코드 편집"
              : "내용 편집",
        exact: true,
      })
      .click();
    const modal = page.locator(".edit-code-modal");
    await expect(modal).toBeVisible();
    await modal.getByRole("button", { name: "닫기", exact: true }).focus();
    await page.keyboard.press("Delete");
    await page.keyboard.press("Backspace");
    await expect(node).toHaveCount(1);
    await expect(modal).toBeVisible();
    // Clicking a non-focusable preview/header can leave keyboard events on body.
    await modal.locator("h2").click();
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.keyboard.press("Delete");
    await page.keyboard.press("Backspace");
    await expect(node).toHaveCount(1);
    await expect(modal).toBeVisible();
    await modal.getByRole("button", { name: "닫기", exact: true }).focus();
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    await expect(node).toHaveCount(1);
    // The board deletion shortcut remains usable after editing ends.
    await page.keyboard.press("Delete");
    await expect(node).toHaveCount(0);
  });
}

test("Delete and Backspace edit text inside the separate editor without deleting the board node", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-note");
  await node.click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const modal = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  const editor = modal.getByRole("textbox", { name: "항목 내용", exact: true });
  await editor.fill("앞뒤");
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(1, 2),
  );
  await editor.press("Delete");
  await expect(editor).toHaveValue("앞");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("");
  await expect(node).toHaveCount(1);
  await modal.getByRole("button", { name: "취소", exact: true }).focus();
  await page.keyboard.press("Delete");
  await expect(node).toHaveCount(1);
  await expect(modal).toBeVisible();
});
