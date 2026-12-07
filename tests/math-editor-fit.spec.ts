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
  test(`existing formula uses the creation editor, previews locally, cancels and applies once at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await seed(page);
    const node = page.locator("#node-math");
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    const dialog = page.getByRole("dialog", {
      name: "수식과 그래프 편집",
      exact: true,
    });
    await expect(dialog.locator(".math-reference")).toBeVisible();
    const input = dialog.locator("#math-input");
    await expect(input).toHaveValue("sqrt(144)");
    await input.fill("sqrt(81)");
    await expect(dialog.locator(".live-result")).toHaveText("9");
    await expect(node.locator(".math-expression")).toHaveText("sqrt(144)");
    await dialog.getByRole("button", { name: "취소", exact: true }).click();
    await expect(node.locator(".math-expression")).toHaveText("sqrt(144)");
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    await input.fill("2 inch to cm");
    await expect(dialog.locator(".live-result")).toContainText("5.08 cm");
    await input.press("Control+Enter");
    await expect(dialog).toHaveCount(0);
    await expect(node.locator(".math-expression")).toHaveText("2 inch to cm");
    await expect(node.locator(".math-result")).toContainText("5.08 cm");
    await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    await expect(node.locator(".math-expression")).toHaveText("sqrt(144)");
  });
}

test("the shared editor can switch a calculation to a graph and undo restores its original kind", async ({
  page,
}) => {
  await seed(page);
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "수식과 그래프 편집",
    exact: true,
  });
  await dialog.locator("#math-input").fill("sin(x)");
  await expect(dialog.locator(".graph-svg")).toBeVisible();
  await dialog.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-math")).toHaveClass(/node-graph/);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator("#node-math")).toHaveClass(/node-math/);
  await expect(page.locator("#node-math .math-expression")).toHaveText(
    "sqrt(144)",
  );
});

test("formula area and content fitting keep text readable and report the actual automatic font size", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-math");
  const modes = page.getByRole("group", {
    name: "수식 크기 조절 방식",
    exact: true,
  });
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  const actual = () =>
    node.locator(".math-item-content").evaluate((el) => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      return (
        parseFloat(
          getComputedStyle(el.querySelector(".math-expression")!).fontSize,
        ) * Math.hypot(matrix.a, matrix.b)
      );
    });
  await expect(font).toHaveAttribute("readonly", "");
  await expect
    .poll(async () =>
      Math.abs(Number(await font.inputValue()) - (await actual())),
    )
    .toBeLessThan(0.1);
  const before = Number(await font.inputValue());
  await page.getByRole("spinbutton", { name: "높이", exact: true }).fill("80");
  await expect
    .poll(async () => Number(await font.inputValue()))
    .toBeLessThan(before);
  await modes.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await expect(font).not.toHaveAttribute("readonly", "");
  await expect.poll(actual).toBeCloseTo(12, 0);
  const small = (await node.boundingBox())!;
  await font.fill("20");
  await font.press("Enter");
  await expect.poll(actual).toBeCloseTo(20, 0);
  await expect
    .poll(async () => (await node.boundingBox())!.height)
    .toBeGreaterThan(small.height);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("whole-board-workspace")!).boards[0]
            .doc.nodes[0].fontSize,
      ),
    )
    .toBe(20);
  await page.reload();
  await expect(node.locator(".math-result")).toContainText("12");
  await expect.poll(actual).toBeCloseTo(20, 0);
  await node.click();
  await expect(
    modes.getByRole("button", { name: "내용에 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await modes.getByRole("button", { name: "영역에 맞춤", exact: true }).click();
  await expect(font).toHaveAttribute("readonly", "");
});
