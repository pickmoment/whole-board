import { expect, test, type Page } from "@playwright/test";
import { roundedShapePath, shapePoints } from "../src/lib/basic-shapes";
import { connectionPortPosition } from "../src/lib/selection-geometry";
import { validDoc } from "../src/lib/board-document";
import type { Doc, Item } from "../src/lib/board-types";

const item = (type: Item["type"] = "arrow"): Item => ({
  id: "shape",
  type,
  x: 180,
  y: 220,
  w: 320,
  h: 200,
  text: "방향을 정하는 글자",
  color: "#dce9f4",
  textAlign: "center",
  verticalAlign: "middle",
});
async function seed(page: Page, type: Item["type"], extra: Partial<Item> = {}) {
  await page.addInitScript(
    (node) => {
      if (
        window !== window.top ||
        sessionStorage.getItem("shape-settings-seed")
      )
        return;
      sessionStorage.setItem("shape-settings-seed", "1");
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({ title: "도형 설정", nodes: [node], edges: [] }),
      );
    },
    { ...item(type), ...extra },
  );
  await page.goto("/");
}
const totalTextAngle = async (
  page: Page,
  selector = "#node-shape > .node-text",
) =>
  page.locator(selector).evaluate((el) => {
    const matrix = (element: Element) =>
      new DOMMatrix(getComputedStyle(element).transform);
    const combined = matrix(el.parentElement!).multiply(matrix(el));
    return (Math.atan2(combined.b, combined.a) * 180) / Math.PI;
  });
const storedNode = async (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0],
  );

test("shape settings validate bounds and retain legacy defaults", () => {
  const doc: Doc = { title: "shape", nodes: [item()], edges: [] };
  expect(validDoc(doc)).toBe(true);
  expect(shapePoints("arrow")).toBe("0,25 65,25 65,0 100,50 65,100 65,75 0,75");
  expect(
    shapePoints("arrow", 100, 100, {
      arrowHeadLength: 0.6,
      arrowShaftWidth: 0.3,
    }),
  ).toBe("0,35 40,35 40,0 100,50 40,100 40,65 0,65");
  for (const patch of [
    { rotateText: "false" },
    { cornerRadius: -1 },
    { cornerRadius: Infinity },
    { cornerRadius: 1001 },
    { arrowHeadLength: 0.09 },
    { arrowHeadLength: 0.81 },
    { arrowShaftWidth: 0.09 },
    { arrowShaftWidth: 0.91 },
  ])
    expect(validDoc({ ...doc, nodes: [{ ...doc.nodes[0], ...patch }] })).toBe(
      false,
    );
  expect(
    validDoc({
      ...doc,
      nodes: [
        {
          ...item(),
          rotateText: false,
          cornerRadius: 24,
          arrowHeadLength: 0.8,
          arrowShaftWidth: 0.1,
        },
      ],
    }),
  ).toBe(true);
});

test("rounded polygons stay finite at extreme radii and ports follow their visible tips", () => {
  for (const type of ["diamond", "triangle", "arrow"]) {
    const path = roundedShapePath({ type, cornerRadius: 1000 }, 40, 30)!;
    expect(path).toContain("Q");
    expect(path).not.toMatch(/NaN|Infinity/);
    expect(path.endsWith("Z")).toBe(true);
  }
  const arrow = { ...item(), cornerRadius: 24, arrowHeadLength: 0.6 };
  const tip = connectionPortPosition(arrow, "right");
  expect(tip.x).toBeLessThan(1);
  expect(tip.y).toBeCloseTo(0.5);
  expect(connectionPortPosition({ ...arrow, cornerRadius: 0 }, "top")).toEqual({
    x: 0.4,
    y: 0,
  });
  const triangle = connectionPortPosition(
    { ...item("triangle"), cornerRadius: 24 },
    "top",
  );
  expect(triangle.x).toBeCloseTo(0.5);
  expect(triangle.y).toBeGreaterThan(0);
});

