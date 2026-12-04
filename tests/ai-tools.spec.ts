import { reviewAndApplyAI } from "./helpers/ai";
import { expect, test } from "@playwright/test";
import { prepareAIProposal } from "../src/lib/ai";
import { PATH_FACE_EXAMPLE } from "../src/lib/ai-tools";
import type { Doc, Item } from "../src/lib/board-types";
const baseUrl = "https://ai.example.test/v1";
const settings = {
  baseUrl,
  token: "mock-token",
  model: "company-model",
  apiType: "responses",
  effort: "default",
};
const empty: Doc = { title: "AI 도구 점검", nodes: [], edges: [] };
const common = {
  id: "node",
  x: 0,
  y: 0,
  w: 200,
  h: 120,
  color: "#355344",
  text: "",
};

test("invisible drawing data and unsupported tool content cannot be accepted as a successful proposal", () => {
  const invalid = [
    { ...common, type: "path", text: "M0 0 C10 30 80 30 100 0" },
    { ...common, type: "path", path: [] },
    {
      ...common,
      type: "path",
      path: [
        { x: 0, y: 0 },
        { x: 100, y: 40, in: null },
      ],
    },
    {
      ...common,
      type: "path",
      path: [
        { x: 1000, y: 1000 },
        { x: 1200, y: 1100 },
      ],
    },
    { ...common, type: "pen", points: [] },
    {
      ...common,
      type: "pen",
      points: [
        [0, 0],
        [0, 0],
      ],
    },
    { ...common, type: "icon", icon: "ImaginaryServer" },
    { ...common, type: "math", text: "unknownFunction(3)" },
    { ...common, type: "graph", text: "notAFunction(x)" },
    { ...common, type: "canvas", text: "draw((ctx)=> {" },
  ];
  for (const node of invalid)
    expect(() =>
      prepareAIProposal({ nodes: [node], edges: [] }, empty, "add", []),
    ).toThrow();
  const original: Doc = {
    ...empty,
    nodes: [{ ...common, type: "text", text: "그대로" }],
  };
  expect(() =>
    prepareAIProposal(
      { nodes: original.nodes, edges: [] },
      original,
      "selection",
      ["node"],
    ),
  ).toThrow(/변경 사항/);
  const face = prepareAIProposal(
    { nodes: PATH_FACE_EXAMPLE, edges: [] },
    empty,
    "add",
    [],
  );
  expect(face.doc.nodes).toHaveLength(4);
  expect(new Set(face.doc.nodes.map((n) => n.groupId)).size).toBe(1);
});

for (const apiType of ["responses", "chat-completions"] as const) {
  test(`${apiType} repairs a falsely completed face into visible editable native paths`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ settings, empty }) => {
        if (window !== window.top) return;
        localStorage.setItem(
          "whole-board-ai-settings-v1",
          JSON.stringify(settings),
        );
        localStorage.setItem("thoughtspace-board", JSON.stringify(empty));
      },
      { settings: { ...settings, apiType }, empty },
    );
    let attempts = 0;
    await page.route(baseUrl + "/**", async (route) => {
      attempts++;
      const body = route.request().postDataJSON();
      const instructions = body.instructions || body.messages[0].content;
      expect(instructions).toContain("path:[{x,y");
      expect(instructions).toContain("points:[[x,y]");
      const input = JSON.parse(
        apiType === "responses"
          ? body.input[0].content
          : body.messages[1].content,
      );
      if (attempts === 2) {
        expect(input.correction.validationError).toContain("패스");
        expect(input.correction.previousResult.nodes[0].path).toBeUndefined();
      }
      const broken = {
        ...PATH_FACE_EXAMPLE[0],
        path: undefined,
        text: "얼굴을 그렸습니다",
      };
      const text = JSON.stringify({
        summary: "패스로 얼굴을 그렸어요",
        nodes: attempts === 1 ? [broken] : PATH_FACE_EXAMPLE,
        edges: [],
      });
      await route.fulfill({
        json:
          apiType === "responses"
            ? { output_text: text }
            : {
                choices: [
                  { message: { content: text }, finish_reason: "stop" },
                ],
              },
      });
    });
    await page.goto("/?ai=true");
    await page
      .getByRole("button", { name: "AI 작성·수정", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "AI 요청", exact: true })
      .fill("패스로 웃는 얼굴을 그려줘");
    await page
      .getByRole("button", { name: "AI 결과 만들기", exact: true })
      .click();
    await expect(page.locator(".ai-proposal .node-path")).toHaveCount(4);
    expect(attempts).toBe(2);
    const previews = await page
      .locator(".ai-proposal .vector-path-svg > path")
      .evaluateAll((paths) =>
        paths.map((p) => (p as SVGPathElement).getTotalLength()),
      );
    expect(previews.every((length) => length > 10)).toBe(true);
    await reviewAndApplyAI(page);
    await expect(page.locator(".canvas .node-path")).toHaveCount(4);
    await expect(
      page.locator(".canvas .node-canvas,.canvas .visual-emoji"),
    ).toHaveCount(0);
    await expect(
      page.locator(".canvas .node-path .vector-path-svg > path").first(),
    ).toHaveAttribute("d", /Z$/);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
              ?.nodes.length,
        ),
      )
      .toBe(4);
    const board = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("thoughtspace-board")!),
    );
    expect(board.nodes.every((n: Item) => n.path!.length >= 2)).toBe(true);
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await expect(page.locator(".canvas .node-path")).toHaveCount(0);
  });
}

test("invalid drawing responses get only one repair attempt and never become applicable", async ({
  page,
}) => {
  await page.addInitScript(
    ({ settings, empty }) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "whole-board-ai-settings-v1",
        JSON.stringify(settings),
      );
      localStorage.setItem("thoughtspace-board", JSON.stringify(empty));
    },
    { settings, empty },
  );
  let attempts = 0;
  await page.route(baseUrl + "/**", async (route) => {
    attempts++;
    await route.fulfill({
      json: {
        output_text: JSON.stringify({
          summary: "완성",
          nodes: [{ ...common, type: "pen" }],
          edges: [],
        }),
      },
    });
  });
  await page.goto("/?ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("펜으로 스케치해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("points");
  expect(attempts).toBe(2);
  await expect(
    page.getByRole("button", { name: "보드에서 미리보기", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".canvas .board-node")).toHaveCount(0);
});
