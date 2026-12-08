import { expect, test } from "@playwright/test";

for (const width of [320, 390, 600, 601, 640, 641, 680, 681, 901, 1351, 1440]) {
  test(`editing controls remain reachable without overlaps at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const toolbar = page.getByRole("toolbar", { name: "보드 편집 도구" });
    await expect(toolbar).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // Visible is not enough: clipped tools and controls covered by other chrome
    // still satisfy toBeVisible(), but cannot be used with a pointer.
    const unreachable = await page
      .locator(
        ".floating-toolbar button, .canvas-top-right button, .bottom-left button:enabled, .bottom-right button, .board-actions button",
      )
      .evaluateAll((buttons) =>
        buttons.flatMap((button) => {
          const rect = button.getBoundingClientRect();
          if (!rect.width || !rect.height) return [];
          const hit = document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          );
          return rect.left >= 0 &&
            rect.right <= innerWidth &&
            button.contains(hit)
            ? []
            : [
                button.getAttribute("aria-label") ||
                  button.getAttribute("title") ||
                  button.textContent,
              ];
        }),
      );
    expect(unreachable).toEqual([]);
    await expect(toolbar.getByRole("button")).toHaveCount(19);
    await page
      .getByRole("button", { name: "마인드맵 추가", exact: true })
      .click();
    await expect(page.locator(".node-mindmap")).toHaveCount(1);
  });
}

test("toolbar supports keyboard navigation and exposes the active tool", async ({
  page,
}) => {
  await page.goto("/");
  const toolbar = page.getByRole("toolbar", { name: "보드 편집 도구" });
  const select = toolbar.getByRole("button", { name: "선택", exact: true });
  await select.focus();
  await expect(select).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(
    toolbar.getByRole("button", { name: "이동", exact: true }),
  ).toBeFocused();
  await expect(select).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("End");
  await expect(
    toolbar.getByRole("button", { name: "도구 모음 접기", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(select).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(
    toolbar.getByRole("button", { name: "텍스트", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(select).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("button", { name: "도움말 및 단축키", exact: true })
    .click();
  await expect(page.locator(".help-modal")).toBeVisible();
});

for (const width of [320, 390, 1440]) {
  test(`toolbar collapse preserves the current tool and remembers the preference at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const toolbar = page.getByRole("toolbar", { name: "보드 편집 도구" });
    await toolbar.getByRole("button", { name: "텍스트", exact: true }).click();
    const expanded = (await toolbar.boundingBox())!;
    await toolbar
      .getByRole("button", { name: "도구 모음 접기", exact: true })
      .click();
    await expect(page.locator("#board-toolbar-tools")).toBeHidden();
    await expect(toolbar.locator(".toolbar-current")).toHaveAttribute(
      "aria-label",
      "현재 도구: 텍스트",
    );
    await expect(toolbar.locator(".toolbar-current")).toHaveText("");
    await expect(page.locator(".canvas")).toHaveClass(/tool-text/);
    const collapsed = (await toolbar.boundingBox())!;
    expect(collapsed.width).toBeLessThan(expanded.width);
    await expect(page.locator(".canvas-top-right")).not.toContainText(
      /개의 요소/,
    );
    const utilities = (await page.locator(".canvas-top-right").boundingBox())!;
    expect(collapsed.x + collapsed.width).toBeLessThanOrEqual(utilities.x);
    expect(
      Math.abs(
        collapsed.y + collapsed.height / 2 - utilities.y - utilities.height / 2,
      ),
    ).toBeLessThan(3);

    expect(collapsed.x).toBeGreaterThanOrEqual(0);
    expect(collapsed.x + collapsed.width).toBeLessThanOrEqual(width);
    await page.keyboard.press("v");
    await expect(toolbar.locator(".toolbar-current")).toHaveAttribute(
      "aria-label",
      "현재 도구: 선택",
    );
    const expand = toolbar.getByRole("button", {
      name: "도구 모음 펼치기",
      exact: true,
    });
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expand.focus();
    await page.keyboard.press("ArrowRight");
    await expect(expand).toBeFocused();
    await page.getByRole("button", { name: "보드 검색", exact: true }).click();
    await expect(page.locator(".board-search")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.locator("#board-toolbar-tools")).toBeHidden();
    await expand.click();
    await expect(page.locator("#board-toolbar-tools")).toBeVisible();
    await expect(toolbar.getByRole("button")).toHaveCount(19);
    await page.reload();
    await expect(page.locator("#board-toolbar-tools")).toBeVisible();
  });
}
