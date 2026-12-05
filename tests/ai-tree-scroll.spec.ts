import { expect, test, type Page } from "@playwright/test";

const source =
  "AI 트리\n  긴 가지\n" +
  Array.from({ length: 32 }, (_, i) => `    검토 항목 ${i + 1}`).join("\n") +
  "\n  마지막 가지";
async function preview(page: Page) {
  await page.addInitScript((source) => {
    localStorage.setItem(
      "whole-board-ai-settings-v1",
      JSON.stringify({
        baseUrl: "https://ai.example.test/v1",
        token: "test-token",
        model: "model",
        apiType: "responses",
        effort: "high",
      }),
    );
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "review",
        boards: [
          {
            id: "review",
            view: { x: 0, y: 0, zoom: 1 },
            doc: {
              title: "트리 검토",
              nodes: [
                {
                  id: "tree",
                  type: "text",
                  variant: "tree",
                  x: 100,
                  y: 150,
                  w: 360,
                  h: 300,
                  text: source,
                  color: "#fff",
                },
              ],
              edges: [],
            },
          },
        ],
      }),
    );
  }, source);
  await page.route("https://ai.example.test/v1/responses", (route) =>
    route.fulfill({
      json: {
        output_text: JSON.stringify({
          summary: "검토할 트리",
          nodes: [
            {
              id: "tree",
              type: "text",
              variant: "tree",
              x: 100,
              y: 150,
              w: 360,
              h: 300,
              text: source + "\n  AI 추가 가지",
              color: "#fff",
            },
          ],
          edges: [],
        }),
      },
    }),
  );
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("combobox", { name: "AI 작업 범위", exact: true })
    .selectOption("board");
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("트리를 검토해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  await expect(page.locator(".ai-board-review")).toBeVisible();
}
const camera = (page: Page) =>
  page.locator(".ai-review-world").getAttribute("style");
const stored = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
  );

test("wheel scrolls a tree note locally in both comparison modes without moving or changing the board", async ({
  page,
}) => {
  await preview(page);
  const review = page.locator(".ai-board-review");
  const tree = review.locator(".tree-memo-outliner");
  const initial = await camera(page);
  const box = (await tree.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 180);
  await expect
    .poll(() => tree.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await camera(page)).toBe(initial);
  await page.mouse.wheel(0, 4000);
  await expect
    .poll(() =>
      tree.evaluate(
        (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
      ),
    )
    .toBe(true);
  expect(await camera(page)).toBe(initial);
  await review.getByRole("button", { name: "원본 보기", exact: true }).click();
  await tree.evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 120);
  await expect
    .poll(() => tree.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await camera(page)).toBe(initial);
  await tree.evaluate((el) => {
    el.scrollTop = 0;
  });
  await review
    .getByRole("button", { name: "긴 가지 접기", exact: true })
    .click();
  await expect(review.getByText("검토 항목 1", { exact: true })).toHaveCount(0);
  await expect(review.locator("textarea,[contenteditable=true]")).toHaveCount(
    0,
  );
  expect(await stored(page)).toBe(source);
  const collapsed = (await tree.boundingBox())!;
  await page.mouse.move(collapsed.x + collapsed.width / 2, collapsed.y + 15);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => camera(page)).not.toBe(initial);
});

test.describe("mobile tree review", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("touch scrolling reads the tree while the camera and board stay unchanged", async ({
    page,
  }) => {
    await preview(page);
    const tree = page.locator(".ai-board-review .tree-memo-outliner");
    const before = await camera(page);
    const box = (await tree.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.8;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    for (let i = 1; i <= 6; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - i * 18, id: 1 }],
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(() => tree.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    expect(await camera(page)).toBe(before);
    expect(await stored(page)).toBe(source);
  });
});
