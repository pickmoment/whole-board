import { editItemContent } from "./helpers/content-editor";
import { reviewAndApplyAI } from "./helpers/ai";
import { expect, test } from "@playwright/test";
import { prepareAIProposal } from "../src/lib/ai";
const baseUrl = "https://ai.example.test/v1";
const token = "test-company-token";
const settings = {
  baseUrl,
  token,
  model: "company-model",
  apiType: "responses",
  effort: "high",
};

test("item properties stay usable alongside the AI dock", async ({ page }) => {
  await page.goto("/#ai=true");
  await page.locator("#node-step1").click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.getByRole("tab", { name: "작성·수정", exact: true }).click();
  const prompt = page.getByRole("textbox", { name: "AI 요청", exact: true });
  await prompt.fill("속성을 바꾸면서 작성 중인 요청");
  await expect(page.locator(".inspector")).toBeVisible();
  await editItemContent(page, "AI 창 옆에서 수정한 내용");
  await expect(page.locator("#node-step1")).toContainText(
    "AI 창 옆에서 수정한 내용",
  );
  await expect(prompt).toHaveValue("속성을 바꾸면서 작성 중인 요청");
  await expect
    .poll(async () => {
      const inspector = (await page.locator(".inspector").boundingBox())!;
      const dock = (await page.locator(".ai-panel").boundingBox())!;
      return inspector.x + inspector.width <= dock.x;
    })
    .toBe(true);
  await page.getByRole("button", { name: "AI 패널 닫기", exact: true }).click();
  await expect(page.locator(".inspector")).toBeVisible();
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page.locator("#node-step2").click();
  await expect(page.locator(".inspector")).toBeVisible();
  await expect(page.locator(".ai-panel")).toBeVisible();
});

