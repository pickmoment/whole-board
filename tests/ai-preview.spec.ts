import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Doc } from "../src/lib/board-types";

const settings = {
  baseUrl: "https://ai.example.test/v1",
  token: "test-token",
  model: "model",
  apiType: "responses",
  effort: "high",
};
const original: Doc = {
  title: "보드 변경 비교",
  nodes: [
    {
      id: "changed",
      type: "text",
      x: 120,
      y: 170,
      w: 240,
      h: 100,
      text: "변경 전 메모",
      color: "#ffffff",
    },
    {
      id: "deleted",
      type: "sticky",
      x: 460,
      y: 170,
      w: 200,
      h: 140,
      text: "삭제될 항목",
      color: "#f5e7a4",
    },
    {
      id: "kept",
      type: "rect",
      x: 120,
      y: 400,
      w: 240,
      h: 100,
      text: "그대로 둘 항목",
      color: "#e1ebdd",
    },
  ],
  edges: [{ id: "old-edge", from: "changed", to: "deleted", color: "#355344" }],
};
const result = {
  summary: "메모 변경과 교체",
  nodes: [
    { ...original.nodes[0], text: "AI가 바꾼 메모", x: 170 },
    original.nodes[2],
    {
      ...original.nodes[1],
      id: "added",
      x: 480,
      y: 390,
      text: "새로 추가된 항목",
    },
  ],
  edges: [{ id: "new-edge", from: "changed", to: "added", color: "#355344" }],
};

async function generate(page: Page) {
  await page.goto("/#ai=true");
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("thoughtspace-board")!).title,
      ),
    )
    .toBe(original.title);
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("combobox", { name: "AI 작업 범위", exact: true })
    .selectOption("board");
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("메모를 바꾸고 새 항목을 추가해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal")).toContainText(result.summary);
}
async function saved(page: Page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ settings, original }) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "whole-board-ai-settings-v1",
        JSON.stringify(settings),
      );
      localStorage.setItem("thoughtspace-board", JSON.stringify(original));
    },
    { settings, original },
  );
  await page.route(settings.baseUrl + "/responses", (route) =>
    route.fulfill({ json: { output_text: JSON.stringify(result) } }),
  );
});

test("board review compares both versions in place, highlights changes and cancels without saving", async ({
  page,
}) => {
  await generate(page);
  const boardZoom = await page
    .getByTitle("100%로 보기", { exact: true })
    .textContent();
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  const preview = page.getByRole("region", {
    name: "AI 보드 변경 미리보기",
    exact: true,
  });
  await expect(preview).toBeVisible();
  await expect(page.locator(".ai-panel")).toBeHidden();
  await expect(preview.locator('[data-review-node-id="changed"]')).toHaveText(
    "AI가 바꾼 메모",
  );
  await expect(
    preview.locator('[data-review-node-id="changed"]'),
  ).toHaveAttribute("data-change", "modified");
  await expect(
    preview.locator('[data-review-node-id="added"]'),
  ).toHaveAttribute("data-change", "added");
  await expect(
    preview.locator('[data-review-node-id="deleted"]'),
  ).toHaveAttribute("data-removed-ghost", "true");
  await expect(preview.locator(".ai-review-legend")).toContainText("추가 1");
  await expect(preview.locator(".ai-review-legend")).toContainText("수정 1");
  await expect(preview.locator(".ai-review-legend")).toContainText("삭제 1");
  await expect(preview.locator("[data-review-edge-id]")).toHaveCount(2);
  const transform = await preview
    .locator(".ai-review-world")
    .getAttribute("style");
  await preview.getByRole("button", { name: "원본 보기", exact: true }).click();
  await expect(preview.locator('[data-review-node-id="changed"]')).toHaveText(
    "변경 전 메모",
  );
  await expect(preview.locator('[data-review-node-id="added"]')).toHaveCount(0);
  await expect(
    preview.locator('[data-review-node-id="deleted"]'),
  ).not.toHaveAttribute("data-removed-ghost", "true");
  await expect(preview.locator(".ai-review-world")).toHaveAttribute(
    "style",
    transform!,
  );
  const box = (await preview.boundingBox())!;
  await page.mouse.move(box.x + box.width - 80, box.y + box.height - 110);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 150, box.y + box.height - 150, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(preview.locator(".ai-review-world")).not.toHaveAttribute(
    "style",
    transform!,
  );
  const panned = await preview
    .locator(".ai-review-world")
    .getAttribute("style");
  await preview
    .getByRole("button", { name: "AI 결과 보기", exact: true })
    .click();
  await expect(preview.locator(".ai-review-world")).toHaveAttribute(
    "style",
    panned!,
  );
  await page.screenshot({ path: "/tmp/whole-board-ai-board-review.png" });
  await page.keyboard.press("Delete");
  await page.keyboard.press("Control+z");
  await expect(preview).toBeVisible();
  expect(await saved(page)).toEqual(original);
  await preview.getByRole("button", { name: "다음 변경", exact: true }).click();
  await expect(preview.locator(".ai-review-navigation")).toContainText("1 /");
  await preview
    .getByRole("button", { name: "미리보기 확대", exact: true })
    .click();
  await expect(preview.locator(".ai-review-world")).not.toHaveAttribute(
    "style",
    transform!,
  );
  await preview
    .getByRole("button", { name: "미리보기 취소", exact: true })
    .click();
  await expect(preview).toHaveCount(0);
  await expect(page.locator(".ai-panel")).toBeVisible();
  await expect(page.getByTitle("100%로 보기", { exact: true })).toHaveText(
    boardZoom!,
  );
  expect(await saved(page)).toEqual(original);
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(page.locator(".ai-proposal")).toContainText(result.summary);
});

