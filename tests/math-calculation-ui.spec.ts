import { expect, test, type Page } from "@playwright/test";
async function seed(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("whole-board-workspace")) return;
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "math",
        boards: [
          {
            id: "math",
            view: { x: 0, y: 0, zoom: 1 },
            doc: {
              title: "수식 편집",
              font: "d2coding",
              nodes: [
                {
                  id: "math",
                  type: "math",
                  x: 30,
                  y: 180,
                  w: 300,
                  h: 160,
                  text: "sqrt(144)",
                  color: "#ffffff",
                },
              ],
              edges: [],
            },
          },
        ],
      }),
    );
  });
  await page.goto("/");
  await expect(page.locator("#node-math .math-result")).toContainText("12");
  await page.locator("#node-math").click();
}

for (const width of [1440, 390]) {
  test(`calculation rows chain, recalculate, save, reload and cancel at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await seed(page);
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    const dialog = page.getByRole("dialog", {
      name: "수식과 그래프 편집",
      exact: true,
    });
    await dialog.locator("#math-input").fill("100 * 2");
    await dialog.locator("#math-input").press("Enter");
    const second = dialog.getByRole("combobox", {
      name: "계산 2줄",
      exact: true,
    });
    await expect(second).toBeFocused();
    await second.fill("+ 50");
    await second.press("Enter");
    const third = dialog.getByRole("combobox", {
      name: "계산 3줄",
      exact: true,
    });
    await third.fill("/ 5");
    await expect(dialog.locator(".calculation-line-result")).toHaveText([
      "= 200",
      "= 250",
      "= 50",
    ]);
    await dialog.locator("#math-input").fill("50 * 2");
    await expect(dialog.locator(".calculation-line-result")).toHaveText([
      "= 100",
      "= 150",
      "= 30",
    ]);
    await third.fill("ans / 0");
    await expect(
      dialog.getByRole("button", { name: "적용", exact: true }),
    ).toBeDisabled();
    await third.fill("/ 5");
    if (width === 1440)
      await page.screenshot({
        path: "/tmp/whole-board-multiline-calculation.png",
      });
    await third.press("Control+Enter");
    const node = page.locator("#node-math");
    await expect(dialog).toHaveCount(0);
    await expect(node.locator(".math-calculation-row .math-result")).toHaveText(
      ["= 100", "= 150", "= 30"],
    );
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("whole-board-workspace")!).boards[0]
              .doc.nodes[0].text,
        ),
      )
      .toBe("50 * 2\n+ 50\n/ 5");
    const svg = await page.evaluate(async () => {
      // @ts-expect-error Vite serves this source module in the browser.
      const { createBoardSvg } = await import("/src/lib/board-svg.ts");
      const doc = JSON.parse(localStorage.getItem("whole-board-workspace")!)
        .boards[0].doc;
      return createBoardSvg(doc);
    });
    expect(svg).toContain("math-calculation-card");
    expect(svg).toContain("= 150");
    expect(svg).toContain("= 30");
    await page.reload();
    await expect(node.locator(".math-calculation-row")).toHaveCount(3);
    await node.click();
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    await expect(third).toHaveValue("/ 5");
    await dialog.getByRole("button", { name: "2줄 삭제", exact: true }).click();
    await expect(dialog.locator(".calculation-line-result")).toHaveText([
      "= 100",
      "= 20",
    ]);
    await dialog.getByRole("button", { name: "취소", exact: true }).click();
    await expect(node.locator(".math-calculation-row")).toHaveCount(3);
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    await third.fill("/ 10");
    await third.press("Control+Enter");
    await expect(
      node.locator(".math-calculation-row .math-result").last(),
    ).toHaveText("= 15");
    await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    await expect(
      node.locator(".math-calculation-row .math-result").last(),
    ).toHaveText("= 30");
  });
}

test("multiline paste and autocomplete preserve calculation keyboard behavior", async ({
  page,
}) => {
  await seed(page);
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const input = page.locator("#math-input");
  await input.selectText();
  await input.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "25\n+ 11\nsqrt(ans)");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  const results = page.locator(".calculation-line-result");
  await expect(results).toHaveText(["= 25", "= 36", "= 6"]);
  const third = page.getByRole("combobox", { name: "계산 3줄", exact: true });
  await third.fill("an");
  await expect(page.getByRole("option", { name: /ans/ }).first()).toBeVisible();
  await third.press("Enter");
  await expect(third).toHaveValue("ans");
  await expect(page.locator(".calculation-input-row")).toHaveCount(3);
  await third.press("Enter");
  await expect(
    page.getByRole("combobox", { name: "계산 4줄", exact: true }),
  ).toBeFocused();
});
