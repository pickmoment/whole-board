import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, rotation = 37, scale = 1.6, zoom = 0.75) {
  const original = {
    id: "resize",
    type: "rect",
    x: 240,
    y: 230,
    w: 240,
    h: 120,
    rotation,
    scale,
    text: "크기 조절",
    color: "#e1ebdd",
  };
  await page.addInitScript(
    ({ original, zoom }) => {
      const doc = {
        title: "보조키 조절",
        nodes: [
          original,
          { ...original, id: "other", x: 650, y: 430, rotation: 0 },
        ],
        edges: [],
      };
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "board",
          boards: [{ id: "board", doc, view: { x: 0, y: 0, zoom } }],
        }),
      );
    },
    { original, zoom },
  );
  await page.goto("/");
  const node = page.locator("#node-resize");
  await node.click();
  const handle = (await node.locator(".resize-handle").boundingBox())!;
  const start = {
    x: handle.x + handle.width / 2,
    y: handle.y + handle.height / 2,
  };
  const move = async (x: number, y: number) => {
    const r = (rotation * Math.PI) / 180;
    await page.mouse.move(
      start.x + (x * Math.cos(r) - y * Math.sin(r)) * zoom,
      start.y + (x * Math.sin(r) + y * Math.cos(r)) * zoom,
      { steps: 5 },
    );
  };
  const geometry = () =>
    node.evaluate((el) => {
      const s = (el as HTMLElement).style;
      const scale = Number(s.transform.match(/scale\(([^)]+)\)/)?.[1] || 1);
      return {
        x: parseFloat(s.left),
        y: parseFloat(s.top),
        w: parseFloat(s.width) * scale,
        h: parseFloat(s.height) * scale,
      };
    });
  await page.mouse.move(start.x, start.y);
  return { original, move, geometry };
}

for (const [key, axis] of [
  ["Control", "x"],
  ["Meta", "y"],
] as const) {
  test(`${key} locks the initial local ${axis} axis, combines with Alt, and releases during drag`, async ({
    page,
  }) => {
    const { original, move, geometry } = await setup(page);
    await page.keyboard.down(key);
    await page.keyboard.down("Shift");
    await page.mouse.down();
    await move(axis === "x" ? 60 : 4, axis === "y" ? 60 : 4);
    const first = await geometry();
    expect(axis === "x" ? first.h : first.w).toBeCloseTo(
      axis === "x" ? original.h : original.w,
    );
    expect(axis === "x" ? first.w : first.h).toBeGreaterThan(
      axis === "x" ? original.w : original.h,
    );
    // The locked axis must not flip when the pointer crosses the diagonal.
    await move(axis === "x" ? 50 : 160, axis === "y" ? 50 : 160);
    const locked = await geometry();
    expect(axis === "x" ? locked.h : locked.w).toBeCloseTo(
      axis === "x" ? original.h : original.w,
    );
    await page.keyboard.down("Alt");
    await move(axis === "x" ? 70 : 170, axis === "y" ? 70 : 170);
    const centered = await geometry();
    expect(centered.x + centered.w / 2).toBeCloseTo(
      original.x + original.w / 2,
      3,
    );
    expect(centered.y + centered.h / 2).toBeCloseTo(
      original.y + original.h / 2,
      3,
    );
    expect(axis === "x" ? centered.h : centered.w).toBeCloseTo(
      axis === "x" ? original.h : original.w,
    );
    await page.keyboard.up(key);
    await move(80, 10);
    const proportional = await geometry();
    expect(proportional.w / proportional.h).toBeCloseTo(2, 4);
    expect(proportional.x + proportional.w / 2).toBeCloseTo(
      original.x + original.w / 2,
      3,
    );
    expect(proportional.y + proportional.h / 2).toBeCloseTo(
      original.y + original.h / 2,
      3,
    );
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.up("Shift");
    await page.getByTitle("실행 취소 (⌘Z)").click();
    expect(await geometry()).toMatchObject({
      x: original.x,
      y: original.y,
      w: original.w,
      h: original.h,
    });
  });
}

test("Alt mirrors resizing about the center and clamps shrinking without drifting", async ({
  page,
}) => {
  const { original, move, geometry } = await setup(page, 0, 1, 1);
  await page.keyboard.down("Alt");
  await page.mouse.down();
  await move(50, 20);
  const grown = await geometry();
  expect(grown.w).toBeCloseTo(original.w + 100);
  expect(grown.h).toBeCloseTo(original.h + 40);
  expect(grown.x + grown.w / 2).toBeCloseTo(original.x + original.w / 2);
  expect(grown.y + grown.h / 2).toBeCloseTo(original.y + original.h / 2);
  await move(-200, -100);
  const shrunk = await geometry();
  expect(shrunk.w).toBe(40);
  expect(shrunk.h).toBe(30);
  expect(shrunk.x + shrunk.w / 2).toBeCloseTo(original.x + original.w / 2);
  expect(shrunk.y + shrunk.h / 2).toBeCloseTo(original.y + original.h / 2);
  await page.mouse.up();
  await page.keyboard.up("Alt");
});

test("Alt keeps the group center while scaling all content proportionally", async ({
  page,
}) => {
  await setup(page, 0, 1, 1);
  await page.locator("#node-other").click({ modifiers: ["Shift"] });
  const group = page.locator(".group-selection");
  const before = (await group.boundingBox())!;
  const handle = (await page
    .getByRole("button", { name: "선택 전체 크기 조절" })
    .boundingBox())!;
  const x = handle.x + handle.width / 2,
    y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.keyboard.down("Alt");
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const after = (await group.boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width + 40);
  expect(after.width / after.height).toBeCloseTo(
    before.width / before.height,
    4,
  );
  expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2, 1);
  expect(after.y + after.height / 2).toBeCloseTo(
    before.y + before.height / 2,
    1,
  );
});
