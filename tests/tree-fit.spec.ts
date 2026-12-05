import { waitForTextFonts } from "./helpers/fonts";
import { expect, test, type Page } from "@playwright/test";

async function seed(page: Page, text: string, scale = 1) {
  await page.addInitScript(
    ({ text, scale }) =>
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "treefit",
          boards: [
            {
              id: "treefit",
              view: { x: 250, y: 0, zoom: 1 },
              doc: {
                title: "트리 맞춤",
                nodes: [
                  {
                    id: "treefit",
                    type: "text",
                    variant: "tree",
                    x: 100,
                    y: 130,
                    w: 280,
                    h: 180,
                    scale,
                    text,
                    color: "#fff",
                    fontSize: 16,
                  },
                ],
                edges: [],
              },
            },
          ],
        }),
      ),
    { text, scale },
  );
  await page.goto("/");
  await waitForTextFonts(page.locator("#node-treefit .tree-memo-content"));
  await page.locator("#node-treefit").click({ position: { x: 2, y: 2 } });
}
const dimensions = (page: Page) =>
  page.locator("#node-treefit").evaluate((el) => ({
    w: parseFloat((el as HTMLElement).style.width),
    h: parseFloat((el as HTMLElement).style.height),
  }));
const outline = (page: Page) =>
  page.locator("#node-treefit .tree-memo-outliner").evaluate((el) => ({
    h: el.clientHeight,
    scrollH: el.scrollHeight,
    w: el.clientWidth,
    scrollW: el.scrollWidth,
  }));

test("height fit includes long outlines beyond the manual scrolling limit and tracks folding", async ({
  page,
}) => {
  await seed(
    page,
    "제목\n  긴 가지\n" +
      Array.from({ length: 35 }, (_, i) => `    항목 ${i + 1}`).join("\n") +
      "\n  마지막",
  );
  const before = await dimensions(page);
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await dimensions(page)).h)
    .toBeGreaterThan(900);
  expect((await dimensions(page)).w).toBe(before.w);
  const size = await outline(page);
  expect(size.scrollH).toBeLessThanOrEqual(size.h + 1);
  await page
    .locator("#node-treefit")
    .getByRole("button", { name: "긴 가지 접기", exact: true })
    .click();
  await expect.poll(async () => (await dimensions(page)).h).toBeLessThan(180);
  await page
    .locator("#node-treefit")
    .getByRole("button", { name: "긴 가지 펼치기", exact: true })
    .click();
  await expect
    .poll(async () => (await dimensions(page)).h)
    .toBeGreaterThan(900);
  await page.screenshot({ path: "/tmp/whole-board-tree-height-fit.png" });
});

test("both fit uses the longest visible branch, resizes after folding and follows inline drafts", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const label =
    "가로 폭을 충분히 늘려서 한 줄에 표시해야 하는 아주 긴 트리메모 항목입니다";
  await seed(page, `제목\n  가지\n    ${label}\n  끝`);
  await page
    .getByRole("button", { name: "가로·높이 맞춤", exact: true })
    .click();
  await expect
    .poll(async () => (await dimensions(page)).w)
    .toBeGreaterThan(400);
  const fitted = await dimensions(page);
  expect((await outline(page)).scrollW).toBeLessThanOrEqual(
    (await outline(page)).w + 1,
  );
  await page
    .locator("#node-treefit")
    .getByRole("button", { name: "가지 접기", exact: true })
    .click();
  await expect
    .poll(async () => (await dimensions(page)).w)
    .toBeLessThan(fitted.w / 2);
  await page
    .locator("#node-treefit")
    .getByRole("button", { name: "가지 펼치기", exact: true })
    .click();
  await expect
    .poll(async () => (await dimensions(page)).w)
    .toBeCloseTo(fitted.w, 0);
  await page
    .locator("#node-treefit")
    .getByRole("button", { name: "끝 편집", exact: true })
    .click();
  const editor = page.locator("#node-treefit textarea");
  await editor.fill(label.repeat(2));
  await expect
    .poll(async () => (await dimensions(page)).w)
    .toBeGreaterThan(fitted.w);
  await expect(editor).toBeFocused();
  await expect
    .poll(async () => {
      const m = await outline(page);
      return m.scrollH - m.h;
    })
    .toBeLessThanOrEqual(1);
  await editor.press("Control+Enter");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  expect(errors).toEqual([]);
});

test("width fit keeps height, while height fit respects fixed width and node scale", async ({
  page,
}) => {
  await seed(
    page,
    "제목\n  내용이 길어서 수동 너비에서는 여러 줄로 보이는 메모입니다. ".repeat(
      1,
    ) + "이어서 적는 긴 내용".repeat(5),
    1.5,
  );
  const before = await dimensions(page);
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await dimensions(page)).w)
    .toBeGreaterThan(before.w);
  expect((await dimensions(page)).h).toBe(before.h);
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("240");
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await dimensions(page)).h)
    .toBeGreaterThan(before.h);
  expect((await dimensions(page)).w).toBe(160);
  const m = await outline(page);
  expect(m.scrollH).toBeLessThanOrEqual(m.h + 1);
});
