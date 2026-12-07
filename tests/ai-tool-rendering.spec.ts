import { reviewAndApplyAI } from "./helpers/ai";
import { expect, test } from "@playwright/test";
import { AI_TOOL_KINDS } from "../src/lib/ai-tools";
import {
  createMathWorksheet,
  writeMathWorksheet,
} from "../src/lib/math-worksheet";
import { writeFlashcards } from "../src/lib/flashcard";
import type { Item } from "../src/lib/board-types";
const baseUrl = "https://ai.example.test/v1";
const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
const settings = {
  baseUrl,
  token: "mock-token",
  model: "company-model",
  apiType: "responses",
  effort: "default",
};
const toolNodes: Item[] = [
  {
    type: "text",
    text: "**Markdown** 생각",
    textAlign: "left",
    verticalAlign: "top",
    autoFit: "height",
  },
  { type: "sticky", text: "- [ ] 할 일", color: "#f5e7a4" },
  { type: "rect", text: "사각형" },
  { type: "ellipse", text: "원" },
  { type: "diamond", text: "조건" },
  { type: "triangle", text: "삼각형" },
  { type: "arrow", text: "방향 화살표" },
  { type: "text", variant: "tree", text: "트리 메모\n  하위 메모" },
  { type: "frame", variant: "column", text: "진행 중" },
  {
    type: "mindmap",
    text: "중심 주제\n  첫 가지\n  둘째 가지",
    w: 500,
    h: 300,
  },
  {
    type: "chart",
    text: JSON.stringify({
      version: 1,
      type: "table",
      title: "원본 데이터",
      data: [
        ["항목", "값"],
        ["A", "10"],
        ["B", "20"],
      ],
      x: 0,
      series: [1],
      open: 1,
      high: 2,
      low: 3,
      close: 4,
    }),
    w: 400,
    h: 260,
  },
  { type: "embed", text: "https://content.example.test/embed" },
  {
    type: "flashcard",
    text: writeFlashcards(
      [
        { question: "물의 화학식은?", answer: "H₂O" },
        { question: "대한민국의 수도는?", answer: "서울" },
      ],
      "기초 상식",
    ),
    w: 360,
    h: 280,
  },
  {
    type: "math",
    text: writeMathWorksheet(createMathWorksheet()),
    w: 520,
    h: 600,
  },
  { type: "icon", icon: "Database", text: "" },
  { type: "icon", emoji: "🧑‍💻", text: "" },
  { type: "frame", text: "구역 제목" },
  { type: "math", text: "sqrt(144)" },
  { type: "graph", text: "sin(x)" },
  { type: "mermaid", text: "flowchart LR\n A[시작] --> B[완료]" },
  {
    type: "pen",
    points: [
      [5, 110],
      [50, 10],
      [90, 80],
      [170, 20],
    ],
    strokeWidth: 4,
    text: "",
  },
  {
    type: "path",
    path: [
      { x: 0, y: 0, out: { x: 45, y: 100 } },
      { x: 180, y: 0, in: { x: 135, y: 100 } },
    ],
    strokeWidth: 3,
    text: "",
  },
  {
    type: "canvas",
    text: "window.__aiToolRun=true;draw((ctx,w,h)=>{ctx.fillStyle='#cc3344';ctx.fillRect(0,0,w,h);});",
  },
  { type: "image", id: "photo", text: "기존 이미지 재배치" },
].map((node, index) => ({
  id: "tool-" + index,
  x: (index % 4) * 600,
  y: Math.floor(index / 4) * 700,
  w: 240,
  h: 180,
  color: "#e1ebdd",
  ...node,
})) as Item[];
// Strokes and technical icons need dark paint, not a pastel fill.
for (const node of toolNodes)
  if (["path", "pen", "icon"].includes(node.type)) node.color = "#355344";

