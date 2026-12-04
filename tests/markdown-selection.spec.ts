import { expect, test } from "@playwright/test";

const markdown =
  "# 제목\n\n**굵게**와 *강조*, `코드`\n\n- 항목 하나\n- [x] 완료\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[안전한 링크](https://example.com)";
test("Markdown renders after editing and preserves its source when reopened", async ({
  page,
}) => {
  await page.goto("/");
  const node = page.locator("#node-label");
  await node.dblclick();
  await node.locator("textarea").fill(markdown);
  await node.locator("textarea").press("Control+Enter");
  await expect(node.locator("h1")).toHaveText("제목");
  await expect(node.locator("strong")).toHaveText("굵게");
  await expect(node.locator("code")).toHaveText("코드");
  await expect(node.locator("table")).toHaveCount(1);
  await expect(node.locator("input[type=checkbox]")).toBeChecked();
  await node.dblclick({ position: { x: 35, y: 20 } });
  await expect(node.locator("textarea")).toHaveValue(markdown);
  await node
    .locator("textarea")
    .fill(
      '<img src=x onerror="window.markdownExecuted=true">\n\n[bad](javascript:alert(1))',
    );
  await node.locator("textarea").press("Control+Enter");
  await expect(node.locator("img")).toHaveCount(0);
  expect(
    await page.evaluate(() => Boolean((window as any).markdownExecuted)),
  ).toBe(false);
  expect(await node.locator("a").getAttribute("href")).not.toMatch(
    /^javascript:/,
  );
});

test("background drag selects a region while Space drag moves the board", async ({
  page,
}) => {
  await page.goto("/");
  const first = page.locator("#node-step1"),
    second = page.locator("#node-step2");
  const a = (await first.boundingBox())!,
    b = (await second.boundingBox())!;
  const transform = await page.locator(".world").getAttribute("style");
  await page.mouse.move(a.x - 10, a.y - 10);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width + 10, b.y + b.height + 10, { steps: 8 });
  await expect(page.locator(".selection-marquee")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".selection-marquee")).toHaveCount(0);
  await expect(page.locator(".board-node.node-selected")).toHaveCount(2);
  await expect(first).toHaveClass(/node-selected/);
  await expect(second).toHaveClass(/node-selected/);
  expect(await page.locator(".world").getAttribute("style")).toBe(transform);
  await page.keyboard.down("Space");
  await page.mouse.move(800, 820);
  await page.mouse.down();
  await page.mouse.move(850, 850, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  expect(await page.locator(".world").getAttribute("style")).not.toBe(
    transform,
  );
  await expect(page.locator(".board-node")).toHaveCount(10);
});

test("Shift adds an area to the existing selection", async ({ page }) => {
  await page.goto("/");
  await page.locator("#node-note").click();
  await page.keyboard.down("Shift");
  const a = (await page.locator("#node-step1").boundingBox())!;
  await page.mouse.move(a.x - 8, a.y - 8);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width + 8, a.y + a.height + 8, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.locator(".board-node.node-selected")).toHaveCount(2);
  await expect(page.locator("#node-note")).toHaveClass(/node-selected/);
  await expect(page.locator("#node-step1")).toHaveClass(/node-selected/);
});

test("all newly added template nodes start selected and move together", async ({
  page,
}) => {
  await page.goto("/");
  const originalIds = await page
    .locator(".board-node")
    .evaluateAll((nodes) => nodes.map((n) => n.id));
  await page.getByRole("button", { name: "템플릿 라이브러리" }).click();
  await page
    .locator(".template-card")
    .filter({ hasText: "브레인스토밍" })
    .click();
  const selected = page.locator(".board-node.node-selected");
  await expect(selected).toHaveCount(8);
  const before = await selected.evaluateAll((nodes) =>
    nodes.map((n) => ({
      id: n.id,
      x: parseFloat((n as HTMLElement).style.left),
      y: parseFloat((n as HTMLElement).style.top),
    })),
  );
  expect(before.every((n) => !originalIds.includes(n.id))).toBe(true);
  const title = selected.filter({ hasText: "브레인스토밍" });
  const rect = (await title.boundingBox())!;
  await page.mouse.move(rect.x + 30, rect.y + 20);
  await page.mouse.down();
  await page.mouse.move(rect.x + 90, rect.y + 60, { steps: 6 });
  await page.mouse.up();
  const after = await selected.evaluateAll((nodes) =>
    nodes.map((n) => ({
      id: n.id,
      x: parseFloat((n as HTMLElement).style.left),
      y: parseFloat((n as HTMLElement).style.top),
    })),
  );
  expect(after.length).toBe(before.length);
  const dx = after[0].x - before[0].x,
    dy = after[0].y - before[0].y;
  expect(dx).toBeGreaterThan(0);
  expect(dy).toBeGreaterThan(0);
  after.forEach((n, i) => {
    expect(n.x - before[i].x).toBeCloseTo(dx);
    expect(n.y - before[i].y).toBeCloseTo(dy);
  });
});
