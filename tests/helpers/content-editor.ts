import type { Page } from "@playwright/test";

export async function editItemContent(page: Page, text: string) {
  await page
    .locator(".inspector")
    .getByRole("button", { name: "내용 편집", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  await dialog
    .getByRole("textbox", { name: "항목 내용", exact: true })
    .fill(text);
  await dialog.getByRole("button", { name: "적용", exact: true }).click();
}
