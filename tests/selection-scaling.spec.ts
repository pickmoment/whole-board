import { waitForTextFonts } from "./helpers/fonts";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { scaleSelection, selectionBounds } from "../src/lib/selection-geometry";

const nodes = [
  {
    id: "text",
    type: "text",
    x: 100,
    y: 120,
    w: 220,
    h: 90,
    text: "**생각을 연결하기**",
    color: "#ffffff",
    fontSize: 18,
  },
  {
    id: "rect",
    type: "rect",
    x: 400,
    y: 150,
    w: 160,
    h: 100,
    text: "함께 커지는 도형",
    color: "#e1ebdd",
    fontSize: 16,
  },
  {
    id: "icon",
    type: "icon",
    x: 120,
    y: 300,
    w: 80,
    h: 80,
    text: "아이디어",
    color: "#f5daca",
    icon: "Lightbulb",
  },
  {
    id: "pen",
    type: "pen",
    x: 420,
    y: 320,
    w: 100,
    h: 60,
    text: "",
    color: "#45654b",
    points: [
      [0, 0],
      [40, 60],
      [100, 0],
    ],
  },
  {
    id: "other",
    type: "rect",
    x: 850,
    y: 120,
    w: 140,
    h: 80,
    text: "선택하지 않은 항목",
    color: "#ffffff",
  },
];
const ids = ["text", "rect", "icon", "pen"];
const bounds = selectionBounds(nodes.filter((n) => ids.includes(n.id)))!;

test("one scale preserves relative geometry and prior intrinsic scales", () => {
  const original = [
    ...nodes,
    {
      id: "scaled",
      type: "rect",
      x: 300,
      y: 250,
      w: 60,
      h: 50,
      text: "",
      color: "#fff",
      scale: 2,
    },
  ];
  const resized = scaleSelection(original, [...ids, "scaled"], bounds, 0.75);
  resized
    .filter((n) => n.id !== "other")
    .forEach((n) => {
      const old = original.find((item) => item.id === n.id)!;
      expect(n.w / old.w).toBeCloseTo(0.75);
      expect(n.h / old.h).toBeCloseTo(0.75);
      expect(n.x).toBeCloseTo(bounds.x + (old.x - bounds.x) * 0.75);
      expect(n.y).toBeCloseTo(bounds.y + (old.y - bounds.y) * 0.75);
    });
  expect(resized.find((n) => n.id === "scaled")!.scale).toBe(1.5);
  expect(resized.find((n) => n.id === "other")).toBe(
    original.find((n) => n.id === "other"),
  );
});

async function setup(page: Page) {
  await page.addInitScript((nodes) => {
    if (sessionStorage.getItem("scaling-board-seeded")) return;
    sessionStorage.setItem("scaling-board-seeded", "true");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "그룹 크기 조절",
        nodes,
        edges: [{ id: "edge", from: "text", to: "rect", color: "#82907f" }],
      }),
    );
  }, nodes);
  await page.goto("/");
  await waitForTextFonts(page.locator("#node-text strong"));
  const canvas = (await page.locator(".canvas").boundingBox())!;
  await page.mouse.move(canvas.x + 90, canvas.y + 110);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 590, canvas.y + 400, { steps: 7 });
  await page.mouse.up();
  await expect(page.locator(".board-node.node-selected")).toHaveCount(4);
  await expect(
    page.getByRole("button", { name: "선택 전체 크기 조절" }),
  ).toBeVisible();
  await expect(page.locator(".board-node .resize-handle")).toHaveCount(0);
}
async function resize(page: Page, factor: number) {
  const group = (await page.locator(".group-selection").boundingBox())!;
  const handle = (await page
    .getByRole("button", { name: "선택 전체 크기 조절" })
    .boundingBox())!;
  const x = handle.x + handle.width / 2,
    y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(
    x + group.width * (factor - 1),
    y + group.height * (factor - 1),
    { steps: 8 },
  );
  await page.mouse.up();
}
async function savedNodes(page: Page) {
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("thoughtspace-board") || "null")?.nodes,
  );
}

