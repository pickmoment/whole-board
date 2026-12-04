import { expect, test } from "@playwright/test";

for (const url of ["/", "/?ai=false", "/?ai=1", "/?ai=True", "/#ai=true"]) {
  test(`AI stays hidden at ${url}`, async ({ page }) => {
    await page.goto(url);
    await expect(
      page.getByRole("textbox", { name: "보드 이름" }),
    ).toBeVisible();
    await expect(
      page.locator(".ai-launcher,.ai-panel,.ai-board-review"),
    ).toHaveCount(0);
  });
}
for (const url of ["/?ai=true", "/?mode=board&ai=true"]) {
  test(`AI opens only when enabled at ${url}`, async ({ page }) => {
    await page.goto(url);
    await page
      .getByRole("button", { name: "AI 작성·수정", exact: true })
      .click();
    await expect(page.locator(".ai-panel")).toBeVisible();
    await page
      .getByRole("button", { name: "AI 패널 닫기", exact: true })
      .click();
    await expect(page.locator(".ai-panel")).toHaveCount(0);
  });
}

test("the default proxy includes v1, migrates the previous default and preserves custom addresses", async ({
  page,
}) => {
  await page.goto("/?ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "AI API 기본 주소" }),
  ).toHaveValue("https://ecp-cors-proxy.flava-cloud-dev.com/genai/v1");
  const migrated = await page.evaluate(async () => {
    const { loadAISettings, AI_SETTINGS_KEY } = await import("/src/lib/ai.ts");
    const settings = {
      baseUrl: "https://ecp-cors-proxy.flava-cloud-dev.com/genai/",
      token: "test-token",
      model: "test-model",
      apiType: "responses",
      effort: "default",
    };
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
    const previous = loadAISettings();
    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({
        ...settings,
        baseUrl: "https://custom.example.test/v1",
      }),
    );
    return { previous, custom: loadAISettings() };
  });
  expect(migrated.previous).toMatchObject({
    baseUrl: "https://ecp-cors-proxy.flava-cloud-dev.com/genai/v1",
    token: "test-token",
    model: "test-model",
  });
  expect(migrated.custom.baseUrl).toBe("https://custom.example.test/v1");
});
