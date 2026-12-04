import { expect, test } from "@playwright/test";
import {
  itemBounds,
  rotateSelection,
  connectionPoint,
} from "../src/lib/selection-geometry";

test("rotated bounds, centers and connector anchors follow one rotation", () => {
  const items = [
    { id: "a", type: "rect", x: 100, y: 100, w: 200, h: 80 },
    { id: "b", type: "sticky", x: 400, y: 200, w: 100, h: 100 },
  ];
  expect(itemBounds({ ...items[0], rotation: 90 })).toEqual({
    x: 160,
    y: 40,
    w: 80.00000000000001,
    h: 200,
  });
  const rotated = rotateSelection(items, ["a", "b"], { x: 300, y: 200 }, 90);
  expect(rotated[0].rotation).toBe(90);
  expect(rotated[1].rotation).toBe(87);
  expect(rotated[0].x + rotated[0].w / 2).toBeCloseTo(360);
  expect(rotated[0].y + rotated[0].h / 2).toBeCloseTo(100);
  const anchor = connectionPoint({ ...items[0], rotation: 90 }, true);
  expect(anchor.x).toBeCloseTo(200);
  expect(anchor.y).toBeCloseTo(240);
});

test("rotation handle, exact angle, undo and reload retain the selected item", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  const node = page.locator("#node-step1"),
    box = (await node.boundingBox())!;
  const handle = (await page
    .getByRole("button", { name: "선택 항목 회전", exact: true })
    .boundingBox())!;
  const pivot = { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    start = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  const radius = Math.hypot(start.x - pivot.x, start.y - pivot.y);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(pivot.x + radius, pivot.y, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole("spinbutton", { name: "회전 각도" })).toHaveValue(
    "90",
  );
  await expect(page.locator(".edge-path")).toHaveCount(2);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await node.click();
  await expect(page.getByRole("spinbutton", { name: "회전 각도" })).toHaveValue(
    "0",
  );
  await page.getByRole("spinbutton", { name: "회전 각도" }).fill("37");
  await page.getByRole("spinbutton", { name: "회전 각도" }).blur();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "step1")?.rotation,
      ),
    )
    .toBe(37);
  await page.reload();
  await node.click();
  await expect(page.getByRole("spinbutton", { name: "회전 각도" })).toHaveValue(
    "37",
  );
  await expect(page.locator(".board-node")).toHaveCount(10);
});

test("multi-selection rotates as a unit with the same relative angle", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page.getByTitle("선택 전체 90° 회전", { exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
          ?.nodes.filter((n: { id: string }) =>
            ["step1", "step2"].includes(n.id),
          )
          .map((n: { rotation?: number }) => n.rotation),
      ),
    )
    .toEqual([90, 90]);
  await expect(page.locator(".board-node.node-selected")).toHaveCount(2);
  await expect(page.locator(".group-selection")).toBeVisible();
  await expect(page.locator(".edge-path")).toHaveCount(2);
});

for (const type of ["text", "rect", "sticky", "ellipse", "diamond"]) {
  test(`fit ${type} to the rendered Markdown without changing its text or scale`, async ({
    page,
  }) => {
    const text =
      "**메모 제목**\n\n- [ ] 첫 번째 할 일\n- [x] 두 번째 할 일\n\n여러 줄의 생각을\n모두 볼 수 있어야 합니다.";
    await page.addInitScript(
      ({ type, text }) => {
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "내용 맞춤",
            nodes: [
              {
                id: "fit",
                type,
                x: 320,
                y: 220,
                w: 110,
                h: 40,
                text,
                color: "#e1ebdd",
                fontSize: 16,
              },
            ],
            edges: [],
          }),
        );
      },
      { type, text },
    );
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#node-fit").click();
    await page
      .getByRole("button", { name: "가로·높이 맞춤", exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
              ?.nodes[0]?.h,
        ),
      )
      .toBeGreaterThan(40);
    const measurement = await page.locator("#node-fit").evaluate((el) => ({
      blocks: Array.from(el.querySelectorAll(".markdown-body")).map((b) => ({
        client: b.clientHeight,
        scroll: b.scrollHeight,
      })),
      style: el.getAttribute("style"),
    }));
    measurement.blocks.forEach((b) =>
      expect(b.scroll).toBeLessThanOrEqual(b.client + 1),
    );
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
      ),
    ).toBe(text);
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
              ?.nodes[0]?.h,
        ),
      )
      .toBe(40);
  });
}
