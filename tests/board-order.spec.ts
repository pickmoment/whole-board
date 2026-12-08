import { expect, test, type Page } from "@playwright/test";
import type { StoredBoard } from "../src/lib/board-types";

const boards: StoredBoard[] = ["첫 보드", "둘째 보드", "셋째 보드"].map(
  (title, index) => ({
    id: `board-${index}`,
    doc: {
      title,
      edges: [],
      nodes: [
        {
          id: `content-${index}`,
          type: "rect",
          x: 300,
          y: 240,
          w: 180,
          h: 80,
          text: `${title} 내용`,
          color: "#e1ebdd",
        },
      ],
    },
    view: { x: 0, y: 0, zoom: 1 },
  }),
);
async function seed(page: Page, entries = boards) {
  await page.addInitScript((entries) => {
    if (window !== window.top || sessionStorage.getItem("board-order-seeded"))
      return;
    sessionStorage.setItem("board-order-seeded", "yes");
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({ activeId: entries[1].id, boards: entries }),
    );
  }, entries);
  await page.goto("/");
}
const saved = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("whole-board-workspace")!) as {
        activeId: string;
        boards: StoredBoard[];
      },
  );
const sidebar = (page: Page) =>
  page.locator(".sidebar .reorderable-board-list");
const order = (page: Page, selector = ".sidebar .reorderable-board-list") =>
  page
    .locator(`${selector} [data-board-id]`)
    .evaluateAll((rows) =>
      rows.map((row) => (row as HTMLElement).dataset.boardId),
    );