test("company proxy settings load models, save, and stay outside board exports", async ({
  page,
}) => {
  let auth = "";
  await page.route(baseUrl + "/models", async (route) => {
    auth = route.request().headers().authorization;
    await route.fulfill({
      json: { data: [{ id: "model-a" }, { id: "model-b" }] },
    });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page.getByRole("textbox", { name: "AI API 기본 주소" }).fill(baseUrl);
  await page.getByRole("textbox", { name: "AI Bearer 토큰" }).fill(token);
  await page.getByRole("button", { name: "모델 조회", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "조회된 AI 모델" }),
  ).toBeVisible();
  expect(auth).toBe("Bearer " + token);
  await page
    .getByRole("combobox", { name: "조회된 AI 모델" })
    .selectOption("model-b");
  await page.getByRole("button", { name: "설정 저장", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("설정을 저장");
  await page.getByRole("button", { name: "AI 패널 닫기", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.nodes.length,
      ),
    )
    .toBe(10);
  expect(
    await page.evaluate(() => localStorage.getItem("thoughtspace-board")),
  ).not.toContain(token);
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    return JSON.stringify(
      await readShareHash(
        new URL(
          await createShareUrl(
            JSON.parse(localStorage.getItem("thoughtspace-board")!),
          ),
        ).hash,
      ),
    );
  });
  expect(shared).not.toContain(token);
  await page.reload();
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("tab", { name: "회사 프록시 설정", exact: true })
    .click();
  await expect(page.getByRole("combobox", { name: "AI 모델 ID" })).toHaveValue(
    "model-b",
  );
});

for (const apiType of ["responses", "chat-completions"] as const) {
  test(`AI ${apiType} previews selected changes, applies only after review and supports undo`, async ({
    page,
  }) => {
    await page.addInitScript(
      (s) =>
        localStorage.setItem("whole-board-ai-settings-v1", JSON.stringify(s)),
      { ...settings, apiType },
    );
    let requestBody: any;
    await page.route(baseUrl + "/**", async (route) => {
      requestBody = route.request().postDataJSON();
      const input = JSON.parse(
        apiType === "responses"
          ? requestBody.input[0].content
          : requestBody.messages[1].content,
      );
      expect(input.mode).toBe("selection");
      expect(input.board.nodes).toHaveLength(1);
      const text = JSON.stringify({
        summary: "선택한 메모를 다듬었어요",
        nodes: input.board.nodes.map((n: any) => ({
          ...n,
          text: "AI가 다듬은 **생각**",
          textAlign: "right",
        })),
        edges: input.board.edges,
      });
      await route.fulfill({
        json:
          apiType === "responses"
            ? {
                output: [
                  { type: "message", content: [{ type: "output_text", text }] },
                ],
              }
            : {
                choices: [
                  { message: { content: text }, finish_reason: "stop" },
                ],
              },
      });
    });
    await page.goto("/#ai=true");
    const original = await page.locator("#node-label").textContent();
    await page.locator("#node-label").click();
    await page
      .getByRole("button", { name: "AI 작성·수정", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "AI 요청", exact: true })
      .fill("선택한 내용만 다듬어줘");
    await page
      .getByRole("button", { name: "AI 결과 만들기", exact: true })
      .click();
    await expect(page.locator(".ai-proposal")).toContainText(
      "선택한 메모를 다듬었어요",
    );
    await expect(page.locator("#node-label")).toHaveText(original!);
    expect(requestBody.model).toBe(settings.model);
    expect(JSON.stringify(requestBody)).not.toContain(token);
    if (apiType === "responses") {
      expect(requestBody.store).toBe(false);
      expect(requestBody.reasoning.effort).toBe("high");
    } else expect(requestBody.reasoning_effort).toBe("high");
    await reviewAndApplyAI(page);
    await expect(page.locator("#node-label")).toContainText("AI가 다듬은 생각");
    await expect(page.locator(".board-node")).toHaveCount(10);
    await page.getByTitle("실행 취소 (⌘Z)").click();
    await expect(page.locator("#node-label")).toHaveText(original!);
  });
}

test("AI rejects invalid changes and connection errors do not expose credentials", async ({
  page,
}) => {
  await page.addInitScript(
    (s) =>
      localStorage.setItem("whole-board-ai-settings-v1", JSON.stringify(s)),
    settings,
  );
  await page.route(baseUrl + "/**", (route) =>
    route.fulfill({ status: 401, json: { error: { message: token } } }),
  );
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("새 보드를 작성해줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("401");
  await expect(page.getByRole("alert")).not.toContainText(token);
  await expect(page.locator(".board-node")).toHaveCount(10);
  await expect(
    page.getByRole("button", { name: "보드에서 미리보기", exact: true }),
  ).toHaveCount(0);
  const doc = {
    title: "test",
    nodes: [
      {
        id: "a",
        type: "text" as const,
        x: 0,
        y: 0,
        w: 100,
        h: 50,
        text: "old",
        color: "#fff",
      },
      {
        id: "outside",
        type: "text" as const,
        x: 200,
        y: 0,
        w: 100,
        h: 50,
        text: "keep",
        color: "#fff",
      },
    ],
    edges: [],
  };
  expect(() =>
    prepareAIProposal({ nodes: [doc.nodes[1]], edges: [] }, doc, "selection", [
      "a",
    ]),
  ).toThrow(/범위 밖/);
  expect(() =>
    prepareAIProposal(
      { nodes: [{ ...doc.nodes[0], w: -1 }], edges: [] },
      doc,
      "board",
      [],
    ),
  ).toThrow(/유효한/);
  const added = prepareAIProposal(
    { nodes: [doc.nodes[0]], edges: [] },
    doc,
    "add",
    [],
  );
  expect(added.doc.nodes).toHaveLength(3);
  expect(added.ids[0]).not.toBe("a");
});

test("AI dock stays open while selecting board context and adds content from attached references", async ({
  page,
}) => {
  await page.addInitScript(
    (s) =>
      localStorage.setItem("whole-board-ai-settings-v1", JSON.stringify(s)),
    settings,
  );
  let input: any;
  await page.route(baseUrl + "/responses", async (route) => {
    input = JSON.parse(route.request().postDataJSON().input[0].content);
    const text = JSON.stringify({
      summary: "참고 항목을 바탕으로 새 메모 작성",
      nodes: [
        {
          id: "new",
          type: "sticky",
          x: 0,
          y: 0,
          w: 220,
          h: 150,
          text: "선택한 생각의 요약",
          color: "#f5e7a4",
        },
      ],
      edges: [],
    });
    await route.fulfill({ json: { output_text: text } });
  });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  await expect(page.locator(".modal-backdrop")).toHaveCount(0);
  const panel = (await page.locator(".ai-panel").boundingBox())!,
    canvas = (await page.locator(".canvas").boundingBox())!;
  expect(panel.x).toBeCloseTo(canvas.x + canvas.width);
  expect(panel.x + panel.width).toBe(1440);
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: "선택한 2개를 컨텍스트에 추가", exact: true })
    .click();
  await expect(page.locator(".ai-context-items li")).toHaveCount(2);
  await page.locator("#node-step3").click();
  await page
    .getByRole("button", { name: "선택한 1개를 컨텍스트에 추가", exact: true })
    .click();
  await expect(page.locator(".ai-context-items li")).toHaveCount(3);
  await page
    .locator('.ai-context-items [data-context-id="step3"] button')
    .click();
  await page
    .getByRole("textbox", { name: "AI 요청", exact: true })
    .fill("참고 내용으로 새로운 생각을 써줘");
  await page
    .getByRole("button", { name: "AI 결과 만들기", exact: true })
    .click();
  await expect(page.locator(".ai-proposal")).toContainText("새 메모 작성");
  expect(input.mode).toBe("add");
  expect(input.board.nodes.map((n: any) => n.id)).toEqual(["step1", "step2"]);
  expect(input.board.edges).toHaveLength(1);
  expect(input.board.scenes).toBeUndefined();
  expect(JSON.stringify(input)).not.toContain("만약 생각에 경계가 없다면");
  await reviewAndApplyAI(page);
  await expect(page.locator(".ai-panel")).toBeVisible();
  await expect(page.locator(".canvas .board-node")).toHaveCount(11);
  await expect(page.locator(".ai-context-items li")).toHaveCount(2);
  await page.getByRole("button", { name: "모두 비우기", exact: true }).click();
  await expect(page.locator(".ai-context-items li")).toHaveCount(0);
  await page.getByRole("button", { name: "AI 패널 닫기", exact: true }).click();
  await expect(page.locator(".ai-panel")).toHaveCount(0);
});

