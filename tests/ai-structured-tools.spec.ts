import { expect, test } from "@playwright/test";
import { aiContext, prepareAIProposal } from "../src/lib/ai";
import { AI_TOOL_GUIDE, AI_TOOL_KINDS } from "../src/lib/ai-tools";
import type { Doc, Item } from "../src/lib/board-types";
import {
  MAX_FLASHCARDS,
  readFlashcardDeck,
  writeFlashcards,
} from "../src/lib/flashcard";
import {
  createMathWorksheet,
  readMathWorksheet,
  writeMathWorksheet,
} from "../src/lib/math-worksheet";
import { evaluateMathWorksheet } from "../src/lib/math-worksheet-evaluation";
import { reviewAndApplyAI } from "./helpers/ai";

const empty: Doc = { title: "구조화된 AI 항목", nodes: [], edges: [] };
const base = { id: "structured", x: 0, y: 0, w: 520, h: 600, color: "#ffffff" };
const deckText = writeFlashcards(
  [
    { question: "대한민국의 수도는?", answer: "서울" },
    { question: "물의 화학식은?", answer: "H₂O" },
  ],
  "기초 상식",
);
const worksheetText = writeMathWorksheet(createMathWorksheet());
const proposed = (type: Item["type"], text: string) =>
  prepareAIProposal(
    { nodes: [{ ...base, type, text }], edges: [] },
    empty,
    "add",
    [],
  );

// Exercise native content validation before any preview, not just the top-level node shape.
test("AI flashcards validate title, version, row count, string fields and usable question/answer pairs", () => {
  const good = proposed("flashcard", deckText).doc.nodes[0];
  expect(readFlashcardDeck(good.text).cards).toHaveLength(2);
  const malformed = [
    "질문: 수도는? 답: 서울",
    "{",
    JSON.stringify({ question: "Q", answer: "A" }),
    JSON.stringify({ version: 2, cards: [{ question: "Q", answer: "A" }] }),
    JSON.stringify({ version: 1, cards: [] }),
    JSON.stringify({
      version: 1,
      title: 42,
      cards: [{ question: "Q", answer: "A" }],
    }),
    writeFlashcards([{ question: "Q", answer: "A" }], "A".repeat(121)),
    JSON.stringify({ version: 1, cards: [{ question: "Q", answer: 42 }] }),
    writeFlashcards([{ question: "Q", answer: "  " }]),
    writeFlashcards([{ question: "  ", answer: "A" }]),
    writeFlashcards(
      Array.from({ length: MAX_FLASHCARDS + 1 }, () => ({
        question: "Q",
        answer: "A",
      })),
    ),
  ];
  for (const text of malformed)
    expect(() => proposed("flashcard", text)).toThrow(/암기카드/);
});

test("AI worksheets validate their schema and evaluate names, expressions, units, dependencies and final answers", () => {
  const sheet = createMathWorksheet();
  const good = proposed("math", ` \n${worksheetText}\n `).doc.nodes[0];
  const restored = readMathWorksheet(good.text)!;
  expect(evaluateMathWorksheet(restored).answer.value).toBe("60 m");
  const malformed = [
    "{",
    JSON.stringify({ kind: "math-worksheet", version: 1 }),
    JSON.stringify({ ...sheet, version: 2 }),
    JSON.stringify({ ...sheet, variables: [{ name: "v", value: "20" }] }),
    JSON.stringify({
      ...sheet,
      variables: [{ ...sheet.variables[0], name: "sin" }, sheet.variables[1]],
    }),
    JSON.stringify({
      ...sheet,
      variables: [
        { ...sheet.variables[0], value: "unknownVariable" },
        sheet.variables[1],
      ],
    }),
    JSON.stringify({
      ...sheet,
      steps: [{ name: "distance", expression: "20 *", note: "" }],
      answer: "distance",
    }),
    JSON.stringify({
      ...sheet,
      steps: [{ name: "v", expression: "1", note: "" }],
    }),
    JSON.stringify({ ...sheet, answer: "to(distance_m, 'kg')" }),
    JSON.stringify({
      ...sheet,
      checks: [{ left: "unknownVariable", right: "1", note: "" }],
    }),
  ];
  for (const text of malformed)
    expect(() => proposed("math", text)).toThrow(/수학 풀이 시트/);
  // Deliberately false examples are valid teaching material if both sides can be calculated.
  const counterexample = {
    ...sheet,
    checks: [{ left: "1", right: "2", note: "반례" }],
  };
  expect(() =>
    proposed("math", writeMathWorksheet(counterexample)),
  ).not.toThrow();
  expect(() => proposed("math", "sqrt(144)")).not.toThrow();
});

