import { editItemContent } from "./helpers/content-editor";
import { reviewAndApplyAI } from "./helpers/ai";
import { expect, test } from "@playwright/test";
import { mergeAIProposal } from "../src/lib/ai-merge";
import { prepareAIProposal, type AIProposal } from "../src/lib/ai";
import type { Doc } from "../src/lib/board-types";
import { validDoc } from "../src/lib/board-document";

const original: Doc = {
  title: "병행 편집",
  nodes: [
    {
      id: "ai",
      type: "text",
      x: 100,
      y: 200,
      w: 180,
      h: 100,
      text: "원래 내용",
      color: "#ffffff",
    },
    {
      id: "manual",
      type: "text",
      x: 460,
      y: 200,
      w: 180,
      h: 100,
      text: "다른 항목",
      color: "#ffffff",
    },
  ],
  edges: [{ id: "edge", from: "ai", to: "manual", color: "#355344" }],
};
function proposal(doc: Doc): AIProposal {
  return {
    doc,
    ids: ["ai"],
    summary: "변경",
    added: 0,
    modified: 1,
    removed: 0,
  };
}

test("merging preserves unrelated items, fields, metadata and edge styles", () => {
  const current = structuredClone(original);
  current.nodes[0].x += 80;
  current.nodes[1].text = "수동 수정";
  current.title = "직접 바꾼 제목";
  current.edges[0].color = "#ff0000";
  const next = prepareAIProposal(
    {
      nodes: original.nodes.map((n) =>
        n.id === "ai" ? { ...n, text: "AI 결과" } : n,
      ),
      edges: original.edges,
    },
    original,
    "board",
    [],
  );
  const merged = mergeAIProposal(next, original, current);
  expect(merged.conflicts).toEqual([]);
  expect(merged.doc.nodes[0]).toMatchObject({ text: "AI 결과", x: 180 });
  expect(merged.doc.nodes[1].text).toBe("수동 수정");
  expect(merged.doc.title).toBe("직접 바꾼 제목");
  expect(merged.doc.edges[0]).toMatchObject({ id: "edge", color: "#ff0000" });
  expect(original.nodes[0].text).toBe("원래 내용");
});

test("conflicting fields prefer AI and do not discard other manual fields", () => {
  const current = structuredClone(original),
    next = structuredClone(original);
  current.nodes[0] = {
    ...current.nodes[0],
    text: "수동 내용",
    color: "#ff0000",
  };
  next.nodes[0].text = "AI 내용";
  const merged = mergeAIProposal(proposal(next), original, current);
  expect(merged.conflicts).toEqual(["node:ai"]);
  expect(merged.doc.nodes[0]).toMatchObject({
    text: "AI 내용",
    color: "#ff0000",
  });
  expect(mergeAIProposal(proposal(next), original, next).conflicts).toEqual([]);
});

test("manual additions and deletions survive adding fresh AI content", () => {
  const current = structuredClone(original),
    next = structuredClone(original);
  current.nodes.shift();
  current.edges = [];
  current.nodes.push({ ...original.nodes[0], id: "manual-new" });
  next.nodes.push({ ...original.nodes[0], id: "ai-new", text: "추가 결과" });
  const merged = mergeAIProposal(proposal(next), original, current);
  expect(merged.conflicts).toEqual([]);
  expect(merged.doc.nodes.map((n) => n.id)).toEqual([
    "manual",
    "manual-new",
    "ai-new",
  ]);
  expect(merged.doc.edges).toEqual([]);
});

test("AI deletion wins a conflict and removes dangling manually added connections", () => {
  const current = structuredClone(original),
    next = structuredClone(original);
  current.nodes[0].text = "삭제 전 수정";
  current.edges.push({ ...current.edges[0], id: "new-edge" });
  next.nodes.shift();
  next.edges = [];
  const merged = mergeAIProposal(proposal(next), original, current);
  expect(merged.conflicts).toContain("node:ai");
  expect(merged.conflicts).toContain("edge:new-edge");
  expect(merged.doc.edges).toEqual([]);
  expect(validDoc(merged.doc)).toBe(true);
  const restored = mergeAIProposal(proposal(original), next, current);
  expect(validDoc(restored.doc)).toBe(true);
});

const settings = {
  baseUrl: "https://ai.example.test/v1",
  token: "test-token",
  model: "model",
  apiType: "responses",
  effort: "high",
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ original, settings }) => {
      if (window !== window.top) return;
      localStorage.setItem("thoughtspace-board", JSON.stringify(original));
      localStorage.setItem(
        "whole-board-ai-settings-v1",
        JSON.stringify(settings),
      );
    },
    { original, settings },
  );
});

test("AI add can apply after edits made while generation was in flight", async ({
  page,
}) => {
  let release!: () => void,
    requested = false;
  const responseReady = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(settings.baseUrl + "/responses", async (route) => {
    requested = true;
    await responseReady;
    await route.fulfill({
      json: {
        output_text: JSON.stringify({
          summary: "새 항목",
          nodes: [{ ...original.nodes[0], id: "fresh", text: "AI 추가 결과" }],
          edges: [],
        }),
      },
    });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("새로운 메모를 추가해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect.poll(() => requested).toBe(true);
  await page.locator("#node-manual").click();
  await editItemContent(page, "생성 중에 직접 고친 내용");
  release();
  await expect(page.locator(".ai-proposal")).toContainText("새 항목");
  await expect(
    page.getByRole("button", { name: "보드에서 미리보기", exact: true }),
  ).toBeEnabled();
  await reviewAndApplyAI(page);
  await expect(page.locator(".canvas .board-node")).toHaveCount(3);
  await expect(page.locator("#node-manual")).toContainText(
    "생성 중에 직접 고친 내용",
  );
  await expect(page.locator(".canvas")).toContainText("AI 추가 결과");
});

test("AI conflict warns without blocking apply and undo restores the manual version", async ({
  page,
}) => {
  await page.route(settings.baseUrl + "/responses", async (route) => {
    const input = JSON.parse(route.request().postDataJSON().input[0].content);
    await route.fulfill({
      json: {
        output_text: JSON.stringify({
          summary: "선택 수정",
          nodes: input.board.nodes.map((n: any) => ({
            ...n,
            text: "AI 최종 결과",
          })),
          edges: [],
        }),
      },
    });
  });
  await page.goto("/#ai=true");
  await page.locator("#node-ai").click();
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("선택한 메모를 수정해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal")).toContainText("선택 수정");
  await editItemContent(page, "같은 항목의 수동 수정");
  await expect(page.locator(".ai-proposal [role=status]")).toContainText(
    "충돌하는 항목 1개",
  );
  await page.locator("#node-manual").click();
  await editItemContent(page, "관련 없는 수동 수정");
  const apply = page.getByRole("button", {
    name: "보드에서 미리보기",
    exact: true,
  });
  await expect(apply).toBeEnabled();
  await apply.click();
  await page.getByRole("button", { name: "보드에 적용", exact: true }).click();
  await expect(page.locator("#node-ai")).toContainText("AI 최종 결과");
  await expect(page.locator("#node-manual")).toContainText(
    "관련 없는 수동 수정",
  );
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator("#node-ai")).toContainText("같은 항목의 수동 수정");
  await expect(page.locator("#node-manual")).toContainText(
    "관련 없는 수동 수정",
  );
});
