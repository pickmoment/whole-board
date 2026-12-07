import { expect, test, type Page } from "@playwright/test";
import {
  createQuadraticWorksheet,
  writeMathWorksheet,
} from "../src/lib/math-worksheet";

async function seed(
  page: Page,
  options: { rotation?: number; locked?: boolean } = {},
) {
  await page.addInitScript(
    ({ text, options }) => {
      if (localStorage.getItem("whole-board-workspace")) return;
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "explore",
          boards: [
            {
              id: "explore",
              view: { x: 0, y: 0, zoom: 0.65 },
              doc: {
                title: "표시 영역에서 함수 탐구",
                layers: [
                  {
                    id: "default",
                    name: "풀이",
                    visibility: "visible",
                    locked: !!options.locked,
                  },
                ],
                nodes: [
                  {
                    id: "solution",
                    type: "math",
                    x: 300,
                    y: 70,
                    w: 470,
                    h: 1150,
                    rotation: options.rotation ?? 0,
                    text,
                    color: "#ffffff",
                  },
                ],
                edges: [],
                scenes: [
                  {
                    id: "one",
                    title: "함수 탐구",
                    x: 200,
                    y: 0,
                    w: 700,
                    h: 1300,
                  },
                  {
                    id: "two",
                    title: "다음 장면",
                    x: 1500,
                    y: 0,
                    w: 700,
                    h: 1300,
                  },
                ],
              },
            },
          ],
        }),
      );
    },
    { text: writeMathWorksheet(createQuadraticWorksheet()), options },
  );
  await page.goto("/");
  const node = page.locator("#node-solution");
  await expect(node.locator(".worksheet-graph-line")).toBeVisible();
  return node;
}
const stored = (page: Page) =>
  page.evaluate(() => {
    const board = JSON.parse(localStorage.getItem("whole-board-workspace")!)
      .boards[0];
    const node = board.doc.nodes[0];
    return { node, sheet: JSON.parse(node.text), view: board.view };
  });
const camera = (page: Page) =>
  page.locator(".world").evaluate((el) => getComputedStyle(el).transform);

for (const touch of [false, true]) {
  test.describe(touch ? "touch board" : "mouse board", () => {
    test.use({ hasTouch: touch });
    test("coordinate disclosure opens directly on the card without dragging it or opening the editor", async ({
      page,
    }) => {
      const node = await seed(page);
      const summary = node.locator("summary");
      const before = await camera(page);
      const original = (await stored(page)).node;
      if (touch) await summary.tap();
      else await summary.click();
      await expect(node.locator("details")).toHaveAttribute("open", "");
      await expect(node.getByRole("row")).toHaveCount(6);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await camera(page)).toBe(before);
      await summary.focus();
      await summary.press("Space");
      await expect(node.locator("details")).not.toHaveAttribute("open");
      await summary.press("Enter");
      await expect(node.locator("details")).toHaveAttribute("open", "");
      expect((await stored(page)).node.x).toBe(original.x);
      expect((await stored(page)).node.y).toBe(original.y);
    });
  });
}

test("editing a variable on the board recalculates the graph, saves, undoes and restores after reload", async ({
  page,
}) => {
  const node = await seed(page);
  const variable = node.getByRole("textbox", {
    name: "변수 1 값",
    exact: true,
  });
  await variable.fill("2");
  await variable.press("Enter");
  await expect(node.getByLabel("최종 답", { exact: true })).toContainText("8");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = 8",
  );
  await expect
    .poll(async () => (await stored(page)).sheet.variables[0].value)
    .toBe("2");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(variable).toHaveValue("1");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = 4",
  );
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect(variable).toHaveValue("2");
  await expect
    .poll(async () => (await stored(page)).sheet.variables[0].value)
    .toBe("2");
  await page.reload();
  await expect(variable).toHaveValue("2");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = 8",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a variable slider drag updates live and one undo restores the whole gesture", async ({
  page,
}) => {
  const node = await seed(page);
  const slider = node.getByRole("slider", {
    name: "변수 1 값 탐구",
    exact: true,
  });
  const before = await camera(page);
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(
    node.getByRole("textbox", { name: "변수 1 값", exact: true }),
  ).not.toHaveValue("1");
  await expect(node.locator(".worksheet-graph-point")).not.toHaveText(
    "x = 2 → y = 4",
  );
  expect(await camera(page)).toBe(before);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(
    node.getByRole("textbox", { name: "변수 1 값", exact: true }),
  ).toHaveValue("1");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = 4",
  );
});