test("board shortcuts remain available with the AI dock and selecting preserves an in-progress prompt", async ({
  page,
}) => {
  await page.addInitScript(
    (s) =>
      localStorage.setItem("whole-board-ai-settings-v1", JSON.stringify(s)),
    settings,
  );
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  const prompt = page.getByRole("textbox", { name: "AI 요청", exact: true });
  await prompt.fill("선택을 바꿔도 남는 요청");
  await page.locator("#node-step1").click();
  await page.keyboard.press("Control+d");
  await expect(page.locator(".canvas .board-node")).toHaveCount(11);
  await expect(prompt).toHaveValue("선택을 바꿔도 남는 요청");
  await page.mouse.click(1000, 850);
  await page.keyboard.press("Control+z");
  await expect(page.locator(".canvas .board-node")).toHaveCount(10);
  await expect(page.locator(".ai-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".ai-panel")).toBeVisible();
});

test("AI dock leaves the board usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#ai=true");
  await page.getByRole("button", { name: "AI 작성·수정", exact: true }).click();
  const panel = (await page.locator(".ai-panel").boundingBox())!,
    canvas = (await page.locator(".canvas").boundingBox())!;
  expect(canvas.height).toBeGreaterThan(200);
  expect(panel.height).toBeGreaterThan(200);
  expect(panel.y).toBeCloseTo(canvas.y + canvas.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
