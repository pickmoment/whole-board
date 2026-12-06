import { expect, test } from "@playwright/test";
import {
  pathData,
  normalizePathItem,
  pathPointToWorld,
} from "../src/lib/vector-path";

test("normalizing a scaled and rotated path preserves world-space anchors", () => {
  const n = {
    id: "p",
    x: 100,
    y: 80,
    w: 200,
    h: 160,
    scale: 2,
    rotation: 35,
    path: [
      { x: -20, y: 10, out: { x: 0, y: 40 } },
      { x: 160, y: 100 },
    ],
  };
  const before = n.path.map((p) => pathPointToWorld(n, p)),
    after = normalizePathItem(n);
  after.path!.forEach((p, i) => {
    const w = pathPointToWorld(after, p);
    expect(w.x).toBeCloseTo(before[i].x);
    expect(w.y).toBeCloseTo(before[i].y);
  });
  expect(pathData(after.path!, true)).toContain("C");
  expect(pathData(after.path!, true)).toMatch(/Z$/);
});

test("paths draw curves, edit anchors and control points, undo and reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "패스", exact: true }).click();
  await page.mouse.click(800, 750);
  await page.mouse.move(920, 760);
  await page.mouse.down();
  await page.mouse.move(960, 810, { steps: 5 });
  await page.mouse.up();
  await page.mouse.click(1060, 730);
  await page.keyboard.press("Enter");
  await expect(page.locator(".node-path")).toHaveCount(1);
  await expect(page.locator(".node-path svg path")).toHaveAttribute("d", /C/);
  const anchor = page.getByRole("button", { name: "앵커 1", exact: true }),
    box = (await anchor.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 - 35,
    box.y + box.height / 2 - 20,
    { steps: 5 },
  );
  await page.mouse.up();
  const moved = (await anchor.boundingBox())!;
  expect(moved.x - box.x).toBeCloseTo(-35, 1);
  expect(moved.y - box.y).toBeCloseTo(-20, 1);
  await anchor.dblclick();
  await expect(
    page.getByRole("button", { name: "제어점 1 out", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { type: string }) => n.type === "path")?.path[0]
            ?.out,
      ),
    )
    .toBeTruthy();
  await page.reload();
  await page.locator(".node-path").click({ position: { x: 10, y: 10 } });
  await expect(
    page.getByRole("button", { name: "앵커 1", exact: true }),
  ).toBeVisible();
});

test("first anchor closes a path and Escape cancels a draft without adding a node", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("b");
  await page.mouse.click(750, 750);
  await page.mouse.click(900, 750);
  await page.mouse.click(850, 850);
  await page.getByRole("button", { name: "패스 닫기", exact: true }).click();
  await expect(page.locator(".node-path svg path")).toHaveAttribute("d", /Z$/);
  await page.keyboard.press("b");
  await page.mouse.click(1000, 850);
  await page.keyboard.press("Escape");
  await expect(page.locator(".path-draft-svg")).toHaveCount(0);
  await expect(page.locator(".node-path")).toHaveCount(1);
});

test("path fills stay independent from strokes through undo, sharing, SVG export and reload", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seed-path-fill")) return;
    sessionStorage.setItem("seed-path-fill", "yes");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "패스 면 색상",
        edges: [],
        nodes: [
          {
            id: "fill-path",
            type: "path",
            x: 300,
            y: 250,
            w: 240,
            h: 180,
            text: "",
            color: "#243e35",
            opacity: 0.5,
            strokeWidth: 3,
            closed: true,
            path: [
              { x: 0, y: 0 },
              { x: 240, y: 0 },
              { x: 120, y: 180 },
            ],
          },
        ],
      }),
    );
  });
  await page.goto("/");
  const path = page.locator("#node-fill-path svg path");
  const stroke = await path.getAttribute("stroke");
  await expect(path).toHaveAttribute("fill", "none");
  await page.locator("#node-fill-path").click({ position: { x: 50, y: 40 } });
  await page
    .getByRole("button", { name: "패스 면 색상 #f5e7a4", exact: true })
    .click();
  await expect(path).toHaveAttribute("fill", "rgba(245, 231, 164, 0.5)");
  await expect(path).toHaveAttribute("stroke", stroke!);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(path).toHaveAttribute("fill", "none");
  await page.locator("#node-fill-path").click({ position: { x: 50, y: 40 } });
  await page
    .getByLabel("패스 사용자 지정 면 색상", { exact: true })
    .fill("#123456");
  await expect(path).toHaveAttribute("fill", "rgba(18, 52, 86, 0.5)");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0]
            .fillColor,
      ),
    )
    .toBe("#123456");
  const exported = await page.evaluate(async () => {
    const { createBoardSvg } = await import("/src/lib/board-svg.ts");
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    const svg = new DOMParser().parseFromString(
      createBoardSvg(doc)!,
      "image/svg+xml",
    );
    const path = svg.querySelector("g > path")!;
    return {
      fill: path.getAttribute("fill"),
      stroke: path.getAttribute("stroke"),
      geometry: path.getAttribute("d"),
      shared: await readShareHash(new URL(await createShareUrl(doc)).hash),
    };
  });
  expect(exported.fill).toBe("rgba(18, 52, 86, 0.5)");
  expect(exported.stroke).toBe(stroke);
  expect(exported.geometry).toMatch(/Z$/);
  expect(exported.shared).toMatchObject({ nodes: [{ fillColor: "#123456" }] });
  await page.screenshot({ path: "/tmp/whole-board-path-fill.png" });
  await page.reload();
  await expect(path).toHaveAttribute("fill", "rgba(18, 52, 86, 0.5)");
  await page.locator("#node-fill-path").click({ position: { x: 50, y: 40 } });
  await page
    .getByRole("checkbox", { name: "닫힌 패스", exact: true })
    .uncheck();
  await expect(path).not.toHaveAttribute("d", /Z$/);
  await expect(path).toHaveAttribute("fill", "rgba(18, 52, 86, 0.5)");
  await page
    .getByRole("button", { name: "패스 채우기 없음", exact: true })
    .click();
  await expect(path).toHaveAttribute("fill", "none");
  await expect(path).toHaveAttribute("stroke", stroke!);
});
