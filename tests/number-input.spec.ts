import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator("#node-note").click();
});

test("numeric fields allow clearing and entering a replacement without injecting minimum values", async ({
  page,
}) => {
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  await font.fill("");
  await expect(font).toHaveValue("");
  await font.pressSequentially("32");
  await expect(font).toHaveValue("32");
  await expect(page.locator("#node-note")).toHaveCSS(
    "--item-font-size",
    "32px",
  );
  const width = page.getByRole("spinbutton", { name: "너비", exact: true });
  await width.fill("");
  await width.pressSequentially("3");
  await expect(width).toHaveValue("3");
  await width.pressSequentially("20");
  await expect(width).toHaveValue("320");
  await width.press("Enter");
  await expect(width).toHaveValue("320");
  const line = page.getByRole("spinbutton", {
    name: "항목 줄 간격",
    exact: true,
  });
  await line.fill("");
  await line.pressSequentially("1.4");
  await expect(line).toHaveValue("1.4");
  await line.press("Enter");
  await expect(line).toHaveValue("1.4");
});

test("out-of-range drafts clamp only on blur or Enter, and an empty draft restores the last value", async ({
  page,
}) => {
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  await font.fill("1");
  await expect(font).toHaveValue("1");
  await font.press("Enter");
  await expect(font).toHaveValue("2");
  await font.fill("500");
  await expect(font).toHaveValue("500");
  await page.getByRole("spinbutton", { name: "높이", exact: true }).focus();
  await expect(font).toHaveValue("300");
  await font.fill("");
  await font.press("Enter");
  await expect(font).toHaveValue("300");
  await expect(page.locator("#node-note")).toHaveCSS(
    "--item-font-size",
    "300px",
  );
});

test("board defaults, background spacing and drawing widths share draft-friendly numeric input", async ({
  page,
}) => {
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  const size = page.getByRole("spinbutton", {
    name: "보드 기본 글자 크기",
    exact: true,
  });
  await size.fill("");
  await expect(size).toHaveValue("");
  await size.pressSequentially("24");
  await size.press("Enter");
  await expect(size).toHaveValue("24");
  await page.getByTitle("보드 배경 설정", { exact: true }).click();
  const spacing = page.getByRole("spinbutton", {
    name: "배경 패턴 간격",
    exact: true,
  });
  await spacing.fill("");
  await spacing.pressSequentially("2");
  await expect(spacing).toHaveValue("2");
  await spacing.pressSequentially("8");
  await expect(spacing).toHaveValue("28");
  await spacing.press("Enter");
  await expect(spacing).toHaveValue("28");
});
