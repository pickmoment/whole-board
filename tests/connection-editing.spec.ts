import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("connection-seed")) return;
    sessionStorage.setItem("connection-seed", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "연결 편집 테스트",
        nodes: [
          {
            id: "a",
            type: "rect",
            x: 100,
            y: 250,
            w: 140,
            h: 100,
            text: "시작",
            color: "#ffffff",
          },
          {
            id: "b",
            type: "rect",
            x: 550,
            y: 250,
            w: 180,
            h: 100,
            rotation: 30,
            text: "도착",
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
});

async function connect(page: any) {
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  const a = (await page
    .locator('[data-node-id="a"][data-connection-port="right"]')
    .boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  const b = (await page
    .locator('[data-node-id="b"][data-connection-port="top"]')
    .boundingBox())!;
  // Outside the hit button: the magnetic connection point still snaps here.
  await page.mouse.move(b.x + b.width / 2 + 7, b.y + b.height / 2 - 12, {
    steps: 8,
  });
}

test("drag preview highlights and snaps to the same rotated port used after release", async ({
  page,
}) => {
  await connect(page);
  await expect(page.locator(".connection-target")).toHaveAttribute(
    "data-node-id",
    "b",
  );
  await expect(page.locator(".connection-target")).toHaveAttribute(
    "data-connection-port",
    "top",
  );
  const preview = await page.locator(".connection-preview").getAttribute("d");
  await page.mouse.up();
  await expect(page.locator(".edge-path")).toHaveCount(1);
  await expect(page.locator(".edge-path")).toHaveAttribute("d", preview!);
  await expect(page.locator(".connection-target")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).edges[0]
            ?.toPort,
      ),
    )
    .toBe("top");
});

test("line styles edit near the selection, undo, persist, share and export", async ({
  page,
}) => {
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  await page.getByLabel("연결선 색상", { exact: true }).fill("#cc2244");
  await page
    .getByLabel("연결선 스타일", { exact: true })
    .selectOption("dashed");
  await page.getByLabel("연결선 두께", { exact: true }).fill("4");
  await page
    .locator('[data-node-id="a"][data-connection-port="right"]')
    .click();
  await page.locator('[data-node-id="b"][data-connection-port="left"]').click();
  const edge = page.locator(".edge-path");
  await expect(edge).toHaveAttribute("stroke", "#cc2244");
  await expect(edge).toHaveAttribute("stroke-width", "4");
  await expect(edge).toHaveAttribute("stroke-dasharray", "20 12");
  // Click an actual point along the curve, outside both nodes.
  const point = await edge.evaluate((el: SVGPathElement) => {
    const p = el.getPointAtLength(el.getTotalLength() / 2);
    const screen = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM()!);
    return { x: screen.x, y: screen.y };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.getByRole("group", { name: "연결선 속성" })).toBeVisible();
  const menu = (await page.locator(".edge-inspector").boundingBox())!;
  expect(Math.abs(menu.x - point.x)).toBeLessThan(40);
  expect(Math.abs(menu.y - point.y)).toBeLessThan(40);
  await page
    .getByLabel("연결선 스타일", { exact: true })
    .selectOption("dotted");
  await expect(edge).toHaveAttribute("stroke-dasharray", "0 12");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(edge).toHaveAttribute("stroke-dasharray", "20 12");
  await page.mouse.click(point.x, point.y);
  await page.getByLabel("연결선 색상", { exact: true }).fill("#2255bb");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).edges[0]
            ?.color,
      ),
    )
    .toBe("#2255bb");
  await page.reload();
  await expect(edge).toHaveAttribute("stroke", "#2255bb");
  await expect(edge).toHaveAttribute("stroke-width", "4");
  await expect(edge).toHaveAttribute("stroke-dasharray", "20 12");
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (await readShareHash(
      new URL(await createShareUrl(doc)).hash,
    )) as typeof doc;
  });
  expect(shared.edges[0]).toMatchObject({
    color: "#2255bb",
    strokeWidth: 4,
    strokeStyle: "dashed",
  });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await pending;
  const svg = await readFile((await download.path())!, "utf8");
  expect(svg).toContain(
    'stroke="#2255bb" stroke-width="4" stroke-dasharray="20 12"',
  );
  await page.mouse.click(point.x, point.y);
  await page.getByRole("button", { name: "연결선 삭제", exact: true }).click();
  await expect(edge).toHaveCount(0);
});