for (const type of [
  "rect",
  "ellipse",
  "diamond",
  "triangle",
  "arrow",
] as const) {
  test(`${type} labels can stay horizontal through rotation, editing, SVG, sharing and reload`, async ({
    page,
  }) => {
    await seed(page, type);
    const node = page.locator("#node-shape");
    await node.click();
    const checkbox = page.getByRole("checkbox", {
      name: "텍스트 함께 회전",
      exact: true,
    });
    await expect(checkbox).toBeChecked();
    const rotation = page.getByRole("spinbutton", {
      name: "회전 각도",
      exact: true,
    });
    await rotation.fill("45");
    await rotation.blur();
    expect(await totalTextAngle(page)).toBeCloseTo(45);
    await checkbox.uncheck();
    expect(await totalTextAngle(page)).toBeCloseTo(0);
    await rotation.fill("120");
    await rotation.blur();
    expect(await totalTextAngle(page)).toBeCloseTo(0);
    await node.locator(":scope > .node-text").dblclick();
    const editor = node.locator("textarea.inline-editor");
    await expect(editor).toBeVisible();
    expect(
      await totalTextAngle(page, "#node-shape > .inline-editor"),
    ).toBeCloseTo(0);
    await editor.fill("수평으로 읽는 글자");
    await editor.press("Control+Enter");
    await expect(node).toContainText("수평으로 읽는 글자");
    await expect
      .poll(() => storedNode(page))
      .toMatchObject({
        rotation: 120,
        rotateText: false,
        text: "수평으로 읽는 글자",
      });
    const output = await page.evaluate(async () => {
      const { createShareUrl, readShareHash } =
        await import("/src/lib/share-url.ts");
      const { createBoardSvg } = await import("/src/lib/board-svg.ts");
      const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
      const svg = createBoardSvg(doc)!;
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      return {
        shared: await readShareHash(new URL(await createShareUrl(doc)).hash),
        textTransform: parsed
          .querySelector(".shape-text")
          ?.getAttribute("transform"),
        error: !!parsed.querySelector("parsererror"),
      };
    });
    expect(output.shared.nodes[0]).toMatchObject({
      type,
      rotateText: false,
      rotation: 120,
    });
    expect(output.textTransform).toMatch(/^rotate\(-120 /);
    expect(output.error).toBe(false);
    await page.reload();
    expect(await totalTextAngle(page)).toBeCloseTo(0);
    await node.click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    expect(await totalTextAngle(page)).toBeCloseTo(120);
  });
}

for (const type of ["rect", "diamond", "triangle", "arrow"] as const) {
  test(`${type} corner rounding is shared by the live board, SVG and scene previews`, async ({
    page,
  }) => {
    await seed(page, type);
    const node = page.locator("#node-shape");
    await node.click();
    const radius = page.getByRole("spinbutton", {
      name: "모서리 라운드",
      exact: true,
    });
    await radius.fill("24");
    await radius.blur();
    const clip = async () =>
      node.evaluate((el) => getComputedStyle(el, "::before").clipPath);
    if (type === "rect") await expect(node).toHaveCSS("border-radius", "24px");
    else expect(await clip()).toContain("Q");
    await page.getByTitle("실행 취소 (⌘Z)").click();
    if (type === "rect") await expect(node).toHaveCSS("border-radius", "8px");
    else expect(await clip()).not.toContain("Q");
    await page.getByTitle("다시 실행 (⌘⇧Z)").click();
    await expect
      .poll(() => storedNode(page))
      .toMatchObject({ cornerRadius: 24 });
    const svg = await page.evaluate(async () => {
      const { createBoardSvg } = await import("/src/lib/board-svg.ts");
      const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
      const parsed = new DOMParser().parseFromString(
        createBoardSvg(doc)!,
        "image/svg+xml",
      );
      const shape = parsed.querySelector('[data-shape-id="shape"]')!;
      return {
        radius: shape.querySelector("rect")?.getAttribute("rx"),
        path: shape.querySelector("path")?.getAttribute("d"),
      };
    });
    if (type === "rect") expect(svg.radius).toBe("24");
    else expect(svg.path).toContain("Q");
    await page
      .getByRole("button", { name: "발표 여정 설계", exact: true })
      .click();
    await page
      .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
      .click();
    const preview = page.locator(`.journey-thumbnail .node-${type}`);
    await expect(preview).toBeVisible();
    if (type === "rect")
      await expect(preview).toHaveCSS("border-radius", "24px");
    else
      expect(
        await preview.evaluate(
          (el) => getComputedStyle(el, "::before").clipPath,
        ),
      ).toBe(await clip());
    await page.reload();
    if (type === "rect") await expect(node).toHaveCSS("border-radius", "24px");
    else expect(await clip()).toContain("Q");
  });
}

test("arrow proportions adjust the silhouette, text space and ports and reset in one undoable action", async ({
  page,
}) => {
  await seed(page, "arrow");
  const node = page.locator("#node-shape");
  await node.click();
  await page
    .getByRole("spinbutton", { name: "화살촉 길이", exact: true })
    .fill("60");
  await page
    .getByRole("spinbutton", { name: "화살표 몸통 두께", exact: true })
    .fill("30");
  await page
    .getByRole("spinbutton", { name: "화살표 몸통 두께", exact: true })
    .blur();
  const clip = await node.evaluate(
    (el) => getComputedStyle(el, "::before").clipPath,
  );
  expect(clip).toContain("40% 35%");
  await expect(
    page.locator('[data-node-id="shape"][data-connection-port="top"]'),
  ).toHaveCSS("left", "128px");
  await expect
    .poll(() => storedNode(page))
    .toMatchObject({ arrowHeadLength: 0.6, arrowShaftWidth: 0.3 });
  await page
    .getByRole("button", { name: "도형 기본값 사용", exact: true })
    .click();
  await expect(
    page.getByRole("spinbutton", { name: "화살촉 길이", exact: true }),
  ).toHaveValue("35");
  await expect(
    page.getByRole("spinbutton", { name: "화살표 몸통 두께", exact: true }),
  ).toHaveValue("50");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await node.click();
  await expect(
    page.getByRole("spinbutton", { name: "화살촉 길이", exact: true }),
  ).toHaveValue("60");
  await expect(
    page.getByRole("spinbutton", { name: "화살표 몸통 두께", exact: true }),
  ).toHaveValue("30");
});

test("scaled rich labels stay horizontal in editing, export and presentation", async ({
  page,
}) => {
  await seed(page, "rect", {
    w: 640,
    h: 400,
    scale: 2,
    rotation: 55,
    rotateText: false,
    cornerRadius: 12,
    richText: "<p><strong>굵은 글자</strong>도 수평으로 읽어요</p>",
  });
  await page.keyboard.press("0");
  const node = page.locator("#node-shape");
  await node.locator("strong").click();
  expect(await totalTextAngle(page)).toBeCloseTo(0);
  const radius = page.getByRole("spinbutton", {
    name: "모서리 라운드",
    exact: true,
  });
  await expect(radius).toHaveValue("24");
  await radius.fill("48");
  await radius.blur();
  await expect
    .poll(() => storedNode(page))
    .toMatchObject({ cornerRadius: 24, scale: 2 });
  const result = await page.evaluate(async () => {
    const { createBoardSvg } = await import("/src/lib/board-svg.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    const parsed = new DOMParser().parseFromString(
      createBoardSvg(doc)!,
      "image/svg+xml",
    );
    return {
      bold: parsed.querySelector("foreignObject strong")?.textContent,
      error: !!parsed.querySelector("parsererror"),
      radius: parsed
        .querySelector('[data-shape-id="shape"] rect')
        ?.getAttribute("rx"),
    };
  });
  expect(result).toEqual({ bold: "굵은 글자", error: false, radius: "24" });
  await node.locator("strong").dblclick();
  const editor = node.getByRole("textbox", {
    name: "서식 있는 텍스트 편집",
    exact: true,
  });
  await expect(editor).toBeVisible();
  expect(
    await totalTextAngle(page, "#node-shape > .rich-editor-wrap"),
  ).toBeCloseTo(0);
  await editor.fill("편집해도 수평");
  await node
    .getByRole("button", { name: "서식 편집 완료", exact: true })
    .click();
  await expect(node).toContainText("편집해도 수평");
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  expect(await totalTextAngle(page)).toBeCloseTo(0);
  await expect(
    page.getByRole("checkbox", { name: "텍스트 함께 회전", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
});

for (const width of [1440, 390]) {
  test(`shape controls remain usable and match the silhouette at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await seed(page, "arrow", {
      rotation: -35,
      rotateText: false,
      cornerRadius: 24,
      arrowHeadLength: 0.45,
      arrowShaftWidth: 0.35,
      text: "다음 단계",
    });
    await page.keyboard.press("0");
    await page.locator("#node-shape > .node-text").click();
    const inspector = page.locator(".inspector");
    await expect(inspector).toBeVisible();
    await page
      .getByRole("spinbutton", { name: "화살표 몸통 두께", exact: true })
      .scrollIntoViewIfNeeded();
    const bounds = (await inspector.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(await totalTextAngle(page)).toBeCloseTo(0);
    await page.screenshot({
      path: `/private/tmp/whole-board-shape-settings-${width}.png`,
    });
  });
}
