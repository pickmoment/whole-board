import { expect, test, type Page } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

async function seed(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "touch",
        boards: [
          {
            id: "touch",
            view: { x: 0, y: 0, zoom: 1 },
            doc: {
              title: "터치 테스트",
              nodes: [
                {
                  id: "a",
                  type: "rect",
                  x: 80,
                  y: 200,
                  w: 160,
                  h: 100,
                  text: "이동",
                  color: "#e1ebdd",
                },
              ],
              edges: [],
              scenes: [
                { id: "s1", title: "첫 장면", x: 0, y: 0, w: 390, h: 700 },
                { id: "s2", title: "둘째 장면", x: 500, y: 0, w: 390, h: 700 },
              ],
            },
          },
        ],
      }),
    );
  });
  await page.goto("/");
  await expect(page.locator("#node-a")).toBeVisible();
}
const camera = (page: Page) =>
  page.locator(".world").evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: m.e, y: m.f, zoom: m.a };
  });
async function touches(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const rect = (await page.locator(".canvas").boundingBox())!;
  return async (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    points: number[][],
  ) => {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([id, x, y]) => ({
        id,
        x: rect.x + x,
        y: rect.y + y,
      })),
    });
  };
}

test("pinch zooms out/in around its midpoint, pans, clamps and ends cleanly", async ({
  page,
}) => {
  await seed(page);
  const touch = await touches(page);
  const before = await camera(page);
  await touch("touchStart", [
    [1, 60, 420],
    [2, 300, 420],
  ]);
  await touch("touchMove", [
    [1, 120, 450],
    [2, 240, 450],
  ]);
  await expect
    .poll(async () => (await camera(page)).zoom)
    .toBeCloseTo(before.zoom / 2);
  const after = await camera(page);
  expect((180 - after.x) / after.zoom).toBeCloseTo(
    (180 - before.x) / before.zoom,
    2,
  );
  expect((450 - after.y) / after.zoom).toBeCloseTo(
    (420 - before.y) / before.zoom,
    2,
  );
  await touch("touchMove", [
    [1, 30, 420],
    [2, 330, 420],
  ]);
  await expect.poll(async () => (await camera(page)).zoom).toBeCloseTo(1.25);
  await touch("touchMove", [
    [1, 179, 420],
    [2, 181, 420],
  ]);
  await expect.poll(async () => (await camera(page)).zoom).toBeCloseTo(0.15);
  await touch("touchEnd", [[1, 179, 420]]);
  const ended = await camera(page);
  await touch("touchMove", [[1, 220, 460]]);
  expect(await camera(page)).toEqual(ended);
  await touch("touchEnd", []);
  await expect(page.locator(".board-node")).toHaveCount(1);
  await expect(page.getByTitle("실행 취소 (⌘Z)")).toBeDisabled();
  // A fresh single-finger hand gesture still pans normally.
  await page.keyboard.press("h");
  await touch("touchStart", [[1, 120, 420]]);
  await touch("touchMove", [[1, 150, 450]]);
  await touch("touchEnd", []);
  await expect
    .poll(async () => (await camera(page)).x)
    .toBeCloseTo(ended.x + 30);
});

for (const tool of ["pen", "text", "path", "select"]) {
  test(`pinch cancels an initial ${tool} edit without creating an undo entry`, async ({
    page,
  }) => {
    await seed(page);
    await page.keyboard.press(
      { pen: "p", text: "t", path: "b", select: "v" }[tool]!,
    );
    const touch = await touches(page);
    const y = tool === "select" ? 240 : 420;
    const before = await page.locator("#node-a").getAttribute("style");
    await touch("touchStart", [[1, 120, y]]);
    await touch("touchMove", [[1, 140, y + 20]]);
    await touch("touchStart", [
      [1, 140, y + 20],
      [2, 300, y + 20],
    ]);
    await touch("touchMove", [
      [1, 180, y + 20],
      [2, 260, y + 20],
    ]);
    await touch("touchCancel", []);
    await expect(page.locator(".board-node")).toHaveCount(1);
    await expect(page.locator("#node-a")).toHaveAttribute("style", before!);
    await expect(page.getByTitle("실행 취소 (⌘Z)")).toBeDisabled();
    await expect(
      page.locator(".selection-marquee,.path-draft-svg"),
    ).toHaveCount(0);
  });
}

test("pinch works in presentation and journey navigation still changes scenes", async ({
  page,
}) => {
  await seed(page);
  // The existing mobile header hides the free-presentation button.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  let touch = await touches(page);
  const before = await camera(page);
  await touch("touchStart", [
    [1, 60, 420],
    [2, 300, 420],
  ]);
  await touch("touchMove", [
    [1, 120, 420],
    [2, 240, 420],
  ]);
  await touch("touchEnd", []);
  await expect
    .poll(async () => (await camera(page)).zoom)
    .toBeCloseTo(before.zoom / 2);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await expect
    .poll(() =>
      page.locator(".world").evaluate((el) => el.getAnimations().length),
    )
    .toBe(0);
  touch = await touches(page);
  const scene = await camera(page);
  await touch("touchStart", [
    [1, 60, 420],
    [2, 300, 420],
  ]);
  await touch("touchMove", [
    [1, 120, 420],
    [2, 240, 420],
  ]);
  await touch("touchEnd", []);
  await expect
    .poll(async () => (await camera(page)).zoom)
    .toBeCloseTo(scene.zoom / 2);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await expect
    .poll(async () => (await camera(page)).zoom)
    .toBeCloseTo(scene.zoom);
});
