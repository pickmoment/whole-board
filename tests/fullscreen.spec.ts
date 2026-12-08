import { expect, test } from "@playwright/test";

test("top-right toggles fullscreen without fitting while bottom-right still fits", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("확대", { exact: true }).click();
  const zoom = await page
    .getByTitle("100%로 보기", { exact: true })
    .textContent();
  const enter = page.getByRole("button", {
    name: "전체 화면 보기",
    exact: true,
  });
  await enter.click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.fullscreenElement === document.documentElement,
      ),
    )
    .toBe(true);
  const exit = page.getByRole("button", {
    name: "전체 화면 나가기",
    exact: true,
  });
  await expect(exit).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTitle("100%로 보기", { exact: true })).toHaveText(
    zoom!,
  );
  await exit.click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
  await expect(enter).toHaveAttribute("aria-pressed", "false");
  await page.getByTitle("화면에 맞추기 (0)", { exact: true }).click();
  await expect(page.getByTitle("100%로 보기", { exact: true })).not.toHaveText(
    zoom!,
  );
});

test("external fullscreen exit synchronizes the toggle state", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "전체 화면 보기", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(
    page.getByRole("button", { name: "전체 화면 보기", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("fullscreen request failures give feedback without changing the toggle", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () =>
      Promise.reject(new Error("Denied"));
  });
  await page.goto("/");
  const button = page.getByRole("button", {
    name: "전체 화면 보기",
    exact: true,
  });
  await button.click();
  await expect(page.locator(".toast")).toContainText(
    "전체 화면으로 전환하지 못했습니다",
  );
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

for (const width of [1440, 768, 390]) {
  test(`AI panel remains available when entering and leaving fullscreen at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#ai=true");
    const launcher = page.getByRole("button", {
      name: "AI 작성·수정",
      exact: true,
    });
    await launcher.click();
    await expect(page.locator(".ai-panel")).toBeVisible();
    await page
      .getByRole("button", { name: "전체 화면 보기", exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => !!document.fullscreenElement))
      .toBe(true);
    await expect(page.locator(".ai-panel")).toBeVisible();
    const box = (await page.locator(".ai-panel").boundingBox())!;
    const viewport = await page.evaluate(() => ({
      w: innerWidth,
      h: innerHeight,
    }));
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.w + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.h + 1);
    await page
      .getByRole("button", { name: "AI 패널 닫기", exact: true })
      .click();
    await launcher.click();
    await expect(page.locator(".ai-panel")).toBeVisible();
    await page.screenshot({
      path: `/tmp/whole-board-fullscreen-ai-${width}.png`,
    });
    await page
      .getByRole("button", { name: "전체 화면 나가기", exact: true })
      .click();
    await expect(page.locator(".ai-panel")).toBeVisible();
  });
}

test("journey playback retains fullscreen control and the current scene", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "전체 화면 여정",
        nodes: [],
        edges: [],
        scenes: [
          { id: "one", title: "첫 장면", x: 0, y: 0, w: 800, h: 600 },
          { id: "two", title: "둘째 장면", x: 1000, y: 0, w: 800, h: 600 },
        ],
      }),
    ),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await page.getByRole("button", { name: "다음 장면", exact: true }).click();
  await page
    .getByRole("button", { name: "전체 화면 보기", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await page
    .getByRole("button", { name: "전체 화면 나가기", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(false);
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await expect(page.locator(".zoom-controls")).toHaveCount(0);
});
