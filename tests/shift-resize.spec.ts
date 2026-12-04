import { expect, test } from "@playwright/test";
import { rotatePoint } from "../src/lib/selection-geometry";

for (const [rotation, scale, zoom] of [
  [0, 1, 1],
  [37, 1.6, 0.75],
]) {
  test(`Shift resize preserves aspect ratio and opposite corner at rotation ${rotation}`, async ({
    page,
  }) => {
    const original = {
      id: "resize",
      type: "rect",
      x: 260,
      y: 240,
      w: 240,
      h: 120,
      rotation,
      scale,
      text: "크기 조절",
      color: "#e1ebdd",
    };
    await page.addInitScript(
      ({ original, zoom }) => {
        const doc = { title: "비율 조절", nodes: [original], edges: [] };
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
    const ratio = () =>
      node.evaluate((el) => {
        const style = (el as HTMLElement).style;
        return parseFloat(style.width) / parseFloat(style.height);
      });
    await node.click();
    const handle = (await node.locator(".resize-handle").boundingBox())!;
    const start = {
      x: handle.x + handle.width / 2,
      y: handle.y + handle.height / 2,
    };
    const width = page.getByRole("spinbutton", { name: "너비", exact: true });
    const height = page.getByRole("spinbutton", { name: "높이", exact: true });
    await page.mouse.move(start.x, start.y);
    await page.keyboard.down("Shift");
    await page.mouse.down();
    await page.mouse.move(start.x + 95, start.y + 12, { steps: 8 });
    await expect
      .poll(async () => Number(await width.inputValue()))
      .toBeGreaterThan(original.w);
    expect(await ratio()).toBeCloseTo(2, 3);
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
              ?.nodes[0]?.w,
        ),
      )
      .toBeGreaterThan(original.w);
    const after = await page.evaluate(
      () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0],
    );
    const corner = (n: typeof original) =>
      rotatePoint(
        { x: n.x, y: n.y },
        { x: n.x + n.w / 2, y: n.y + n.h / 2 },
        n.rotation,
      );
    expect(corner(after).x).toBeCloseTo(corner(original).x, 3);
    expect(corner(after).y).toBeCloseTo(corner(original).y, 3);
    expect(after.scale).toBe(original.scale);
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await node.click();
    await expect(width).toHaveValue("240");
    await expect(height).toHaveValue("120");

    const secondHandle = (await node.locator(".resize-handle").boundingBox())!;
    const p = {
      x: secondHandle.x + secondHandle.width / 2,
      y: secondHandle.y + secondHandle.height / 2,
    };
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.keyboard.down("Shift");
    await page.mouse.move(p.x + 80, p.y + 6, { steps: 5 });
    expect(await ratio()).toBeCloseTo(2, 3);
    await page.keyboard.up("Shift");
    await page.mouse.move(p.x + 100, p.y + 10, { steps: 5 });
    expect(Math.abs((await ratio()) - 2)).toBeGreaterThan(0.2);
    await page.mouse.up();
  });
}
