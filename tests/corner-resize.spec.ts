import { expect, test, type Page } from "@playwright/test";
import { rotatePoint } from "../src/lib/selection-geometry";
const corners = [
  { id: "tl", sx: -1, sy: -1 },
  { id: "tr", sx: 1, sy: -1 },
  { id: "bl", sx: -1, sy: 1 },
  { id: "br", sx: 1, sy: 1 },
];
async function geometry(page: Page) {
  return page.locator("#node-a").evaluate((el) => {
    const style = (el as HTMLElement).style;
    const scale = Number(style.transform.match(/scale\(([^)]+)\)/)?.[1] || 1);
    return {
      x: parseFloat(style.left),
      y: parseFloat(style.top),
      w: parseFloat(style.width) * scale,
      h: parseFloat(style.height) * scale,
    };
  });
}
for (const rotation of [0, 37])
  for (const corner of corners) {
    test(`single ${corner.id} at ${rotation} degrees anchors the opposite corner and keeps modifiers`, async ({
      page,
    }) => {
      const original = {
        id: "a",
        type: "rect",
        x: 260,
        y: 240,
        w: 240,
        h: 120,
        rotation,
        scale: rotation ? 1.6 : 1,
        text: "네 모퉁이",
        color: "#e1ebdd",
      };
      const zoom = rotation ? 0.75 : 1;
      await page.addInitScript(
        ({ original, zoom }) =>
          localStorage.setItem(
            "whole-board-workspace",
            JSON.stringify({
              activeId: "board",
              boards: [
                {
                  id: "board",
                  doc: { title: "모퉁이", nodes: [original], edges: [] },
                  view: { x: 0, y: 0, zoom },
                },
              ],
            }),
          ),
        { original, zoom },
      );
      await page.goto("/");
      const node = page.locator("#node-a");
      await node.click();
      await expect(node.locator(".corner-resize-handle")).toHaveCount(4);
      const opposite = (n: { x: number; y: number; w: number; h: number }) =>
        rotatePoint(
          {
            x: n.x + (corner.sx < 0 ? n.w : 0),
            y: n.y + (corner.sy < 0 ? n.h : 0),
          },
          { x: n.x + n.w / 2, y: n.y + n.h / 2 },
          rotation,
        );
      const drag = async (keys: string[], localX: number, localY: number) => {
        const handle = (await node
          .locator(`[data-resize-corner="${corner.id}"]`)
          .boundingBox())!;
        const start = {
          x: handle.x + handle.width / 2,
          y: handle.y + handle.height / 2,
        };
        const r = (rotation * Math.PI) / 180;
        await page.mouse.move(start.x, start.y);
        for (const key of keys) await page.keyboard.down(key);
        await page.mouse.down();
        await page.mouse.move(
          start.x + (localX * Math.cos(r) - localY * Math.sin(r)) * zoom,
          start.y + (localX * Math.sin(r) + localY * Math.cos(r)) * zoom,
          { steps: 6 },
        );
        await page.mouse.up();
        for (const key of keys.reverse()) await page.keyboard.up(key);
        return geometry(page);
      };
      const grown = await drag([], corner.sx * 80, corner.sy * 40);
      expect(grown.w).toBeCloseTo(320, 3);
      expect(grown.h).toBeCloseTo(160, 3);
      expect(opposite(grown).x).toBeCloseTo(opposite(original).x, 3);
      expect(opposite(grown).y).toBeCloseTo(opposite(original).y, 3);
      await page.getByTitle("실행 취소 (⌘Z)").click();
      await node.click();
      const centered = await drag(
        ["Alt", "Shift"],
        corner.sx * 70,
        corner.sy * 12,
      );
      expect(centered.w / centered.h).toBeCloseTo(2, 4);
      expect(centered.x + centered.w / 2).toBeCloseTo(
        original.x + original.w / 2,
        3,
      );
      expect(centered.y + centered.h / 2).toBeCloseTo(
        original.y + original.h / 2,
        3,
      );
      await page.getByTitle("실행 취소 (⌘Z)").click();
      await node.click();
      const axis = await drag(["Control"], corner.sx * 65, corner.sy * 10);
      expect(axis.w).toBeCloseTo(305, 3);
      expect(axis.h).toBeCloseTo(120, 3);
      expect(opposite(axis).x).toBeCloseTo(opposite(original).x, 3);
      expect(opposite(axis).y).toBeCloseTo(opposite(original).y, 3);
    });
  }
