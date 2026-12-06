import { expect, test } from "@playwright/test";
import { connectionPoint } from "../src/lib/selection-geometry";

test("every side rotates its point and outward direction", () => {
  const n = { id: "a", x: 100, y: 100, w: 200, h: 80, rotation: 90 };
  const top = connectionPoint(n, "top");
  expect(top.x).toBeCloseTo(240);
  expect(top.y).toBeCloseTo(140);
  expect(top.dx).toBeCloseTo(1);
  const left = connectionPoint(n, "left");
  expect(left.x).toBeCloseTo(200);
  expect(left.y).toBeCloseTo(40);
});

test("click-click chooses independent start and end sides and saves them", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("[data-node-id=step1][data-connection-port=top]").click();
  await page
    .locator("[data-node-id=step2][data-connection-port=bottom]")
    .click();
  await expect(page.locator(".edge-path")).toHaveCount(3);
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.edges.at(-1),
      ),
    )
    .toMatchObject({
      from: "step1",
      to: "step2",
      fromPort: "top",
      toPort: "bottom",
    });
  const before = await page.locator(".edge-path").last().getAttribute("d");
  await page.locator("#node-step1").click();
  await page.getByRole("spinbutton", { name: "회전 각도" }).fill("90");
  await page.getByRole("spinbutton", { name: "회전 각도" }).blur();
  expect(await page.locator(".edge-path").last().getAttribute("d")).not.toBe(
    before,
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "step1")?.rotation,
      ),
    )
    .toBe(90);
  await page.reload();
  await expect(page.locator(".edge-path")).toHaveCount(3);
});

test("dragging between ports creates one connection and releasing on blank cancels", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  const a = (await page
    .locator("[data-node-id=step1][data-connection-port=bottom]")
    .boundingBox())!;
  const b = (await page
    .locator("[data-node-id=step2][data-connection-port=top]")
    .boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".edge-path")).toHaveCount(3);
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  const p = (await page
    .locator("[data-node-id=step3][data-connection-port=bottom]")
    .boundingBox())!;
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
  await page.mouse.down();
  await page.mouse.move(1000, 900, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".edge-path")).toHaveCount(3);
  await expect(page.locator(".connection-preview")).toHaveCount(0);
});

test("triangle and arrow ports lie on their outlines and follow rotation", async () => {
  const triangle = {
    id: "triangle",
    type: "triangle",
    x: 100,
    y: 200,
    w: 200,
    h: 160,
  };
  expect(connectionPoint(triangle, "left")).toMatchObject({ x: 150, y: 280 });
  expect(connectionPoint(triangle, "right")).toMatchObject({ x: 250, y: 280 });
  const rotated = connectionPoint({ ...triangle, rotation: 90 }, "right");
  expect(rotated.x).toBeCloseTo(200);
  expect(rotated.y).toBeCloseTo(330);
  const arrow = { ...triangle, type: "arrow" };
  expect(connectionPoint(arrow, "top")).toMatchObject({ x: 230, y: 200 });
  expect(connectionPoint(arrow, "bottom")).toMatchObject({ x: 230, y: 360 });
});
