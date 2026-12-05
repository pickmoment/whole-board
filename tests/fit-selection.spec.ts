import { expect, test, type Page } from "@playwright/test";
import { selectionBounds } from "../src/lib/selection-geometry";

const nodes = [
  {
    id: "a",
    type: "rect",
    x: 100,
    y: 150,
    w: 200,
    h: 120,
    rotation: 25,
    text: "A",
    color: "#fff",
  },
  {
    id: "b",
    type: "rect",
    x: 450,
    y: 250,
    w: 180,
    h: 100,
    text: "B",
    color: "#fff",
  },
  {
    id: "far",
    type: "rect",
    x: 5000,
    y: 4000,
    w: 300,
    h: 200,
    text: "먼 항목",
    color: "#fff",
  },
];
const camera = (page: Page) =>
  page.locator(".world").evaluate((el) => {
    const matrix = new DOMMatrix((el as HTMLElement).style.transform);
    return { x: matrix.e, y: matrix.f, zoom: matrix.a };
  });
async function expectFits(page: Page, count: number) {
  const canvas = (await page.locator(".canvas").boundingBox())!;
  const bounds = selectionBounds(
    nodes.slice(0, count) as Parameters<typeof selectionBounds>[0],
  )!;
  const zoom = Math.max(
    0.15,
    Math.min(
      1.2,
      (canvas.width - 140) / bounds.w,
      (canvas.height - 140) / bounds.h,
    ),
  );
  await expect.poll(async () => (await camera(page)).zoom).toBeCloseTo(zoom, 4);
  const actual = await camera(page);
  expect(actual.x).toBeCloseTo(
    canvas.width / 2 - (bounds.x + bounds.w / 2) * zoom,
    3,
  );
  expect(actual.y).toBeCloseTo(
    canvas.height / 2 - (bounds.y + bounds.h / 2) * zoom,
    3,
  );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (nodes) =>
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "fit",
          boards: [
            {
              id: "fit",
              view: { x: 0, y: 0, zoom: 1 },
              doc: { title: "선택 화면 맞춤", nodes, edges: [] },
            },
          ],
        }),
      ),
    nodes,
  );
  await page.goto("/");
});

test("fit button centers one selected rotated item and Shift-click still fits the entire board", async ({
  page,
}) => {
  await page.locator("#node-a").click();
  const fit = page.getByRole("button", { name: /선택 항목 화면에 맞추기/ });
  await fit.click();
  await expectFits(page, 1);
  await expect(page.locator("#node-a")).toHaveClass(/node-selected/);
  await fit.click({ modifiers: ["Shift"] });
  await expectFits(page, 3);
});

test("zero fits multiple selected items, Shift-zero fits all, and no selection keeps full-board fitting", async ({
  page,
}) => {
  await page.locator("#node-a").click();
  await page.locator("#node-b").click({ modifiers: ["Shift"] });
  await expect(
    page
      .locator(".multiselect-bar")
      .getByRole("button", { name: "내용 맞춤", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("0");
  await expectFits(page, 2);
  await expect(page.locator(".node-selected")).toHaveCount(2);
  await page.keyboard.press("Shift+0");
  await expectFits(page, 3);
  await page.keyboard.press("Escape");
  await page.getByTitle("확대", { exact: true }).click();
  await page.getByTitle("화면에 맞추기 (0)", { exact: true }).click();
  await expectFits(page, 3);
});