for (const corner of corners) {
  test(`group ${corner.id} scales the entire selection about the opposite corner or center`, async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "묶음 크기",
          nodes: [
            {
              id: "a",
              type: "rect",
              x: 260,
              y: 220,
              w: 160,
              h: 100,
              text: "A",
              color: "#ffffff",
            },
            {
              id: "b",
              type: "rect",
              x: 520,
              y: 360,
              w: 120,
              h: 80,
              rotation: 25,
              text: "B",
              color: "#e1ebdd",
            },
          ],
          edges: [],
        }),
      ),
    );
    await page.goto("/");
    await page.locator("#node-a").click();
    await page.locator("#node-b").click({ modifiers: ["Shift"] });
    const group = page.locator(".group-selection");
    await expect(group.locator(".group-corner-resize-handle")).toHaveCount(4);
    const before = (await group.boundingBox())!;
    const opposite = (b: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => ({
      x: b.x + (corner.sx < 0 ? b.width : 0),
      y: b.y + (corner.sy < 0 ? b.height : 0),
    });
    const handle = (await group
      .locator(`[data-resize-corner="${corner.id}"]`)
      .boundingBox())!;
    await page.mouse.move(
      handle.x + handle.width / 2,
      handle.y + handle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      handle.x + handle.width / 2 + corner.sx * 60,
      handle.y + handle.height / 2 + corner.sy * 30,
      { steps: 6 },
    );
    await page.mouse.up();
    const after = (await group.boundingBox())!;
    expect(after.width).toBeGreaterThan(before.width + 20);
    expect(after.width / after.height).toBeCloseTo(
      before.width / before.height,
      3,
    );
    expect(opposite(after).x).toBeCloseTo(opposite(before).x, 1);
    expect(opposite(after).y).toBeCloseTo(opposite(before).y, 1);
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await page.locator("#node-a").click();
    await page.locator("#node-b").click({ modifiers: ["Shift"] });
    const nextHandle = (await group
      .locator(`[data-resize-corner="${corner.id}"]`)
      .boundingBox())!;
    await page.mouse.move(
      nextHandle.x + nextHandle.width / 2,
      nextHandle.y + nextHandle.height / 2,
    );
    await page.keyboard.down("Alt");
    await page.mouse.down();
    await page.mouse.move(
      nextHandle.x + nextHandle.width / 2 + corner.sx * 50,
      nextHandle.y + nextHandle.height / 2 + corner.sy * 20,
      { steps: 6 },
    );
    await page.mouse.up();
    await page.keyboard.up("Alt");
    const center = (await group.boundingBox())!;
    expect(center.x + center.width / 2).toBeCloseTo(
      before.x + before.width / 2,
      1,
    );
    expect(center.y + center.height / 2).toBeCloseTo(
      before.y + before.height / 2,
      1,
    );
    expect(center.width / center.height).toBeCloseTo(
      before.width / before.height,
      3,
    );
  });
}

for (const type of ["path", "pen"]) {
  test(`${type} corner handles resize the actual drawing without conflicting with anchors`, async ({
    page,
  }) => {
    await page.addInitScript(
      (type) =>
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "그림 크기",
            nodes: [
              {
                id: "a",
                type,
                x: 300,
                y: 240,
                w: 200,
                h: 100,
                text: "",
                color: "#355344",
                ...(type === "path"
                  ? {
                      closed: true,
                      path: [
                        { x: 0, y: 0 },
                        { x: 200, y: 0 },
                        { x: 200, y: 100 },
                        { x: 0, y: 100 },
                      ],
                    }
                  : {
                      points: [
                        [0, 0],
                        [200, 100],
                      ],
                    }),
              },
            ],
            edges: [],
          }),
        ),
      type,
    );
    await page.goto("/");
    for (const corner of corners) {
      const node = page.locator("#node-a");
      await node.click({ position: { x: 30, y: 20 } });
      const handle = (await node
        .locator(`[data-resize-corner="${corner.id}"]`)
        .boundingBox())!;
      const hit = await page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest("[data-resize-corner]")
            ?.getAttribute("data-resize-corner"),
        { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 },
      );
      expect(hit).toBe(corner.id);
      await page.mouse.move(
        handle.x + handle.width / 2,
        handle.y + handle.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        handle.x + handle.width / 2 + corner.sx * 40,
        handle.y + handle.height / 2 + corner.sy * 20,
        { steps: 6 },
      );
      await page.mouse.up();
      const drawing = await node
        .locator(type === "path" ? ".vector-path-svg > path" : "svg > polyline")
        .evaluate((el: SVGGraphicsElement) => {
          const b = el.getBBox();
          return { w: b.width, h: b.height };
        });
      expect(drawing.w).toBeCloseTo(240, 2);
      expect(drawing.h).toBeCloseTo(120, 2);
      if (type === "path")
        await expect(node.locator(".vector-path-svg > path")).toHaveAttribute(
          "d",
          /M 0 0 L 240 0 L 240 120 L 0 120/,
        );
      await page.getByTitle("실행 취소 (⌘Z)").click();
    }
  });
}
