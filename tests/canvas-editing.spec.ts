import { expect, test } from "@playwright/test";

// Exercise native pointer/click dispatch: dispatchEvent('dblclick') would skip
// pointer capture and miss the regression where a node click targets the canvas.
for (const id of ["step1", "note", "label", "intro"]) {
  test(`double-click edits ${id} in place without adding a node`, async ({
    page,
  }) => {
    await page.goto("/");
    const node = page.locator(`#node-${id}`);
    const before = await page.locator(".board-node").count();
    await node.click();
    await node.dblclick();
    const editor = node.locator("textarea.inline-editor");
    await expect(editor).toBeFocused();
    await expect(page.locator(".board-node")).toHaveCount(before);
    const nodeBounds = await node.boundingBox();
    const editorBounds = await editor.boundingBox();
    expect(Math.abs(editorBounds!.x - nodeBounds!.x)).toBeLessThan(5);
    expect(Math.abs(editorBounds!.y - nodeBounds!.y)).toBeLessThan(5);
    await editor.fill("수정한 생각");
    await editor.press("Control+Enter");
    await expect(editor).toHaveCount(0);
    await expect(node).toContainText("수정한 생각");
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await expect(node).not.toContainText("수정한 생각");
    await expect(page.locator(".board-node")).toHaveCount(before);
  });
}

test("double-click on empty canvas creates exactly one editable text node", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({ title: "빈 보드", nodes: [], edges: [] }),
    ),
  );
  await page.goto("/");
  const before = await page.locator(".board-node").count();
  await page.locator(".canvas").dblclick({ position: { x: 500, y: 700 } });
  await expect(page.locator(".board-node")).toHaveCount(before + 1);
  await expect(
    page.locator(".node-text > textarea.inline-editor"),
  ).toBeFocused();
});

test("dragging and resizing still work, then double-click edits the same node", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-step1");
  const before = (await node.boundingBox())!;
  await page.mouse.move(before.x + 40, before.y + 30);
  await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 60, { steps: 5 });
  await page.mouse.up();
  const moved = (await node.boundingBox())!;
  expect(moved.x - before.x).toBeCloseTo(50);
  expect(moved.y - before.y).toBeCloseTo(30);
  const handle = (await node.locator(".resize-handle").boundingBox())!;
  await page.mouse.move(handle.x + 4, handle.y + 4);
  await page.mouse.down();
  await page.mouse.move(handle.x + 44, handle.y + 24, { steps: 5 });
  await page.mouse.up();
  const resized = (await node.boundingBox())!;
  expect(resized.width - moved.width).toBeCloseTo(40);
  expect(resized.height - moved.height).toBeCloseTo(20);
  await node.dblclick();
  await expect(node.locator("textarea")).toBeFocused();
  await expect(page.locator(".board-node")).toHaveCount(10);
});

test("hand tool double-click does not add or edit text", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "이동", exact: true }).click();
  await page.locator("#node-step1").dblclick();
  const canvas = page.locator(".canvas");
  const bounds = (await canvas.boundingBox())!;
  await canvas.dblclick({ position: { x: 500, y: bounds.height - 100 } });
  await expect(page.locator(".board-node")).toHaveCount(10);
  await expect(page.locator("textarea.inline-editor")).toHaveCount(0);
});