test("confirm commits the reviewed changes once and undo restores the original board", async ({
  page,
}) => {
  await generate(page);
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  expect(await saved(page)).toEqual(original);
  await page.getByRole("button", { name: "보드에 적용", exact: true }).click();
  await expect(page.locator(".ai-board-review")).toHaveCount(0);
  await expect(page.locator("#node-changed")).toHaveText("AI가 바꾼 메모");
  await expect(page.locator("#node-deleted")).toHaveCount(0);
  await expect(page.locator("#node-added")).toHaveText("새로 추가된 항목");
  await expect(page.locator(".canvas .board-node")).toHaveCount(3);
  await expect
    .poll(
      async () =>
        (await saved(page)).nodes.find(
          (node: { id: string }) => node.id === "changed",
        ).text,
    )
    .toBe("AI가 바꾼 메모");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator("#node-changed")).toHaveText("변경 전 메모");
  await expect(page.locator("#node-deleted")).toHaveText("삭제될 항목");
  await expect(page.locator("#node-added")).toHaveCount(0);
});

test("mobile review keeps both compare and decision controls on screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await generate(page);
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  const preview = page.locator(".ai-board-review");
  await expect(preview).toBeVisible();
  await expect(
    preview.getByRole("button", { name: "원본 보기", exact: true }),
  ).toBeInViewport();
  await expect(
    preview.getByRole("button", { name: "보드에 적용", exact: true }),
  ).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: "/tmp/whole-board-ai-board-review-mobile.png",
  });
  await preview
    .getByRole("button", { name: "미리보기 취소", exact: true })
    .click();
  expect(await saved(page)).toEqual(original);
});

test("AI launcher reopens the draft from board preview in fullscreen", async ({
  page,
}) => {
  await generate(page);
  await page
    .getByRole("button", { name: "전체 화면 보기", exact: true })
    .click();
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  await expect(page.locator(".ai-panel")).toBeHidden();
  await expect(page.locator(".ai-board-review")).toBeVisible();
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await expect(page.locator(".ai-panel")).toBeVisible();
  await expect(page.locator(".ai-board-review")).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "AI 요청", exact: true }),
  ).toHaveValue("메모를 바꾸고 새 항목을 추가해줘");
  await expect(page.locator(".ai-proposal")).toContainText(result.summary);
  expect((await saved(page)).nodes).toEqual(original.nodes);
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
});

test("AI review preserves layer visibility, opacity and stacking in both versions", async ({
  page,
}) => {
  const layered: Doc = {
    ...original,
    layers: [
      { id: "default", name: "기본", visibility: "visible", locked: false },
      {
        id: "upper",
        name: "위",
        visibility: "dimmed",
        opacity: 0.4,
        locked: false,
      },
      { id: "hidden", name: "숨김", visibility: "hidden", locked: false },
    ],
    nodes: original.nodes.map((node, index) => ({
      ...node,
      layerId: index === 0 ? "upper" : index === 1 ? "hidden" : "default",
    })),
  };
  await page.addInitScript(
    (doc) => localStorage.setItem("thoughtspace-board", JSON.stringify(doc)),
    layered,
  );
  await generate(page);
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  const preview = page.getByRole("region", {
    name: "AI 보드 변경 미리보기",
    exact: true,
  });
  const changed = preview.locator('[data-review-node-id="changed"]');
  const kept = preview.locator('[data-review-node-id="kept"]');
  await expect(changed).toHaveCSS("opacity", "0.4");
  await expect(changed).toHaveCSS("z-index", "5");
  await expect(kept).toHaveCSS("z-index", "2");
  await expect(preview.locator('[data-review-node-id="deleted"]')).toHaveCount(
    0,
  );
  await expect(preview.locator('[data-review-edge-id="old-edge"]')).toHaveCount(
    0,
  );
  await expect(
    preview.locator('[data-review-edge-id][data-change="added"]'),
  ).toHaveAttribute("opacity", "0.4");
  await preview.getByRole("button", { name: "원본 보기", exact: true }).click();
  await expect(changed).toHaveCSS("opacity", "0.4");
  await expect(changed).toHaveCSS("z-index", "5");
  await expect(preview.locator('[data-review-node-id="deleted"]')).toHaveCount(
    0,
  );
});
