import { expect, test, type Page } from "@playwright/test";
import type { Doc, Item } from "../src/lib/board-types";
import {
  applyLayerEdit,
  boardLayers,
  isItemEditable,
  orderedLayerItems,
} from "../src/lib/board-layers";
import { prepareAIProposal } from "../src/lib/ai";
import { validDoc } from "../src/lib/board-document";

const item = (id: string, layerId?: string): Item => ({
  id,
  layerId,
  type: "rect",
  x: id === "a" ? 120 : 420,
  y: 180,
  w: 180,
  h: 100,
  text: id === "a" ? "보호할 내용" : "편집할 내용",
  color: "#e1ebdd",
});
const fixture: Doc = {
  title: "레이어 테스트",
  layers: [
    {
      id: "default",
      name: "기본",
      visibility: "visible",
      locked: false,
    },
    { id: "upper", name: "주석", visibility: "visible", locked: false },
  ],
  nodes: [item("a"), item("b", "upper")],
  edges: [{ id: "link", from: "a", to: "b", color: "#344b3c" }],
};
async function seed(page: Page, doc = fixture) {
  await page.addInitScript((data) => {
    if (sessionStorage.getItem("layer-fixture")) return;
    sessionStorage.setItem("layer-fixture", "1");
    localStorage.setItem("thoughtspace-board", JSON.stringify(data));
  }, doc);
  await page.goto("/");
}
const openLayers = (page: Page) =>
  page.getByRole("button", { name: "레이어", exact: true }).click();
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("thoughtspace-board")!));

test("layer documents validate references and preserve legacy boards", () => {
  expect(validDoc(fixture)).toBe(true);
  expect(validDoc({ title: "legacy", nodes: [item("a")], edges: [] })).toBe(
    true,
  );
  expect(
    boardLayers({ title: "legacy", nodes: [], edges: [] })[0],
  ).toMatchObject({ id: "default", name: "기본" });
  expect(
    boardLayers({
      ...fixture,
      layers: [{ ...fixture.layers![0], name: "기본 레이어" }],
    })[0].name,
  ).toBe("기본");
  for (const layers of [
    [],
    [{ ...fixture.layers![0], visibility: "wrong" }],
    [fixture.layers![0], fixture.layers![0]],
  ]) {
    expect(validDoc({ ...fixture, layers })).toBe(false);
  }
  expect(validDoc({ ...fixture, nodes: [item("a", "missing")] })).toBe(false);
  for (const opacity of [-0.1, 1.1, NaN, Infinity, "0.5"])
    expect(
      validDoc({
        ...fixture,
        layers: [{ ...fixture.layers![0], opacity }, fixture.layers![1]],
      }),
    ).toBe(false);
  expect(
    validDoc({
      ...fixture,
      layers: [{ ...fixture.layers![0], opacity: 0 }, fixture.layers![1]],
    }),
  ).toBe(true);
});

test("locked groups and edges survive bulk changes while insertions use the active layer", () => {
  const before = structuredClone(fixture);
  before.layers![0].locked = true;
  before.nodes.forEach((node) => (node.groupId = "group"));
  expect(isItemEditable(before, before.nodes[1])).toBe(false);
  const after = applyLayerEdit(
    before,
    { ...before, nodes: [item("new", "unknown")], edges: [] },
    "upper",
  );
  expect(after.nodes.find((node) => node.id === "a")).toEqual(before.nodes[0]);
  expect(after.nodes.find((node) => node.id === "b")).toEqual(before.nodes[1]);
  expect(after.edges).toEqual(before.edges);
  expect(after.nodes.find((node) => node.id === "new")?.layerId).toBe("upper");
  expect(validDoc(after)).toBe(true);
  const reordered = { ...fixture, layers: [...fixture.layers!].reverse() };
  expect(orderedLayerItems(reordered).map((node) => node.id)).toEqual([
    "b",
    "a",
  ]);
});

test("AI retains layer membership and can add to boards without the legacy default layer", () => {
  const doc: Doc = {
    ...fixture,
    layers: [fixture.layers![1]],
    nodes: [item("a", "upper")],
    edges: [],
  };
  const changed = prepareAIProposal(
    { nodes: [{ ...item("a"), text: "수정한 내용" }], edges: [] },
    doc,
    "board",
    [],
  );
  expect(changed.doc.nodes[0].layerId).toBe("upper");
  const added = prepareAIProposal(
    { nodes: [item("new")], edges: [] },
    doc,
    "add",
    [],
  );
  expect(validDoc(added.doc)).toBe(true);
  expect(added.doc.nodes.at(-1)?.layerId).toBe("upper");
});

