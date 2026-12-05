import { expect, test } from "@playwright/test";
import {
  indentMindMap,
  layoutMindMap,
  newlineMindMap,
  parseMindMap,
  MINDMAP_EXAMPLE,
} from "../src/lib/mindmap";
import { validateAITool } from "../src/lib/ai-tools";
import type { Doc, Item } from "../src/lib/board-types";

const text = "제품 아이디어\n  기획\n    요구사항\n  개발\n    구현";
const item: Item = {
  id: "note",
  type: "text",
  x: 180,
  y: 180,
  w: 300,
  h: 200,
  text,
  color: "#ffffff",
};
const empty: Doc = { title: "마인드맵 테스트", nodes: [], edges: [] };

test("indented notes parse and lay out into non-overlapping branches on both sides", () => {
  const tree = parseMindMap(
    "중심\n  - 첫 가지\n    - 상세\n\t* 둘째 가지\n\t\t1. 실행",
  );
  expect(tree.children.map((n) => n.text)).toEqual(["첫 가지", "둘째 가지"]);
  expect(tree.children[0].children[0].text).toBe("상세");
  const layout = layoutMindMap(tree);
  expect(layout.boxes).toHaveLength(5);
  expect(layout.boxes.some((n) => n.side === -1)).toBe(true);
  expect(layout.boxes.some((n) => n.side === 1)).toBe(true);
  expect(
    layout.boxes.find((box) => box.text === "첫 가지")!.lines.join(""),
  ).toBe("첫 가지");
  expect(
    layout.boxes.find((box) => box.text === "둘째 가지")!.lines.join(""),
  ).toBe("둘째 가지");
  expect(layout.boxes.find((box) => box.text === "상세")!.lines.join("")).toBe(
    "상세",
  );
  expect(layout.boxes[0].lines).toEqual(["중심"]);
  for (let i = 0; i < layout.boxes.length; i++)
    for (let j = i + 1; j < layout.boxes.length; j++) {
      const a = layout.boxes[i],
        b = layout.boxes[j];
      expect(
        Math.abs(a.x - b.x) >= (a.w + b.w) / 2 ||
          Math.abs(a.y - b.y) >= (a.h + b.h) / 2,
      ).toBe(true);
    }
  expect(() => parseMindMap("주제\n다른 주제")).toThrow("들여써");
  expect(() => parseMindMap("")).toThrow("중심 주제");
  expect(() =>
    parseMindMap(
      "주제\n" + Array.from({ length: 500 }, () => "  가지").join("\n"),
    ),
  ).toThrow("500개");
});

test("Tab, Shift+Tab and Enter keep tree editing predictable", () => {
  const source = "중심\n가지";
  const indented = indentMindMap(source, 3, 5);
  expect(indented).toEqual({ text: "중심\n  가지", start: 5, end: 7 });
  expect(indentMindMap(indented.text, 5, 7, true)).toEqual({
    text: source,
    start: 3,
    end: 5,
  });
  expect(indentMindMap("중심\n  가지", 0, 7).text).toBe("  중심\n    가지");
  expect(newlineMindMap("중심", 2, 2).text).toBe("중심\n  ");
  expect(newlineMindMap("중심\n  가지", 7, 7).text).toBe("중심\n  가지\n  ");
  expect(newlineMindMap("중심\n  ", 5, 5).text).toBe("중심\n  \n");
  expect(() =>
    validateAITool({ ...item, type: "mindmap", text }),
  ).not.toThrow();
  expect(() =>
    validateAITool({ ...item, type: "mindmap", text: "주제\n가지" }),
  ).toThrow("들여써");
});

async function seed(page: any, doc: Doc = empty, ai = false) {
  await page.addInitScript((doc: Doc) => {
    if (window !== window.top) return;
    localStorage.setItem("thoughtspace-board", JSON.stringify(doc));
  }, doc);
  await page.goto(ai ? "/#ai=true" : "/");
}

