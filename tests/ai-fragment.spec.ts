import { expect, test } from "@playwright/test";

for (const url of ["/", "/?ai=true", "/#ai=false", "/#ai=1", "/#ai=True"]) {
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
for (const url of [
  "/#ai=true",
  "/#mode=board&ai=true",
  "/?mode=board#ai=true",
]) {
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
  await page.goto("/#ai=true");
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

test("changing the AI fragment updates the UI without reloading or losing the board", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "보드 이름" }).fill("유지할 보드");
  await page.evaluate(() => {
    location.hash = "ai=true";
  });
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await expect(page.locator(".ai-panel")).toBeVisible();
  await page.evaluate(() => {
    location.hash = "ai=false";
  });
  await expect(
    page.locator(".ai-launcher,.ai-panel,.ai-board-review"),
  ).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    "유지할 보드",
  );
  await page.evaluate(() => {
    location.hash = "ai=true";
  });
  await expect(page.locator(".ai-launcher")).toBeVisible();
  await expect(page.locator(".ai-panel")).toHaveCount(0);
});

test("AI and board data share the fragment and importing removes only the board payload", async ({
  page,
  context,
}) => {
  await page.goto("/#ai=true");
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("whole-board-workspace")),
    )
    .not.toBeNull();
  const result = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = { title: "프래그먼트 공유", nodes: [], edges: [] };
    const url = await createShareUrl(
      doc,
      new URL("/#ai=true&mode=board", location.href).href,
    );
    const params = new URLSearchParams(new URL(url).hash.slice(1));
    const payload = params.get("board")!;
    return {
      url,
      restored: await readShareHash(new URL(url).hash),
      legacy: await readShareHash(`#board=${payload}`),
      reordered: await readShareHash(`#board=${payload}&ai=true`),
    };
  });
  const expected = { title: "프래그먼트 공유", nodes: [], edges: [] };
  expect(result.restored).toEqual(expected);
  expect(result.legacy).toEqual(expected);
  expect(result.reordered).toEqual(expected);
  const receiver = await context.newPage();
  await receiver.goto(result.url);
  await expect(
    receiver.getByRole("textbox", { name: "보드 이름" }),
  ).toHaveValue(expected.title);
  await expect(receiver.locator(".ai-launcher")).toBeVisible();
  const fragment = await receiver.evaluate(() =>
    Object.fromEntries(new URLSearchParams(location.hash.slice(1))),
  );
  expect(fragment).toEqual({ ai: "true", mode: "board" });
  const count = await receiver.evaluate(
    () =>
      JSON.parse(localStorage.getItem("whole-board-workspace")!).boards.length,
  );
  await receiver.reload();
  await expect(
    receiver.getByRole("textbox", { name: "보드 이름" }),
  ).toHaveValue(expected.title);
  await expect(receiver.locator(".ai-launcher")).toBeVisible();
  expect(
    await receiver.evaluate(
      () =>
        JSON.parse(localStorage.getItem("whole-board-workspace")!).boards
          .length,
    ),
  ).toBe(count);
});
