import { expect, test } from "@playwright/test";

for (const [label, type] of [
  ["사각형", "rect"],
  ["원", "ellipse"],
  ["마름모", "diamond"],
]) {
  test(`choosing ${label} adds exactly one shape and returns to selection`, async ({
    page,
  }) => {
    await page.goto("/");
    const before = await page.locator(".board-node").count();
    await page.getByRole("button", { name: "도형", exact: true }).click();
    await page
      .locator(".panel-shapes")
      .getByTitle("#dce9f4", { exact: true })
      .click();
    await expect(page.locator(".board-node")).toHaveCount(before);
    await page
      .getByRole("button", { name: label + " 추가", exact: true })
      .click();
    const shape = page.locator(".board-node.node-selected");
    await expect(shape).toHaveCount(1);
    await expect(shape).toHaveClass(new RegExp("node-" + type));
    expect(
      await shape.evaluate(
        (el) =>
          getComputedStyle(
            el,
            el.classList.contains("node-diamond") ? "::before" : null,
          ).backgroundColor,
      ),
    ).toBe("rgb(220, 233, 244)");
    await expect(page.locator(".panel-shapes")).toHaveCount(0);
    await expect(page.locator(".board-node")).toHaveCount(before + 1);
    await expect(page.locator(".canvas")).toHaveClass(/tool-select/);
    const beforeSize = (await shape.boundingBox())!;
    const handle = (await shape.locator(".resize-handle").boundingBox())!;
    await page.mouse.move(
      handle.x + handle.width / 2,
      handle.y + handle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      handle.x + handle.width / 2 + 20,
      handle.y + handle.height / 2 + 10,
      { steps: 4 },
    );
    await page.mouse.up();
    const afterSize = (await shape.boundingBox())!;
    expect(afterSize.width - beforeSize.width).toBeCloseTo(20, 1);
    expect(afterSize.height - beforeSize.height).toBeCloseTo(10, 1);
    await page.locator(".canvas").click({ position: { x: 1000, y: 700 } });
    await expect(page.locator(".board-node")).toHaveCount(before + 1);
  });
}

test("S opens and closes the picker; dismissing it never arms shape placement", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("s");
  await expect(page.locator(".panel-shapes")).toBeVisible();
  await page.keyboard.press("s");
  await expect(page.locator(".panel-shapes")).toHaveCount(0);
  await page.keyboard.press("s");
  await page.locator(".canvas").click({ position: { x: 1000, y: 700 } });
  await expect(page.locator(".panel-shapes")).toHaveCount(0);
  await expect(page.locator(".board-node")).toHaveCount(10);
  await expect(page.locator(".canvas")).toHaveClass(/tool-select/);
});

test("changing text to a shape preserves its identity, Markdown, center and editability", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-label");
  await node.dblclick();
  await node.locator("textarea").fill("**생각을 연결하기**");
  await node.locator("textarea").press("Control+Enter");
  await node.click();
  const before = (await node.boundingBox())!;
  await page
    .getByRole("combobox", { name: "요소 종류", exact: true })
    .selectOption("diamond");
  await expect(node).toHaveClass(/node-diamond/);
  await expect(node.locator("strong")).toHaveText("생각을 연결하기");
  const after = (await node.boundingBox())!;
  expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2);
  expect(after.y + after.height / 2).toBeCloseTo(before.y + before.height / 2);
  await expect(page.locator(".board-node")).toHaveCount(10);
  await node.dblclick();
  await expect(node.locator("textarea")).toHaveValue("**생각을 연결하기**");
});

test("type conversion keeps diagram connections and supports undo/redo and reload", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-step1");
  const original = await node.innerText();
  await node.click();
  const picker = page.getByRole("combobox", { name: "요소 종류", exact: true });
  await picker.selectOption("text");
  await expect(node).toHaveClass(/node-text/);
  await picker.selectOption("ellipse");
  await expect(node).toHaveClass(/node-ellipse/);
  await expect(node).toContainText(original);
  await expect(page.locator(".edge-path")).toHaveCount(2);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(node).toHaveClass(/node-text/);
  await page.getByTitle("다시 실행 (⌘⇧Z)").click();
  await expect(node).toHaveClass(/node-ellipse/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "step1")?.type,
      ),
    )
    .toBe("ellipse");
  await page.reload();
  await expect(page.locator("#node-step1")).toHaveClass(/node-ellipse/);
  await expect(page.locator(".edge-path")).toHaveCount(2);
});
