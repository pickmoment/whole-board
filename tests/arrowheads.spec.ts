import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("both arrowheads edit independently, support none, undo, persist, share and export", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  await page
    .getByRole("combobox", { name: "시작 화살촉" })
    .selectOption("circle");
  await page
    .getByRole("combobox", { name: "끝 화살촉" })
    .selectOption("triangle");
  await page
    .locator('[data-node-id="step1"][data-connection-port="right"]')
    .click();
  const target = (await page
    .locator('[data-node-id="step2"][data-connection-port="left"]')
    .boundingBox())!;
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
  );
  await expect(page.locator(".connection-preview-heads")).toHaveAttribute(
    "marker-start",
    "url(#preview-arrow-start)",
  );
  await expect(page.locator(".connection-preview-heads")).toHaveAttribute(
    "marker-end",
    "url(#preview-arrow-end)",
  );
  await page
    .locator('[data-node-id="step2"][data-connection-port="left"]')
    .click();
  const line = page.locator(".world > .edges .edge-path").last();
  const heads = page.locator(".world > .edges .edge-heads").last();
  const markerId = (await heads.getAttribute("marker-end"))!.slice(5, -1);
  await expect(page.locator(`[id="${markerId}"] path`)).toHaveAttribute(
    "fill",
    "#82907f",
  );
  const p = await line.evaluate((el: SVGPathElement) => {
    const point = el.getPointAtLength(el.getTotalLength() / 2);
    const screen = new DOMPoint(point.x, point.y).matrixTransform(
      el.getScreenCTM()!,
    );
    return { x: screen.x, y: screen.y };
  });
  await page.mouse.click(p.x, p.y);
  await page.getByRole("combobox", { name: "끝 화살촉" }).selectOption("none");
  await expect(heads).not.toHaveAttribute("marker-end");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(heads).toHaveAttribute("marker-end", /-end\)/);
  await page.mouse.click(p.x, p.y);
  await page
    .getByRole("combobox", { name: "끝 화살촉" })
    .selectOption("diamond");
  await page
    .getByRole("combobox", { name: "시작 화살촉" })
    .selectOption("open");
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.edges.at(-1),
      ),
    )
    .toMatchObject({ startArrow: "open", endArrow: "diamond" });
  await page.reload();
  const restored = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const { validDoc } = await import("/src/lib/board-document.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    const result = await readShareHash(new URL(await createShareUrl(doc)).hash);
    return validDoc(result) ? result.edges.at(-1) : null;
  });
  expect(restored).toMatchObject({ startArrow: "open", endArrow: "diamond" });
  await expect(heads).toHaveAttribute("marker-start", /-start\)/);
  await expect(heads).toHaveAttribute("marker-end", /-end\)/);
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const svg = await readFile((await (await pending).path())!, "utf8");
  expect(svg).toContain('orient="auto-start-reverse"');
  expect(svg).toContain("M1 5L5 1L9 5L5 9Z");
  expect(svg).toContain('marker-start="url(#export-start-');
});

test("thick arrowheads match stroke weight and hide the shaft under filled tips", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "연결선", exact: true }).click();
  await page.getByRole("spinbutton", { name: "연결선 두께" }).fill("8");
  await page
    .getByRole("combobox", { name: "시작 화살촉" })
    .selectOption("open");
  await page
    .getByRole("combobox", { name: "끝 화살촉" })
    .selectOption("triangle");
  await page
    .locator('[data-node-id="step1"][data-connection-port="right"]')
    .click();
  await page
    .locator('[data-node-id="step2"][data-connection-port="left"]')
    .click();
  const heads = page.locator(".world > .edges .edge-heads").last();
  const shaft = page.locator(".world > .edges .edge-path").last();
  const startId = (await heads.getAttribute("marker-start"))!.slice(5, -1);
  const endId = (await heads.getAttribute("marker-end"))!.slice(5, -1);
  const marker = page.locator(`[id="${startId}"]`);
  const size = Number(await marker.getAttribute("markerWidth"));
  const weight = Number(
    await marker.locator("path").getAttribute("stroke-width"),
  );
  expect((size / 10) * weight).toBeCloseTo(8);
  expect(size * 0.8).toBeGreaterThan(8 * 2);
  await expect(page.locator(`[id="${endId}"] path`)).toHaveAttribute(
    "stroke",
    "none",
  );
  await expect(shaft).toHaveAttribute("mask", /-shaft\)/);
  const maskId = (await shaft.getAttribute("mask"))!.slice(5, -1);
  await expect(page.locator(`[id="${maskId}"] circle`)).toHaveCount(1);
});
