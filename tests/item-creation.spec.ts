import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  for (const kind of ["math", "mermaid"] as const) {
    test(`${kind} creation is centered, previews locally and adds once at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() =>
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "새 항목",
            font: "d2coding",
            nodes: [],
            edges: [],
          }),
        ),
      );
      await page.goto("/");
      const trigger = page.getByRole("button", {
        name: kind === "math" ? "수식과 그래프" : "Mermaid 다이어그램",
        exact: true,
      });
      await trigger.click();
      const dialog = page.getByRole("dialog", {
        name: kind === "math" ? "수식과 그래프 추가" : "Mermaid 추가",
        exact: true,
      });
      await expect(dialog).toBeVisible();
      await expect(page.locator(".library-panel")).toHaveCount(0);
      const box = (await dialog.boundingBox())!;
      expect(box.x + box.width / 2).toBeCloseTo(viewport.width / 2, 0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      await expect(page.locator(".board-node")).toHaveCount(0);
      await dialog.getByRole("button", { name: "취소", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator(".board-node")).toHaveCount(0);
      await trigger.click();
      if (kind === "math") {
        const input = page.locator("#math-input");
        await input.fill("sqrt(81)");
        await expect(dialog.locator(".live-result")).toHaveText("9");
        await page.screenshot({
          path: `/tmp/whole-board-math-create-${viewport.width}.png`,
          animations: "disabled",
        });
        await input.press("Control+Enter");
      } else {
        await dialog
          .getByRole("button", { name: "시퀀스", exact: true })
          .click();
        const code = dialog.getByRole("textbox", {
          name: "Mermaid 코드",
          exact: true,
        });
        await expect(code).toHaveValue(/sequenceDiagram/);
        await code.fill("flowchart LR\n A[New diagram] --> B[Done]");
        if (viewport.width < 680)
          await dialog
            .getByRole("tab", { name: "미리보기", exact: true })
            .click();
        await expect(dialog.locator(".mermaid-content svg")).toBeVisible();
        await expect(dialog.locator(".mermaid-content svg")).toContainText(
          "New diagram",
        );
        await page.screenshot({
          path: `/tmp/whole-board-mermaid-create-${viewport.width}.png`,
          animations: "disabled",
        });
        await dialog
          .getByRole("button", { name: "다이어그램 추가", exact: true })
          .click();
      }
      await expect(dialog).toHaveCount(0);
      await expect(page.locator(".board-node")).toHaveCount(1);
      await expect(
        page.locator(kind === "math" ? ".node-math" : ".node-mermaid"),
      ).toBeVisible();
      await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
      await expect(page.locator(".board-node")).toHaveCount(0);
    });
  }
}

test("math creation preserves function reference, graph insertion and cancellation via Escape", async ({
  page,
}) => {
  await page.goto("/");
  const count = await page.locator(".board-node").count();
  const trigger = page.getByRole("button", {
    name: "수식과 그래프",
    exact: true,
  });
  await trigger.click();
  const input = page.locator("#math-input");
  await input.fill("sin(x)");
  await expect(page.getByRole("dialog").locator(".graph-svg")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".board-node")).toHaveCount(count);
  await trigger.click();
  await input.fill("sin(x)");
  await page
    .getByRole("button", { name: "그래프를 보드에 추가", exact: true })
    .click();
  await expect(page.locator(".board-node")).toHaveCount(count + 1);
  await expect(page.locator(".node-selected.node-graph")).toBeVisible();
});