async function startDrag(page: Page, fromId: string) {
  const row = sidebar(page).locator(`[data-board-id="${fromId}"]`);
  await row.hover();
  const box = (await row.locator("[data-board-order-target]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}
async function dragTo(page: Page, fromId: string, toId: string) {
  await startDrag(page, fromId);
  const target = (await sidebar(page)
    .locator(`[data-board-id="${toId}"]`)
    .boundingBox())!;
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
}

test("drag order persists without switching the active board or losing pending content", async ({
  page,
}) => {
  await seed(page);
  await page.locator("#node-content-1").click();
  const camera = await page.locator(".world").getAttribute("style");
  const title = page.getByRole("textbox", { name: "보드 이름", exact: true });
  await title.fill("둘째 수정");
  await dragTo(page, "board-0", "board-2");
  await expect
    .poll(() => order(page))
    .toEqual(["board-1", "board-2", "board-0"]);
  const workspace = await saved(page);
  expect(workspace.activeId).toBe("board-1");
  expect(
    workspace.boards.find((board) => board.id === "board-1")?.doc.title,
  ).toBe("둘째 수정");
  await expect(title).toHaveValue("둘째 수정");
  await expect(page.locator("#node-content-1")).toHaveClass(/node-selected/);
  await expect(page.locator(".world")).toHaveAttribute("style", camera!);
  await page.reload();
  await expect
    .poll(() => order(page))
    .toEqual(["board-1", "board-2", "board-0"]);
  await expect(title).toHaveValue("둘째 수정");
  await page.screenshot({ path: "/tmp/whole-board-board-order.png" });
  await sidebar(page).locator('[data-board-id="board-0"] .board-nav').click();
  await expect(page.locator("#node-content-0")).toContainText("첫 보드 내용");
});

test("keyboard reordering retains focus and cancelled or outside drops leave order unchanged", async ({
  page,
}) => {
  await seed(page);
  const boardButton = sidebar(page).getByRole("button", {
    name: "셋째 보드",
    exact: true,
  });
  await boardButton.focus();
  await boardButton.press("Alt+ArrowUp");
  await expect
    .poll(() => order(page))
    .toEqual(["board-0", "board-2", "board-1"]);
  await expect(boardButton).toBeFocused();
  await boardButton.press("Alt+ArrowUp");
  await expect
    .poll(() => order(page))
    .toEqual(["board-2", "board-0", "board-1"]);
  await expect(boardButton).toBeFocused();
  await boardButton.press("Alt+ArrowUp");
  await expect
    .poll(() => order(page))
    .toEqual(["board-2", "board-0", "board-1"]);
  await startDrag(page, "board-2");
  const target = (await sidebar(page)
    .locator('[data-board-id="board-1"]')
    .boundingBox())!;
  await page.mouse.move(target.x + 90, target.y + 18, { steps: 5 });
  await expect(sidebar(page).locator(".is-board-dragging")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(sidebar(page).locator(".is-board-dragging")).toHaveCount(0);
  await startDrag(page, "board-2");
  await page.mouse.move(700, 600, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(() => order(page))
    .toEqual(["board-2", "board-0", "board-1"]);
  expect((await saved(page)).activeId).toBe("board-1");
});

test("mobile board chooser supports touch reordering and preserves it after reload", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:5192",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await seed(page);
  await page.getByRole("button", { name: "보드 목록", exact: true }).click();
  const list = page.locator(".saved-boards-panel .reorderable-board-list");
  const from = (await list
    .locator('[data-board-id="board-2"] [data-board-order-target]')
    .boundingBox())!;
  const to = (await list.locator('[data-board-id="board-0"]').boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const x = from.x + from.width / 2,
    y = from.y + from.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await expect(list.locator(".is-board-dragging")).toHaveCount(1);
  for (let step = 1; step <= 8; step++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + ((to.y + to.height / 2 - y) * step) / 8 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() => order(page, ".saved-boards-panel .reorderable-board-list"))
    .toEqual(["board-2", "board-0", "board-1"]);
  await expect(page.locator(".panel-boards")).toBeVisible();
  expect((await saved(page)).activeId).toBe("board-1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({ path: "/tmp/whole-board-board-order-mobile.png" });
  await page.reload();
  await page.getByRole("button", { name: "보드 목록", exact: true }).click();
  await expect
    .poll(() => order(page, ".saved-boards-panel .reorderable-board-list"))
    .toEqual(["board-2", "board-0", "board-1"]);
  await context.close();
});

test("long board lists scroll while dragging and preserve every board", async ({
  page,
}) => {
  const entries = Array.from({ length: 24 }, (_, index) => ({
    ...boards[0],
    id: `board-${index}`,
    doc: { ...boards[0].doc, title: `보드 ${index + 1}` },
  }));
  await seed(page, entries);
  await startDrag(page, "board-0");
  const bounds = (await sidebar(page).boundingBox())!;
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height - 8,
    { steps: 8 },
  );
  await expect
    .poll(() => sidebar(page).evaluate((list) => list.scrollTop))
    .toBeGreaterThan(200);
  await page.mouse.up();
  await expect
    .poll(async () => (await saved(page)).boards[0].id)
    .not.toBe("board-0");
  const workspace = await saved(page);
  expect(workspace.boards.map((board) => board.id).sort()).toEqual(
    entries.map((board) => board.id).sort(),
  );
  expect(workspace.activeId).toBe("board-1");
});

test("a failed save leaves both displayed and persisted board order unchanged", async ({
  page,
}) => {
  await seed(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "whole-board-workspace")
        throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    };
  });
  await dragTo(page, "board-0", "board-2");
  await expect(page.locator(".toast")).toContainText("저장 공간이 부족");
  await expect
    .poll(() => order(page))
    .toEqual(["board-0", "board-1", "board-2"]);
  expect((await saved(page)).boards.map((board) => board.id)).toEqual([
    "board-0",
    "board-1",
    "board-2",
  ]);
});

test("mobile taps switch boards and ordinary swipes scroll without reordering", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:5192",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const entries = Array.from({ length: 24 }, (_, index) => ({
    ...boards[0],
    id: `board-${index}`,
    doc: { ...boards[0].doc, title: `보드 ${index + 1}` },
  }));
  await seed(page, entries);
  const open = () =>
    page.getByRole("button", { name: "보드 목록", exact: true }).click();
  await open();
  const list = page.locator(".saved-boards-panel .reorderable-board-list");
  await expect(page.locator(".board-reorder-handle")).toHaveCount(0);
  const first = (await list
    .locator('[data-board-id="board-0"] [data-board-order-target]')
    .boundingBox())!;
  await page.touchscreen.tap(
    first.x + first.width / 2,
    first.y + first.height / 2,
  );
  await expect(page.locator(".panel-boards")).toHaveCount(0);
  expect((await saved(page)).activeId).toBe("board-0");
  await open();
  const from = (await list
    .locator('[data-board-id="board-4"] [data-board-order-target]')
    .boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const x = from.x + from.width / 2,
    y = from.y + from.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let step = 1; step <= 10; step++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - (220 * step) / 10 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() =>
      page.locator(".panel-boards").evaluate((panel) => panel.scrollTop),
    )
    .toBeGreaterThan(60);
  await expect(list.locator(".is-board-dragging")).toHaveCount(0);
  expect((await saved(page)).boards.map((board) => board.id)).toEqual(
    entries.map((board) => board.id),
  );
  expect((await saved(page)).activeId).toBe("board-0");
  await context.close();
});
