import { expect, test } from "@playwright/test";
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("standard copy/paste preserves groups, internal edges and text editing", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page.keyboard.press("Control+g");
  await page.keyboard.press(`${mod}+c`);
  await page.keyboard.press(`${mod}+v`);
  await expect(page.locator(".board-node")).toHaveCount(12);
  await expect(page.locator(".node-selected")).toHaveCount(2);
  await expect(page.locator(".edge-path")).toHaveCount(3);
  await page.keyboard.press(`${mod}+v`);
  await expect(page.locator(".board-node")).toHaveCount(14);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator(".board-node")).toHaveCount(12);
  await page.locator("#node-label").dblclick();
  const editor = page.locator("#node-label textarea");
  await editor.fill("복사할 텍스트");
  await editor.press(`${mod}+a`);
  await editor.press(`${mod}+c`);
  // Collapse the selection at its end on both macOS and other platforms.
  await editor.press("ArrowRight");
  await editor.press(`${mod}+v`);
  await expect(editor).toHaveValue("복사할 텍스트복사할 텍스트");
  await expect(page.locator(".board-node")).toHaveCount(12);
});

test("deleting a board confirms its contents, preserves other boards and handles the last board", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "보드 이름", exact: true })
    .fill("보관할 보드");
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .last()
    .click();
  await page.locator(".new-board-modal input").fill("지울 보드");
  await page.getByRole("button", { name: "새 보드 시작", exact: true }).click();
  await page
    .getByRole("button", { name: "지울 보드 보드 삭제", exact: true })
    .click({ force: true });
  await expect(page.locator(".delete-board-modal")).toContainText("0개의 항목");
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(page.locator(".board-nav")).toHaveCount(2);
  await page
    .getByRole("button", { name: "지울 보드 보드 삭제", exact: true })
    .click({ force: true });
  await page.getByRole("button", { name: "보드 삭제", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue("보관할 보드");
  await expect(page.locator(".board-node")).toHaveCount(10);
  await page.reload();
  await expect(page.locator(".board-nav")).toHaveCount(1);
  await page
    .getByRole("button", { name: "보관할 보드 보드 삭제", exact: true })
    .click({ force: true });
  await page.getByRole("button", { name: "보드 삭제", exact: true }).click();
  await expect(page.locator(".board-nav")).toHaveCount(1);
  await expect(page.locator(".board-node")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".board-node")).toHaveCount(0);
});

test("selection menu follows selected items and stays in the canvas", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  const canvas = (await page.locator(".canvas").boundingBox())!,
    menu = (await page.locator(".multiselect-bar").boundingBox())!,
    selection = (await page.locator(".group-selection").boundingBox())!;
  expect(menu.x).toBeGreaterThanOrEqual(canvas.x);
  expect(menu.x + menu.width).toBeLessThanOrEqual(canvas.x + canvas.width);
  expect(menu.y + menu.height).toBeLessThan(canvas.y + canvas.height - 30);
  const gap = Math.max(
    menu.y - selection.y - selection.height,
    selection.y - menu.y - menu.height,
    0,
  );
  expect(gap).toBeLessThan(35);
});
