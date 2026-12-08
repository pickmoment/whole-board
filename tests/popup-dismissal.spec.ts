import { expect, test } from "@playwright/test";

for (const [name, title] of [
  ["templates", "템플릿 라이브러리"],
  ["icons", "아이콘·이모지"],
  ["shapes", "도형"],
] as const) {
  test(`${name} closes outside and its own launcher still toggles it`, async ({
    page,
  }) => {
    await page.goto("/");
    const trigger =
      name === "templates"
        ? page.getByRole("button", { name: title, exact: true })
        : name === "shapes"
          ? page.getByRole("button", { name: title, exact: true })
          : page.getByTitle(title, { exact: true });
    await trigger.click();
    await expect(page.locator(".library-panel")).toBeVisible();
    await trigger.click();
    await expect(page.locator(".library-panel")).toHaveCount(0);
    await trigger.click();
    await expect(page.locator(".library-panel")).toBeVisible();
    await page.getByRole("textbox", { name: "보드 이름" }).click();
    await expect(page.locator(".library-panel")).toHaveCount(0);
    await expect(page.locator(".board-node")).toHaveCount(10);
  });
}

test("export menu closes on outside controls without disabling its trigger", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "내보내기", exact: true });
  await trigger.click();
  await expect(page.locator(".export-menu")).toBeVisible();
  await trigger.click();
  await expect(page.locator(".export-menu")).toHaveCount(0);
  await trigger.click();
  await page.getByRole("textbox", { name: "보드 이름" }).click();
  await expect(page.locator(".export-menu")).toHaveCount(0);
});

test("interacting inside a panel keeps it open; switching and Escape dismiss correctly", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("수식과 그래프", { exact: true }).click();
  await page.locator("#math-input").fill("sqrt(144)");
  await page.getByRole("tab", { name: "함수·상수", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "수식과 그래프 추가", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTitle("아이콘·이모지", { exact: true }).click();
  await expect(page.locator(".panel-icons")).toBeVisible();
  await page.getByRole("textbox", { name: "아이콘·이모지 검색" }).fill("사람");
  await page.keyboard.press("Escape");
  await expect(page.locator(".library-panel")).toHaveCount(0);
});

test("outside click hides properties while keeping the element selected", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-step1");
  await node.click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.getByRole("textbox", { name: "보드 이름" }).click();
  await expect(page.locator(".inspector")).toHaveCount(0);
  await expect(node).toHaveClass(/node-selected/);
  await node.click();
  await expect(page.locator(".inspector")).toBeVisible();
});

test("modal content stays open and backdrop click closes it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("도움말", { exact: true }).click();
  await page.locator(".help-modal h2").click();
  await expect(page.locator(".help-modal")).toBeVisible();
  await page.locator(".modal-backdrop").click({ position: { x: 12, y: 12 } });
  await expect(page.locator(".help-modal")).toHaveCount(0);
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .last()
    .click();
  await page.locator(".new-board-modal input").fill("제목 입력 중");
  await page.keyboard.press("Escape");
  await expect(page.locator(".new-board-modal")).toHaveCount(0);
});
