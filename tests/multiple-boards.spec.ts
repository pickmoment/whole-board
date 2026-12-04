import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
async function createBoard(page: Page, title: string) {
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .last()
    .click();
  await page.locator(".new-board-modal input").fill(title);
  await page.getByRole("button", { name: "새 보드 시작", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    title,
  );
}

test("boards keep separate content through rapid creation, switching and reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "보드 이름" }).fill("첫 번째 생각");
  await createBoard(page, "두 번째 생각");
  await expect(page.locator(".board-list .board-nav")).toHaveCount(2);
  await expect(page.locator(".board-node")).toHaveCount(0);
  await page.locator(".canvas").dblclick({ position: { x: 500, y: 400 } });
  await page.locator("textarea.inline-editor").fill("두 번째 보드의 메모");
  await page.locator("textarea.inline-editor").press("Control+Enter");
  await createBoard(page, "세 번째 생각");
  await page
    .locator(".board-list .board-nav")
    .filter({ hasText: "첫 번째 생각" })
    .click();
  await expect(page.locator(".board-node")).toHaveCount(10);
  await page
    .locator(".board-list .board-nav")
    .filter({ hasText: "두 번째 생각" })
    .click();
  await expect(page.locator(".board-node")).toHaveCount(1);
  await expect(page.locator(".board-node")).toContainText(
    "두 번째 보드의 메모",
  );
  await page.reload();
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    "두 번째 생각",
  );
  await expect(page.locator(".board-list .board-nav")).toHaveCount(3);
  await expect(page.locator(".board-node")).toContainText(
    "두 번째 보드의 메모",
  );
});

test("legacy single-board content becomes the first saved board without being lost", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("legacy-seeded")) return;
    sessionStorage.setItem("legacy-seeded", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "기존 보드",
        nodes: [
          {
            id: "old",
            type: "text",
            x: 100,
            y: 100,
            w: 300,
            h: 80,
            text: "잃어버리면 안 되는 메모",
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
  await expect(page.locator("#node-old")).toHaveText("잃어버리면 안 되는 메모");
  await createBoard(page, "새로운 보드");
  await page
    .locator(".board-list .board-nav")
    .filter({ hasText: "기존 보드" })
    .click();
  await expect(page.locator("#node-old")).toHaveText("잃어버리면 안 되는 메모");
  await page.reload();
  await expect(page.locator("#node-old")).toHaveText("잃어버리면 안 되는 메모");
});

test("mobile board chooser can create and switch boards", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByTitle("보드 목록", { exact: true }).click();
  await expect(page.locator(".panel-boards")).toBeVisible();
  await page.locator(".saved-boards-panel .create-board-action").click();
  await page.locator(".new-board-modal input").fill("모바일 노트");
  await page.getByRole("button", { name: "새 보드 시작", exact: true }).click();
  await page.getByTitle("보드 목록", { exact: true }).click();
  await page
    .locator(".saved-boards-panel .saved-board-row > button:first-child")
    .filter({ hasText: "가능성이 자라는 곳" })
    .click();
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    "가능성이 자라는 곳",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