test("mind map item supports live notes, keyboard indentation, large editing, SVG and reload", async ({
  page,
}) => {
  await seed(page);
  await page
    .getByRole("button", { name: "마인드맵 추가", exact: true })
    .click();
  const node = page.locator(".canvas .node-mindmap");
  await expect(node.locator("svg [data-mindmap-node]")).toHaveCount(1);
  await expect(node.locator("svg [data-mindmap-edge]")).toHaveCount(0);
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "원문 편집", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "마인드맵 트리 메모 편집",
    exact: true,
  });
  await editor.fill(text);
  await expect(node.locator("svg [data-mindmap-node]")).toHaveCount(5);
  await expect(node.locator("[data-mindmap-order]")).toHaveCount(2);
  await expect(node.locator('[data-mindmap-order="1"] circle')).toHaveCount(1);
  await expect(node.locator('[data-mindmap-order="1"] text')).toHaveText("1");
  await expect(node.locator('[data-mindmap-order="2"] text')).toHaveText("2");
  await expect(node.locator('[data-mindmap-node="1"] text')).toHaveText("기획");
  await expect(node.locator('[data-mindmap-node="3"] text')).toHaveText("개발");
  const tints = await node.locator("svg").evaluate((svg) =>
    Array.from(svg.querySelectorAll("[data-mindmap-node]")).map((group) => {
      const rect = group.querySelector("rect")!,
        id = group.getAttribute("data-mindmap-node")!;
      return {
        id: Number(id),
        opacity: Number(rect.getAttribute("fill-opacity")),
        fill: rect.getAttribute("fill"),
        stroke: rect.getAttribute("stroke"),
        edge: svg
          .querySelector(`[data-mindmap-edge="${id}"]`)
          ?.getAttribute("fill"),
      };
    }),
  );
  for (const tint of tints) {
    expect(tint.opacity).toBeGreaterThan(0);
    expect(tint.opacity).toBeLessThan(1);
    expect(tint.fill).toBe(tint.stroke);
    if (tint.id) expect(tint.fill).toBe(tint.edge);
  }
  const opacity = (id: number) => tints.find((tint) => tint.id === id)!.opacity;
  expect(opacity(0)).toBeGreaterThan(opacity(1));
  expect(opacity(1)).toBeGreaterThan(opacity(2));
  expect(opacity(0)).toBeGreaterThan(opacity(3));
  expect(opacity(3)).toBeGreaterThan(opacity(4));
  await editor.fill("메모");
  await editor.press("End");
  await editor.press("Enter");
  await editor.pressSequentially("가지");
  await expect(editor).toHaveValue("메모\n  가지");
  await editor.press("Tab");
  await expect(editor).toHaveValue("메모\n    가지");
  await editor.press("Shift+Tab");
  await expect(editor).toHaveValue("메모\n  가지");
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "완료", exact: true })
    .click();
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  const modal = page.locator(".edit-code-modal");
  await modal.getByRole("button", { name: "원문 편집", exact: true }).click();
  await modal
    .getByRole("textbox", { name: "마인드맵 트리 메모 편집", exact: true })
    .fill(text);
  await expect(
    modal.locator(".edit-preview svg [data-mindmap-node]"),
  ).toHaveCount(5);
  await page.screenshot({
    path: "/tmp/whole-board-mindmap-editor.png",
    animations: "disabled",
  });
  await modal.getByRole("button", { name: "완료", exact: true }).click();
  await expect(node.locator("svg")).toContainText("요구사항");
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const path = await (await download).path();
  const fs = await import("node:fs/promises");
  const svg = await fs.readFile(path!, "utf8");
  expect(svg).toContain("data-mindmap-node");
  expect(svg).toContain("요구사항");
  const valid = await page.evaluate(
    (svg) =>
      new DOMParser()
        .parseFromString(svg, "image/svg+xml")
        .querySelector("parsererror") === null,
    svg,
  );
  expect(valid).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0]
            ?.text,
      ),
    )
    .toBe(text);
  await page.reload();
  await expect(node.locator("svg [data-mindmap-node]")).toHaveCount(5);
});

test("existing tree notes convert without losing text or connections and support undo", async ({
  page,
}) => {
  await seed(page, {
    title: "메모 변환",
    nodes: [item, { ...item, id: "other", x: 600, text: "연결 대상" }],
    edges: [{ id: "link", from: "note", to: "other", color: "#355344" }],
  });
  await page.locator("#node-note").click();
  await page
    .getByRole("button", { name: "마인드맵으로 변환", exact: true })
    .click();
  await expect(page.locator("#node-note")).toHaveClass(/node-mindmap/);
  await expect(page.locator("#node-note [data-mindmap-node]")).toHaveCount(5);
  await expect(page.locator('.edge-path[data-edge-id="link"]')).toHaveCount(1);
  await page
    .getByRole("button", { name: "트리 메모로 전환", exact: true })
    .click();
  await expect(page.locator("#node-note")).toHaveClass(/node-text/);
  await expect(
    page.getByRole("button", { name: "트리 메모 크게 편집", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".inspector-content-summary")).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator("#node-note")).toHaveClass(/node-mindmap/);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator("#node-note")).toHaveClass(/node-text/);
  await expect(page.locator('.edge-path[data-edge-id="link"]')).toHaveCount(1);
});

test("mobile toolbar can add a fitted mind map and large editor remains usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page
    .getByRole("button", { name: "마인드맵 추가", exact: true })
    .click();
  await expect(page.locator(".node-mindmap svg")).toBeInViewport();
  await expect(page.locator(".node-mindmap [data-mindmap-node]")).toHaveCount(
    1,
  );
  await expect(
    page.locator(".node-mindmap [data-mindmap-node] text"),
  ).toHaveText("새로운 아이디어");
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "원문 편집", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "마인드맵 트리 메모 편집",
    exact: true,
  });
  await editor.fill(text);
  await expect(
    page.locator(".edit-preview svg [data-mindmap-node]"),
  ).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: "/tmp/whole-board-mindmap-mobile.png",
    animations: "disabled",
  });
});

test("AI mind maps use tree notes and work in board comparison before applying", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "whole-board-ai-settings-v1",
      JSON.stringify({
        baseUrl: "https://ai.example.test/v1",
        token: "test-token",
        model: "model",
        apiType: "responses",
        effort: "high",
      }),
    ),
  );
  await page.route("https://ai.example.test/v1/responses", (route) =>
    route.fulfill({
      json: {
        output_text: JSON.stringify({
          summary: "트리로 정리",
          nodes: [
            { ...item, type: "mindmap", w: 900, h: 500, text: MINDMAP_EXAMPLE },
          ],
          edges: [],
        }),
      },
    }),
  );
  await seed(page, empty, true);
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("마인드맵으로 정리해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal svg.mindmap-content")).toBeVisible();
  await page
    .getByRole("button", { name: "보드에서 미리보기", exact: true })
    .click();
  await expect(page.locator(".ai-board-review .mindmap-content")).toBeVisible();
  await page.getByRole("button", { name: "보드에 적용", exact: true }).click();
  await expect(
    page.locator(".canvas .node-mindmap [data-mindmap-node]"),
  ).toHaveCount(10);
});