test("structured selection edits preserve other nodes and content stays editable native data", () => {
  const deck: Item = { ...base, id: "deck", type: "flashcard", text: deckText };
  const math: Item = {
    ...base,
    id: "math",
    type: "math",
    text: worksheetText,
    x: 600,
  };
  const original: Doc = { ...empty, nodes: [deck, math] };
  const nextCards = [
    ...readFlashcardDeck(deck.text).cards,
    { question: "2+3?", answer: "5" },
  ];
  const edited = prepareAIProposal(
    {
      nodes: [{ ...deck, text: writeFlashcards(nextCards, "상식 복습") }],
      edges: [],
    },
    original,
    "selection",
    ["deck"],
  );
  expect(edited.doc.nodes.find((node) => node.id === "math")).toEqual(math);
  expect(
    readFlashcardDeck(
      edited.doc.nodes.find((node) => node.id === "deck")!.text,
    ),
  ).toEqual({ title: "상식 복습", cards: nextCards });
  const sheet = createMathWorksheet();
  sheet.variables[1].value = "4";
  const editedMath = prepareAIProposal(
    { nodes: [{ ...math, text: writeMathWorksheet(sheet) }], edges: [] },
    original,
    "selection",
    ["math"],
  );
  expect(editedMath.doc.nodes.find((node) => node.id === "deck")).toEqual(deck);
  expect(
    evaluateMathWorksheet(
      readMathWorksheet(
        editedMath.doc.nodes.find((node) => node.id === "math")!.text,
      )!,
    ).answer.value,
  ).toBe("80 m");
});

test("all native kinds have AI contracts, embeds reject invalid URLs and images only reuse supplied originals", () => {
  expect(AI_TOOL_KINDS).toHaveLength(20);
  for (const kind of AI_TOOL_KINDS) expect(AI_TOOL_GUIDE).toContain(`${kind}:`);
  expect(AI_TOOL_GUIDE).toContain("math-worksheet");
  expect(() => proposed("embed", "javascript:alert(1)")).toThrow(/http/);
  expect(() => proposed("embed", "https://example.test/embed")).not.toThrow();
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
  const image: Item = { ...base, type: "image", text: "이미지", imageSrc: png };
  expect(() =>
    prepareAIProposal({ nodes: [image], edges: [] }, empty, "add", []),
  ).toThrow(/기존 이미지/);
  const original: Doc = { ...empty, nodes: [image] };
  const moved = { ...image, x: 100, imageSrc: undefined };
  expect(
    prepareAIProposal({ nodes: [moved], edges: [] }, original, "selection", [
      image.id,
    ]).doc.nodes[0].imageSrc,
  ).toBe(png);
  expect(() =>
    prepareAIProposal(
      {
        nodes: [{ ...image, imageSrc: "data:image/png;base64,AAAA" }],
        edges: [],
      },
      original,
      "selection",
      [image.id],
    ),
  ).toThrow(/원본/);
  const rich: Item = {
    ...base,
    id: "rich",
    type: "text",
    text: "서식 보존",
    richText: "<p><strong>서식 보존</strong></p>",
  };
  const context = aiContext({ ...empty, nodes: [image, rich] }, "board", []);
  expect(context.nodes[0]).not.toHaveProperty("imageSrc");
  expect(context.nodes[1]).not.toHaveProperty("richText");
  expect(
    prepareAIProposal(
      { nodes: [{ ...context.nodes[1], x: 50 }], edges: [] },
      { ...empty, nodes: [rich] },
      "selection",
      [rich.id],
    ).doc.nodes[0].richText,
  ).toBe(rich.richText);
});