for (const rotation of [0, 18]) {
  test(`graph point dragging handles board zoom and ${rotation} degree rotation, keyboard and undo`, async ({
    page,
  }) => {
    const node = await seed(page, { rotation });
    const graph = node.getByRole("slider", {
      name: "그래프 1 지점 이동",
      exact: true,
    });
    const position = await graph.evaluate((el) => {
      const svg = el as SVGSVGElement;
      const m = svg.getScreenCTM()!;
      return [0.5, 0.6, 0.8].map((fraction) => {
        const p = svg.createSVGPoint();
        p.x = 48 + 300 * fraction;
        p.y = 100;
        const screen = p.matrixTransform(m);
        return { x: screen.x, y: screen.y };
      });
    });
    const before = await camera(page);
    await page.mouse.move(position[0].x, position[0].y);
    await page.mouse.down();
    for (const point of position.slice(1))
      await page.mouse.move(point.x, point.y, { steps: 3 });
    await page.mouse.up();
    await expect
      .poll(async () => Number(await graph.getAttribute("aria-valuenow")))
      .toBeCloseTo(3, 3);
    await expect(node.locator(".worksheet-graph-point")).toHaveText(
      "x = 3 → y = 9",
    );
    const draggedPoint = await graph.getAttribute("aria-valuenow");
    expect(await camera(page)).toBe(before);
    await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    await expect(graph).toHaveAttribute("aria-valuenow", "2");
    await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
    await expect(graph).toHaveAttribute("aria-valuenow", draggedPoint!);
    // Keyboard probing starts another undoable interaction.
    await graph.focus();
    await graph.press("Home");
    await expect(graph).toHaveAttribute("aria-valuenow", "-5");
    await expect(node.locator(".worksheet-graph-point")).toHaveText(
      "x = -5 → y = 25",
    );
    await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
    await expect(graph).toHaveAttribute("aria-valuenow", draggedPoint!);
    await expect
      .poll(async () => (await stored(page)).sheet.graphs[0].point)
      .toBe(draggedPoint);
    // Plotting uses a separate probe and must not overwrite the given x variable.
    await expect(
      node.getByRole("textbox", { name: "변수 2 값", exact: true }),
    ).toHaveValue("2");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("presentation exploration works even on a locked worksheet and preserves the saved solution", async ({
  page,
}) => {
  const node = await seed(page, { locked: true });
  await expect(node).toHaveAttribute("inert", "");
  const original = (await stored(page)).node.text;
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(node).not.toHaveAttribute("inert");
  await node
    .getByRole("textbox", { name: "변수 1 값", exact: true })
    .fill("-2");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = -8",
  );
  const slider = node.getByRole("slider", {
    name: "그래프 1 지점 탐색",
    exact: true,
  });
  await slider.focus();
  await slider.press("Home");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = -5 → y = -50 · 표시 범위 밖",
  );
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  const summary = node.locator("summary");
  await summary.focus();
  await summary.press("Space");
  await expect(node.locator("details")).toHaveAttribute("open", "");
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  expect((await stored(page)).node.text).toBe(original);
  await page.keyboard.press("Escape");
  await expect(node).toHaveAttribute("inert", "");
  await expect(node.locator(".worksheet-graph-point")).toHaveText(
    "x = 2 → y = 4",
  );
  expect((await stored(page)).node.text).toBe(original);
});

test("the card can still be selected and moved from its heading", async ({
  page,
}) => {
  const node = await seed(page);
  const heading = node.getByRole("heading", {
    name: "이차함수의 모양 탐구",
    exact: true,
  });
  const box = (await heading.boundingBox())!;
  await page.mouse.move(box.x + 15, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 55, box.y + box.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  await expect(node).toHaveClass(/node-selected/);
  await expect
    .poll(async () => (await stored(page)).node.x)
    .toBeGreaterThan(300);
  await expect
    .poll(async () => (await stored(page)).node.y)
    .toBeGreaterThan(70);
});

test.describe("mobile graph exploration", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("touch dragging the plot and tapping a variable slider do not pan the board", async ({
    page,
  }) => {
    const node = await seed(page);
    await page.keyboard.press("0");
    const graph = node.getByRole("slider", {
      name: "그래프 1 지점 이동",
      exact: true,
    });
    await expect(graph).toBeInViewport();
    const positions = await graph.evaluate((el) => {
      const svg = el as SVGSVGElement;
      return [0.5, 0.8].map((f) => {
        const p = svg.createSVGPoint();
        p.x = 48 + 300 * f;
        p.y = 100;
        const q = p.matrixTransform(svg.getScreenCTM()!);
        return { x: q.x, y: q.y };
      });
    });
    const before = await camera(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ id: 1, ...positions[0] }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ id: 1, ...positions[1] }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(async () => Number(await graph.getAttribute("aria-valuenow")))
      .toBeCloseTo(3, 1);
    expect(await camera(page)).toBe(before);
    const slider = node.getByRole("slider", {
      name: "변수 1 값 탐구",
      exact: true,
    });
    const box = (await slider.boundingBox())!;
    await page.touchscreen.tap(
      box.x + box.width * 0.15,
      box.y + box.height / 2,
    );
    await expect(
      node.getByRole("textbox", { name: "변수 1 값", exact: true }),
    ).not.toHaveValue("1");
    expect(await camera(page)).toBe(before);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.screenshot({
      path: "/tmp/whole-board-worksheet-direct-mobile.png",
      animations: "disabled",
    });
  });
});