test("visibility, dimming, locking, undo, reload and share preserve layer settings", async ({
  page,
}) => {
  await seed(page);
  await openLayers(page);
  await page
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("25");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await expect(page.locator(".edge-path").locator("..")).toHaveCSS(
    "opacity",
    "0.25",
  );
  await page
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("0");
  await expect(page.locator("#node-a")).toHaveCount(0);
  await expect(page.locator(".edge-path")).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await page.getByRole("button", { name: "기본 잠금", exact: true }).click();
  await expect(page.locator("#node-a")).toHaveAttribute("inert", "");
  await page.getByRole("button", { name: "레이어 패널 닫기" }).click();
  await page.keyboard.press("Control+a");
  await expect(page.locator(".node-selected")).toHaveCount(1);
  await expect(page.locator("#node-b")).toHaveClass(/node-selected/);
  await page.keyboard.press("Delete");
  await expect(page.locator("#node-a")).toHaveCount(1);
  await expect(page.locator("#node-b")).toHaveCount(0);
  await expect.poll(async () => (await stored(page)).nodes.length).toBe(1);
  await page.reload();
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await expect(page.locator("#node-a")).toHaveAttribute("inert", "");
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return await readShareHash(new URL(await createShareUrl(doc)).hash);
  });
  expect(shared).toMatchObject({
    layers: [
      { locked: true, visibility: "dimmed", opacity: 0.25 },
      { id: "upper" },
    ],
  });
});