for (const apiType of ["responses", "chat-completions"] as const) {
  for (const type of ["flashcard", "math"] as const) {
    test(`${apiType} repairs invalid ${type} data before preview and applies usable native content`, async ({
      page,
    }) => {
      const baseUrl = "https://structured-ai.example.test/v1";
      await page.addInitScript(
        ({ apiType, baseUrl, empty }) => {
          if (window !== window.top) return;
          localStorage.setItem(
            "whole-board-ai-settings-v1",
            JSON.stringify({
              apiType,
              baseUrl,
              token: "mock-token",
              model: "test-model",
              effort: "default",
            }),
          );
          localStorage.setItem("thoughtspace-board", JSON.stringify(empty));
        },
        { apiType, baseUrl, empty },
      );
      let attempts = 0;
      await page.route(baseUrl + "/**", async (route) => {
        attempts++;
        const body = route.request().postDataJSON();
        const instructions = body.instructions ?? body.messages[0].content;
        expect(instructions).toContain("flashcard:");
        expect(instructions).toContain("math-worksheet");
        expect(instructions).toContain("image:");
        const request = JSON.parse(
          apiType === "responses"
            ? body.input[0].content
            : body.messages[1].content,
        );
        if (attempts === 2) {
          expect(request.correction.validationError).toContain(
            type === "flashcard" ? "암기카드" : "수학 풀이 시트",
          );
        }
        const invalid =
          type === "flashcard"
            ? writeFlashcards([{ question: "Q", answer: "" }])
            : JSON.stringify({
                ...createMathWorksheet(),
                answer: "missingVariable",
              });
        const result = {
          summary: "학습 자료 작성",
          nodes: [
            {
              ...base,
              type,
              text:
                attempts === 1
                  ? invalid
                  : type === "flashcard"
                    ? deckText
                    : worksheetText,
            },
          ],
          edges: [],
        };
        await route.fulfill({
          json:
            apiType === "responses"
              ? { output_text: JSON.stringify(result) }
              : { choices: [{ message: { content: JSON.stringify(result) } }] },
        });
      });
      await page.goto("/#ai=true");
      await page
        .getByRole("button", { name: "AI 작성·수정", exact: true })
        .click();
      await page
        .getByRole("textbox", { name: "AI 요청", exact: true })
        .fill(
          type === "flashcard"
            ? "기초 상식이라는 제목으로 질문·답 두 쌍의 암기카드를 작성해줘"
            : "속력 20m/s, 시간 3초로 이동 거리를 변수·풀이·검산이 있는 수학 풀이 시트로 작성해줘",
        );
      await page
        .getByRole("button", { name: "AI 결과 만들기", exact: true })
        .click();
      const preview = page.locator(".ai-proposal");
      if (type === "flashcard") {
        await expect(preview.locator(".flashcard-title")).toHaveText(
          "기초 상식",
        );
        await expect(preview.locator('[aria-label="카드 순서"]')).toHaveText(
          "1 / 2",
        );
      } else {
        await expect(preview.locator(".worksheet-answer-value")).toHaveText(
          "60 m",
        );
        await expect(preview.locator('[data-check-status="pass"]')).toHaveCount(
          1,
        );
      }
      expect(attempts).toBe(2);
      await reviewAndApplyAI(page);
      const node = page.locator(`.canvas .node-${type}`);
      if (type === "flashcard") {
        await expect(node.locator(".flashcard-title")).toHaveText("기초 상식");
        await node
          .getByRole("button", { name: "답 보기", exact: true })
          .click();
        await expect(node.locator(".flashcard-body")).toHaveText("서울");
      } else
        await expect(node.locator(".worksheet-answer-value")).toHaveText(
          "60 m",
        );
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes
                .length,
          ),
        )
        .toBe(1);
      await page.reload();
      await expect(node).toHaveCount(1);
      if (type === "flashcard")
        await expect(node.locator(".flashcard-title")).toHaveText("기초 상식");
      else
        await expect(node.locator(".worksheet-answer-value")).toHaveText(
          "60 m",
        );
    });
  }
}