test("AI native tools render after preview and apply while existing image content is preserved", async ({
  page,
}) => {
  expect([...new Set(toolNodes.map((node) => node.type))].sort()).toEqual(
    [...AI_TOOL_KINDS].sort(),
  );
  await page.route("https://content.example.test/embed", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<p>사용자가 제공한 외부 콘텐츠</p>",
    }),
  );
  await page.addInitScript(
    ({ settings, png }) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "whole-board-ai-settings-v1",
        JSON.stringify(settings),
      );
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "모든 도구",
          nodes: [
            {
              id: "photo",
              type: "image",
              x: 40,
              y: 40,
              w: 140,
              h: 100,
              text: "원본",
              color: "#ffffff",
              imageSrc: png,
            },
          ],
          edges: [],
        }),
      );
    },
    { settings, png },
  );
  await page.route(baseUrl + "/**", async (route) => {
    const instructions = route.request().postDataJSON().instructions;
    for (const kind of new Set(toolNodes.map((node) => node.type)))
      expect(instructions).toContain(`${kind}:`);
    const result = {
      summary: "기본 도구와 계산·그림 도구 점검",
      nodes: toolNodes,
      edges: [
        {
          id: "connection",
          from: "tool-0",
          to: "tool-2",
          color: "#355344",
          strokeWidth: 4,
          startArrow: "circle",
          endArrow: "diamond",
          fromPort: "right",
          toPort: "left",
        },
      ],
    };
    await route.fulfill({ json: { output_text: JSON.stringify(result) } });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("각 도구와 기존 이미지를 이용한 보드를 작성해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal .board-node")).toHaveCount(
    toolNodes.length,
  );
  expect(await page.evaluate(() => Object.hasOwn(window, "__aiToolRun"))).toBe(
    false,
  );
  await expect(
    page.locator(".ai-proposal .node-mermaid .mermaid-content svg"),
  ).toBeVisible();
  await reviewAndApplyAI(page);
  const board = page.locator(".canvas");
  await expect(board.locator(".board-node")).toHaveCount(toolNodes.length + 1);
  await expect(board.locator(".node-text strong")).toHaveText("Markdown");
  await expect(
    board.getByRole("checkbox", { name: "미완료 할 일" }),
  ).toBeVisible();
  await expect(board.locator(".node-rect")).toContainText("사각형");
  await expect(board.locator(".node-ellipse")).toContainText("원");
  await expect(board.locator(".node-diamond")).toContainText("조건");
  await expect(board.locator(".node-triangle")).toContainText("삼각형");
  await expect(board.locator(".node-arrow")).toContainText("방향 화살표");
  await expect(board.locator(".tree-memo-content")).toContainText("하위 메모");
  await expect(board.locator(".column-heading")).toContainText("진행 중");
  await expect(board.locator(".node-mindmap svg")).toBeVisible();
  await expect(board.locator(".node-chart table")).toContainText("A");
  await expect(board.locator(".node-embed iframe")).toHaveAttribute(
    "src",
    "https://content.example.test/embed",
  );
  await expect(board.locator(".node-flashcard .flashcard-title")).toHaveText(
    "기초 상식",
  );
  await expect(
    board.locator('.node-flashcard [aria-label="카드 순서"]'),
  ).toHaveText("1 / 2");
  await expect(board.locator(".math-worksheet-card h3")).toHaveText(
    "이동 거리 구하기",
  );
  await expect(board.locator(".worksheet-answer-value")).toContainText("60 m");
  await expect(board.locator('[data-check-status="pass"]')).toHaveCount(1);
  await expect(board.locator(".technical-icon")).toHaveAttribute(
    "aria-label",
    "데이터베이스",
  );
  await expect(board.locator(".visual-emoji")).toHaveText("🧑‍💻");
  await expect(board.locator(".frame-title")).toHaveText("구역 제목");
  await expect(board.locator(".math-result")).toContainText("12");
  await expect(board.locator(".graph-svg path[clip-path]")).toHaveAttribute(
    "d",
    /M.*L/,
  );
  await expect(
    board.locator(".node-mermaid .mermaid-content svg"),
  ).toBeVisible();
  expect(
    await board
      .locator(".node-pen polyline")
      .evaluate((p: SVGPolylineElement) => p.getTotalLength()),
  ).toBeGreaterThan(100);
  expect(
    await board
      .locator(".node-path svg > path")
      .evaluate((p: SVGPathElement) => p.getTotalLength()),
  ).toBeGreaterThan(180);
  await expect(board.locator(".node-path svg > path")).toHaveAttribute(
    "d",
    /C/,
  );
  await expect(board.locator(".node-image img")).toHaveCount(2);
  for (const image of await board.locator(".node-image img").all())
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(1);
  const canvas = page
    .frameLocator(".canvas .node-canvas iframe")
    .locator("canvas");
  await expect
    .poll(() =>
      canvas.evaluate((el: HTMLCanvasElement) =>
        Array.from(el.getContext("2d")!.getImageData(5, 5, 1, 1).data),
      ),
    )
    .toEqual([204, 51, 68, 255]);
  expect(await page.evaluate(() => Object.hasOwn(window, "__aiToolRun"))).toBe(
    false,
  );
  await expect(board.locator(".edge-path")).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.nodes.length,
      ),
    )
    .toBe(toolNodes.length + 1);
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
  expect(saved.edges[0]).toMatchObject({
    strokeWidth: 4,
    startArrow: "circle",
    endArrow: "diamond",
  });
});

test("invalid Mermaid syntax is corrected before the preview becomes applicable", async ({
  page,
}) => {
  await page.addInitScript((settings) => {
    if (window !== window.top) return;
    localStorage.setItem(
      "whole-board-ai-settings-v1",
      JSON.stringify(settings),
    );
  }, settings);
  let attempts = 0;
  await page.route(baseUrl + "/**", async (route) => {
    attempts++;
    const result = {
      nodes: [
        {
          id: "diagram",
          type: "mermaid",
          x: 0,
          y: 0,
          w: 300,
          h: 220,
          color: "#ffffff",
          text:
            attempts === 1
              ? "not a mermaid diagram {{{"
              : "flowchart LR\n A --> B",
        },
      ],
      edges: [],
    };
    await route.fulfill({ json: { output_text: JSON.stringify(result) } });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("Mermaid 흐름도 그려줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal .mermaid-content svg")).toBeVisible();
  expect(attempts).toBe(2);
});
