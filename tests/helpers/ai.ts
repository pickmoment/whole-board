import type { Page } from "@playwright/test";

export async function reviewAndApplyAI(page: Page) {
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  await page.getByRole("button", { name: "보드에 적용", exact: true }).click();
}
