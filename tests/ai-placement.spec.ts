import { expect, test } from "@playwright/test";
import { prepareAIProposal, placeAIAddition } from "../src/lib/ai";
import { selectionBounds } from "../src/lib/selection-geometry";
import type { Doc, Item } from "../src/lib/board-types";

const fresh: Item[] = [
  {
    id: "a",
    type: "rect",
    x: 100,
    y: 200,
    w: 120,
    h: 80,
    color: "#ffffff",
    text: "신규 A",
    groupId: "g",
  },
  {
    id: "b",
    type: "rect",
    x: 450,
    y: 420,
    w: 120,
    h: 80,
    color: "#ffffff",
    text: "신규 B",
    groupId: "g",
  },
];
const original: Doc = {
  title: "위치 기준",
  nodes: [
    {
      ...fresh[0],
      id: "old",
      x: 7000,
      y: 5000,
      groupId: undefined,
      text: "기존 항목",
    },
  ],
  edges: [],
};

test("new AI layouts anchor their visible bounding box at the requested viewport origin", () => {
  const nodes = [{ ...fresh[0], rotation: 35 }, fresh[1]];
  const point = { x: -850, y: 1250 };
  const proposal = prepareAIProposal(
    { nodes, edges: [{ id: "e", from: "a", to: "b", color: "#355344" }] },
    original,
    "add",
    [],
    point,
  );
  const added = proposal.doc.nodes.filter((node) =>
    proposal.ids.includes(node.id),
  );
  const bounds = selectionBounds(added)!;
  expect(bounds.x).toBeCloseTo(point.x, 5);
  expect(bounds.y).toBeCloseTo(point.y, 5);
  expect(added[1].x - added[0].x).toBe(fresh[1].x - fresh[0].x);
  expect(added[1].y - added[0].y).toBe(fresh[1].y - fresh[0].y);
  expect(added[0].groupId).toBe(added[1].groupId);
  expect(proposal.doc.edges[0].from).toBe(added[0].id);
  expect(proposal.doc.edges[0].to).toBe(added[1].id);
  expect(proposal.doc.nodes[0]).toEqual(original.nodes[0]);
});

test("review centers new content in the current viewport after generation and keeps that placement through apply", async ({
  page,
}) => {
  const settings = {
    baseUrl: "https://ai.example.test/v1",
    token: "test",
    model: "model",
    apiType: "responses",
    effort: "default",
  };
  await page.addInitScript(
    ({ original, settings }) => {
      localStorage.setItem(
        "whole-board-ai-settings-v1",
        JSON.stringify(settings),
      );
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "placement",
          boards: [
            {
              id: "placement",
              view: { x: -720, y: 180, zoom: 0.6 },
              doc: original,
            },
          ],
        }),
      );
    },
    { original, settings },
  );
  let release!: () => void;
  const response = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(settings.baseUrl + "/responses", async (route) => {
    await response;
    await route.fulfill({
      json: {
        output_text: JSON.stringify({
          nodes: fresh,
          edges: [],
          summary: "새 항목",
        }),
      },
    });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("새 항목을 추가해줘");
  const requestPoint = await page.locator(".world").evaluate((el) => {
    const matrix = new DOMMatrix((el as HTMLElement).style.transform);
    const canvas = el.closest(".canvas") as HTMLElement;
    return {
      x: (canvas.clientWidth / 2 - matrix.e) / matrix.a,
      y: (canvas.clientHeight / 2 - matrix.f) / matrix.a,
    };
  });
  const startingCamera = await page.locator(".world").getAttribute("style");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "생성 중… 취소", exact: true }),
  ).toBeVisible();
  const canvas = (await page.locator(".canvas").boundingBox())!;
  await page.mouse.move(canvas.x + 60, canvas.y + 220);
  await page.mouse.wheel(100, 120);
  await expect
    .poll(() => page.locator(".world").getAttribute("style"))
    .not.toBe(startingCamera);
  release();
  const openReview = page.getByRole("button", {
    name: "보드에서 미리보기",
    exact: true,
  });
  await expect(openReview).toBeVisible();
  // Move again after generation has finished, before opening board review.
  const beforeReviewMove = await page.locator(".world").getAttribute("style");
  await page.mouse.wheel(-90, 70);
  await expect
    .poll(() => page.locator(".world").getAttribute("style"))
    .not.toBe(beforeReviewMove);
  const point = await page.locator(".world").evaluate((el) => {
    const matrix = new DOMMatrix((el as HTMLElement).style.transform);
    const canvas = el.closest(".canvas") as HTMLElement;
    return {
      x: (canvas.clientWidth / 2 - matrix.e) / matrix.a,
      y: (canvas.clientHeight / 2 - matrix.f) / matrix.a,
    };
  });
  expect(point).not.toEqual(requestPoint);
  await openReview.click();
  const review = page.locator(".ai-board-review");
  const first = review.locator(".ai-review-node").filter({ hasText: "신규 A" });
  const position = await first.evaluate((el) => ({
    x: parseFloat((el as HTMLElement).style.left),
    y: parseFloat((el as HTMLElement).style.top),
  }));
  const layoutBounds = selectionBounds(fresh)!;
  const expected = {
    x: point.x - layoutBounds.w / 2,
    y: point.y - layoutBounds.h / 2,
  };
  expect(position.x).toBeCloseTo(expected.x, 2);
  expect(position.y).toBeCloseTo(expected.y, 2);
  await review
    .getByRole("button", { name: "보드에 적용", exact: true })
    .click();
  await expect(page.locator(".ai-board-review")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes.length,
      ),
    )
    .toBe(3);
  const stored = (await page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes,
  )) as Item[];
  expect(stored.find((node) => node.id === "old")).toEqual(original.nodes[0]);
  const addedA = stored.find((node) => node.text === "신규 A")!;
  const addedB = stored.find((node) => node.text === "신규 B")!;
  expect(addedA.x).toBeCloseTo(expected.x, 2);
  expect(addedA.y).toBeCloseTo(expected.y, 2);
  expect(addedB.x).toBeCloseTo(expected.x + 350, 2);
  expect(addedB.y).toBeCloseTo(expected.y + 220, 2);
});

test("reopening review can reposition the same generated layout without mutating the original proposal", () => {
  const proposal = prepareAIProposal(
    { nodes: fresh, edges: [] },
    original,
    "add",
    [],
  );
  const originalBounds = selectionBounds(
    proposal.doc.nodes.filter((node) => proposal.ids.includes(node.id)),
  )!;
  const first = placeAIAddition(proposal, { x: 500, y: -400 });
  const next = placeAIAddition(proposal, { x: -300, y: 900 });
  const bounds = selectionBounds(
    next.doc.nodes.filter((node) => next.ids.includes(node.id)),
  )!;
  expect(bounds.x + bounds.w / 2).toBeCloseTo(-300, 6);
  expect(bounds.y + bounds.h / 2).toBeCloseTo(900, 6);
  expect(next.ids).toEqual(first.ids);
  expect(next.doc.nodes[0]).toEqual(original.nodes[0]);
  expect(
    selectionBounds(
      proposal.doc.nodes.filter((node) => proposal.ids.includes(node.id)),
    ),
  ).toEqual(originalBounds);
});