function expectGeometry(actual: typeof nodes, factor: number) {
  for (const old of nodes) {
    const n = actual.find((item) => item.id === old.id)!;
    if (old.id === "other") {
      expect(n).toEqual(old);
      continue;
    }
    expect(n.w).toBeCloseTo(old.w * factor, 2);
    expect(n.h).toBeCloseTo(old.h * factor, 2);
    expect(n.x).toBeCloseTo(bounds.x + (old.x - bounds.x) * factor, 2);
    expect(n.y).toBeCloseTo(bounds.y + (old.y - bounds.y) * factor, 2);
  }
}

test("group handle scales text, shapes, vectors, spacing and drawings uniformly", async ({
  page,
}) => {
  await setup(page);
  const textBefore = (await page.locator("#node-text strong").boundingBox())!;
  const iconBefore = (await page
    .locator("#node-icon .visual-icon svg")
    .boundingBox())!;
  const lineBefore = (await page.locator("#node-pen polyline").boundingBox())!;
  await resize(page, 1.4);
  await expect
    .poll(
      async () =>
        (await savedNodes(page))?.find((n: { id: string }) => n.id === "text")
          ?.scale,
    )
    .toBeCloseTo(1.4, 3);
  expectGeometry(await savedNodes(page), 1.4);
  const textAfter = (await page.locator("#node-text strong").boundingBox())!;
  const iconAfter = (await page
    .locator("#node-icon .visual-icon svg")
    .boundingBox())!;
  const lineAfter = (await page.locator("#node-pen polyline").boundingBox())!;
  expect(textAfter.height / textBefore.height).toBeCloseTo(1.4, 2);
  expect(iconAfter.width / iconBefore.width).toBeCloseTo(1.4, 2);
  expect(lineAfter.width / lineBefore.width).toBeCloseTo(1.4, 2);
  await expect(page.locator(".edge-path")).toHaveCount(1);
  await resize(page, 0.5);
  await expect
    .poll(
      async () =>
        (await savedNodes(page))?.find((n: { id: string }) => n.id === "text")
          ?.scale,
    )
    .toBeCloseTo(0.7, 3);
  expectGeometry(await savedNodes(page), 0.7);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect
    .poll(
      async () =>
        (await savedNodes(page))?.find((n: { id: string }) => n.id === "text")
          ?.scale,
    )
    .toBeCloseTo(1.4, 3);
  await page.getByTitle("다시 실행 (⌘⇧Z)").click();
  await expect
    .poll(
      async () =>
        (await savedNodes(page))?.find((n: { id: string }) => n.id === "text")
          ?.scale,
    )
    .toBeCloseTo(0.7, 3);
  await page.reload();
  const restored = (await page.locator("#node-text strong").boundingBox())!;
  expect(restored.height / textBefore.height).toBeCloseTo(0.7, 2);
  await expect(page.locator(".edge-path")).toHaveCount(1);
});

test("group scaling works at a changed canvas zoom and single-node resize remains independent", async ({
  page,
}) => {
  await setup(page);
  await page.getByTitle("축소", { exact: true }).click();
  await resize(page, 1.2);
  await expect
    .poll(
      async () =>
        (await savedNodes(page))?.find((n: { id: string }) => n.id === "text")
          ?.scale,
    )
    .toBeCloseTo(1.2, 3);
  expectGeometry(await savedNodes(page), 1.2);
  await page.getByTitle("100%로 보기", { exact: true }).click();
  await page.locator("#node-rect").click({ modifiers: [] });
  // A regular click on an item in the group preserves the group for dragging.
  // Clear it first, then select just the shape.
  await page.keyboard.press("Escape");
  await page.locator("#node-rect").click();
  await expect(page.locator(".group-selection")).toHaveCount(0);
  const before = (await page.locator("#node-rect").boundingBox())!;
  const handle = (await page
    .locator("#node-rect .resize-handle")
    .boundingBox())!;
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    handle.x + handle.width / 2 + 50,
    handle.y + handle.height / 2 + 25,
    { steps: 5 },
  );
  await page.mouse.up();
  const after = (await page.locator("#node-rect").boundingBox())!;
  expect(after.width - before.width).toBeCloseTo(50, 1);
  expect(after.height - before.height).toBeCloseTo(25, 1);
});