test("create, rename, insert, move selection, reorder and delete layers", async ({
  page,
}) => {
  await seed(page);
  await openLayers(page);
  await page.getByRole("button", { name: "레이어 추가", exact: true }).click();
  const name = page.getByLabel("1 이름");
  await name.fill("아이디어");
  await name.press("Enter");
  await page.getByRole("button", { name: "레이어 패널 닫기" }).click();
  await page.locator(".canvas").dblclick({ position: { x: 320, y: 420 } });
  await page.locator("textarea.inline-editor").fill("새로운 요소");
  await page.locator("textarea.inline-editor").press("Control+Enter");
  const newNode = page
    .locator(".board-node")
    .filter({ hasText: "새로운 요소" });
  const newLayer = await newNode.getAttribute("data-layer-id");
  expect(newLayer).not.toBe("default");
  await page.keyboard.press("Escape");
  await page.locator("#node-a").click();
  await openLayers(page);
  const row = page.locator(`.layer-row[data-layer-id="${newLayer}"]`);
  await row
    .getByRole("button", { name: "선택한 1개를 이 레이어로 이동" })
    .click();
  await expect(page.locator("#node-a")).toHaveAttribute(
    "data-layer-id",
    newLayer!,
  );
  await row
    .locator(".layer-drag-handle")
    .dragTo(page.locator('.layer-row[data-layer-id="upper"]'));
  await expect
    .poll(async () =>
      (await stored(page)).layers.map((layer: { name: string }) => layer.name),
    )
    .toEqual(["기본", "아이디어", "주석"]);
  await page.getByRole("button", { name: "기본 삭제", exact: true }).click();
  await expect(page.getByLabel("기본 보기 상태", { exact: true })).toHaveCount(
    0,
  );
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(
    page.getByLabel("기본 보기 상태", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("slider", { name: "아이디어 불투명도", exact: true })
    .fill("0");
  await expect(newNode).toHaveCount(0);
  await expect(page.locator("#node-a")).toHaveCount(0);
});

test("locked active layers reject pen and text additions; SVG omits hidden layers", async ({
  page,
}) => {
  await seed(page);
  await openLayers(page);
  await page
    .getByRole("slider", { name: "주석 불투명도", exact: true })
    .fill("0");
  await page
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("25");
  await page.getByRole("button", { name: "기본 잠금", exact: true }).click();
  await page.getByRole("button", { name: "레이어 패널 닫기" }).click();
  await page.keyboard.press("p");
  await page.locator(".canvas").click({ position: { x: 500, y: 400 } });
  await page.keyboard.press("v");
  await page.locator(".canvas").dblclick({ position: { x: 500, y: 400 } });
  await expect(page.locator(".board-node")).toHaveCount(1);
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await pending;
  const fs = await import("node:fs/promises");
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).toContain("보호할 내용");
  expect(svg).not.toContain("편집할 내용");
  expect(svg).toContain('opacity="0.25"');
});

for (const width of [1440, 390]) {
  test(`workspace controls and layers fit at ${width}px without a title bar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await seed(page);
    await expect(page.locator(".topbar")).toHaveCount(0);
    await expect(
      page.locator(
        ".board-header .board-chooser-button, .board-header .save-status",
      ),
    ).toHaveCount(0);
    await expect(
      page.locator(".board-header .workspace-controls, .help-button"),
    ).toHaveCount(0);
    await expect(page.locator(".sidebar-footer[title='도움말']")).toHaveCount(
      1,
    );
    if (width > 640)
      await expect(page.locator(".sidebar-footer")).toBeVisible();
    const header = (await page.locator(".board-header").boundingBox())!;
    expect(header.y).toBe(0);
    await openLayers(page);
    const panel = (await page.locator(".layers-panel").boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({ path: `test-results/layers-${width}.png` });
  });
}

test("solo visibility sits beside locking, activates its layer and undoes as one change", async ({
  page,
}) => {
  const doc = structuredClone(fixture);
  doc.layers![0].visibility = "dimmed";
  doc.layers![1].locked = true;
  await seed(page, doc);
  await openLayers(page);
  const row = page.locator('.layer-row[data-layer-id="upper"]');
  const solo = row.getByRole("button", { name: "주석만 보기", exact: true });
  await expect(solo.locator("..")).toHaveClass("layer-row-heading");
  await solo.click();
  await expect(page.locator(".current-layer-name")).toHaveText("주석");
  await expect(page.locator("#node-a")).toHaveCount(0);
  await expect(page.locator("#node-b")).toHaveCSS("opacity", "1");
  await expect(page.locator("#node-b")).toHaveAttribute("inert", "");
  await expect(page.locator(".edge-path")).toHaveCount(0);
  await expect
    .poll(async () => (await stored(page)).layers)
    .toMatchObject([
      { id: "default", visibility: "hidden", locked: false },
      { id: "upper", visibility: "visible", locked: true },
    ]);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await expect(page.locator("#node-b")).toHaveAttribute("inert", "");
  await expect(page.locator(".edge-path")).toHaveCount(1);
});

test("unlock-only protects other layers without changing visibility and undoes in one step", async ({
  page,
}) => {
  const doc = structuredClone(fixture);
  doc.layers![0].visibility = "dimmed";
  doc.layers![1].locked = true;
  await seed(page, doc);
  await openLayers(page);
  await page
    .getByRole("button", { name: "주석만 잠금 해제", exact: true })
    .click();
  await expect(page.locator(".current-layer-name")).toHaveText("주석");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await expect(page.locator("#node-a")).toHaveAttribute("inert", "");
  await expect(page.locator("#node-b")).not.toHaveAttribute("inert", "");
  await expect(page.locator(".edge-path")).toHaveCount(1);
  await expect
    .poll(async () => (await stored(page)).layers)
    .toMatchObject([
      { id: "default", visibility: "dimmed", locked: true },
      { id: "upper", visibility: "visible", locked: false },
    ]);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator("#node-a")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#node-b")).toHaveAttribute("inert", "");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
});

test("opacity unifies visibility with quick endpoints, undo, reload and one undo per drag", async ({
  page,
}) => {
  const doc = structuredClone(fixture);
  doc.layers![0].visibility = "dimmed";
  await seed(page, doc);
  await openLayers(page);
  const row = page.locator('.layer-row[data-layer-id="default"]');
  const slider = row.getByRole("slider", {
    name: "기본 불투명도",
    exact: true,
  });
  await expect(slider).toHaveValue("25");
  await expect(
    row.getByRole("button", { name: "기본 잠금", exact: true }).locator(".."),
  ).toHaveClass("layer-row-heading");
  await row
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("0");
  await expect(page.locator("#node-a")).toHaveCount(0);
  await expect(slider).toHaveValue("0");
  await expect(slider).toBeEnabled();
  await row
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("100");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "1");
  await slider.fill("60");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.6");
  await expect(page.locator(".edge-path").locator("..")).toHaveCSS(
    "opacity",
    "0.6",
  );
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(slider).toHaveValue("100");
  await slider.fill("60");
  await row
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("0");
  await expect
    .poll(async () => (await stored(page)).layers[0])
    .toMatchObject({ opacity: 0.6, visibility: "hidden" });
  await page.reload();
  await openLayers(page);
  await expect(slider).toHaveValue("0");
  await row
    .getByRole("slider", { name: "기본 불투명도", exact: true })
    .fill("100");
  await expect(slider).toHaveValue("100");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "1");
  await slider.fill("60");
  const bounds = (await slider.boundingBox())!;
  await page.mouse.move(
    bounds.x + 8 + (bounds.width - 16) * 0.6,
    bounds.y + bounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds.x + bounds.width * 0.2,
    bounds.y + bounds.height / 2,
    { steps: 4 },
  );
  await page.mouse.move(
    bounds.x + bounds.width * 0.4,
    bounds.y + bounds.height / 2,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(slider).not.toHaveValue("60");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(slider).toHaveValue("60");
});

test("populated layers delete their contents and connections and undo restores everything", async ({
  page,
}) => {
  await seed(page);
  await openLayers(page);
  await page.getByRole("button", { name: "기본 삭제", exact: true }).click();
  await expect(page.locator("#node-a")).toHaveCount(0);
  await expect(page.locator("#node-b")).toBeVisible();
  await expect(page.locator(".edge-path")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "주석 삭제", exact: true }),
  ).toBeDisabled();
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator("#node-a")).toBeVisible();
  await expect(page.locator(".edge-path")).toHaveCount(1);
  await page.getByRole("button", { name: "기본 잠금", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "기본 삭제", exact: true }),
  ).toBeDisabled();
});

test("merge down keeps all items and connections, applies the lower layer settings and undoes once", async ({
  page,
}) => {
  const doc = structuredClone(fixture);
  doc.layers![0].opacity = 0.7;
  doc.layers![1].locked = true;
  await seed(page, doc);
  await openLayers(page);
  const merge = page.getByRole("button", {
    name: "주석 아래 레이어와 통합",
    exact: true,
  });
  await expect(merge).toBeDisabled();
  await page
    .getByRole("button", { name: "주석 잠금 해제", exact: true })
    .click();
  await merge.click();
  await expect(page.locator(".layer-row")).toHaveCount(1);
  await expect(page.locator("#node-b")).toHaveAttribute(
    "data-layer-id",
    "default",
  );
  await expect(page.locator("#node-b")).toHaveCSS("opacity", "0.7");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.7");
  await expect(page.locator(".edge-path")).toHaveCount(1);
  await expect(page.locator(".current-layer-name")).toHaveText("기본");
  await expect
    .poll(async () =>
      (await stored(page)).nodes.map((node: Item) => [node.id, node.x, node.y]),
    )
    .toEqual(fixture.nodes.map((node) => [node.id, node.x, node.y]));
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator(".layer-row")).toHaveCount(2);
  await expect(page.locator("#node-b")).toHaveAttribute(
    "data-layer-id",
    "upper",
  );
  await expect(page.locator("#node-b")).toHaveCSS("opacity", "1");
});

test("dragging across several layers moves one layer without swapping the others and supports undo", async ({
  page,
}) => {
  const doc = structuredClone(fixture);
  doc.layers!.push({
    id: "top",
    name: "상단",
    locked: false,
    visibility: "visible",
  });
  await seed(page, doc);
  await openLayers(page);
  await expect(
    page.locator(
      '.layers-panel button[title="위로"], .layers-panel button[title="아래로"]',
    ),
  ).toHaveCount(0);
  const handle = page.getByRole("button", { name: "상단 선택", exact: true });
  await handle.dragTo(page.locator('.layer-row[data-layer-id="default"]'));
  await expect
    .poll(async () =>
      (await stored(page)).layers.map((layer: { id: string }) => layer.id),
    )
    .toEqual(["top", "default", "upper"]);
  await expect(page.locator(".current-layer-name")).toHaveText("상단");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect
    .poll(async () =>
      (await stored(page)).layers.map((layer: { id: string }) => layer.id),
    )
    .toEqual(["default", "upper", "top"]);
  await handle.press("Alt+ArrowDown");
  await expect
    .poll(async () =>
      (await stored(page)).layers.map((layer: { id: string }) => layer.id),
    )
    .toEqual(["default", "top", "upper"]);
});

test("the eye cycles three states, renders intermediate opacity and remembers the hidden value", async ({
  page,
}) => {
  await seed(page);
  await openLayers(page);
  const row = page.locator('.layer-row[data-layer-id="default"]');
  const eye = row.getByRole("button", {
    name: "기본 보기 상태 전환",
    exact: true,
  });
  const slider = row.getByRole("slider", {
    name: "기본 불투명도",
    exact: true,
  });
  await expect(eye).toHaveAttribute("data-visibility-state", "visible");
  await eye.click();
  await expect(slider).toHaveValue("25");
  await expect(eye).toHaveAttribute("aria-pressed", "mixed");
  await expect(eye.locator("svg")).toHaveAttribute("opacity", "0.4");
  await eye.click();
  await expect(slider).toHaveValue("0");
  await expect(page.locator("#node-a")).toHaveCount(0);
  await eye.click();
  await expect(slider).toHaveValue("25");
  await expect(page.locator("#node-a")).toHaveCSS("opacity", "0.25");
  await eye.click();
  await expect(slider).toHaveValue("100");
  await slider.fill("60");
  await expect(eye).toHaveAttribute("data-visibility-state", "dimmed");
  await eye.click();
  await expect(slider).toHaveValue("0");
  await expect
    .poll(async () => (await stored(page)).layers[0])
    .toMatchObject({ visibility: "hidden", opacity: 0.6, dimmedOpacity: 0.6 });
  await page.reload();
  await openLayers(page);
  await eye.click();
  await expect(slider).toHaveValue("60");
  await eye.click();
  await expect(slider).toHaveValue("100");
  await eye.click();
  await expect(slider).toHaveValue("60");
});
