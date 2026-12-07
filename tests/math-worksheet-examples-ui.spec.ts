import { expect, test, type Page } from "@playwright/test";
import {
  WORKSHEET_EXAMPLES,
  createWorksheetExample,
} from "../src/lib/math-worksheet-examples";
import { writeMathWorksheet } from "../src/lib/math-worksheet";
import { reviewAndApplyAI } from "./helpers/ai";

async function openEditor(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("whole-board-workspace")) return;
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "examples",
        boards: [
          { id: "examples", doc: { title: "풀이 예제", nodes: [], edges: [] } },
        ],
      }),
    );
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "수식과 그래프", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "수식과 그래프 추가",
    exact: true,
  });
  await dialog.getByRole("tab", { name: "문제 풀이", exact: true }).click();
  return dialog;
}

for (const width of [1440, 390])
  test(`all worked examples can be selected and previewed at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    const dialog = await openEditor(page);
    const picker = dialog.getByRole("combobox", {
      name: "문제 풀이 예제",
      exact: true,
    });
    const preview = dialog.getByRole("region", {
      name: "풀이 미리보기",
      exact: true,
    });
    await expect(picker.locator("option")).toHaveCount(
      WORKSHEET_EXAMPLES.length,
    );
    for (const example of WORKSHEET_EXAMPLES) {
      await picker.selectOption(example.id);
      await dialog
        .getByRole("button", { name: "풀이 예제 불러오기", exact: true })
        .click();
      await expect(
        dialog.getByRole("textbox", { name: "문제 제목", exact: true }),
      ).toHaveValue(example.create().title);
      await expect(
        preview.getByRole("heading", {
          name: example.create().title,
          exact: true,
        }),
      ).toBeVisible();
      await expect(preview.locator(".worksheet-solution > li")).toHaveCount(
        example.create().steps.length,
      );
      await expect(preview.locator('[data-check-status="pass"]')).toHaveCount(
        example.create().checks.length,
      );
      await expect(
        dialog.getByRole("button", {
          name: "풀이 카드를 보드에 추가",
          exact: true,
        }),
      ).toBeEnabled();
    }
    await dialog.getByText("AI 작성 요청문 보기", { exact: true }).click();
    await expect(dialog.locator(".worksheet-example-ai p")).toContainText(
      WORKSHEET_EXAMPLES.at(-1)!.aiPrompt,
    );
    expect(
      await dialog.evaluate((el) => el.scrollWidth > el.clientWidth + 2),
    ).toBe(false);
    await page.screenshot({
      path: `/tmp/whole-board-expanded-examples-${width}.png`,
      animations: "disabled",
    });
    await dialog
      .getByRole("button", { name: "풀이 카드를 보드에 추가", exact: true })
      .click();
    const node = page.locator(".node-math");
    await expect(node.locator(".math-worksheet-card h3")).toHaveText(
      "이항확률과 기댓값",
    );
    await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
      "0.1171875",
    );
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem("whole-board-workspace")),
      )
      .toContain("이항확률과 기댓값");
    await page.reload();
    await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
      "0.1171875",
    );
  });

const expanded = WORKSHEET_EXAMPLES.filter(
  (e) => !["distance", "substitution", "quadratic-exploration"].includes(e.id),
);
for (const apiType of ["responses", "chat-completions"] as const)
  test(`${apiType} validates and repairs expanded math examples, previews, applies and restores them`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const baseUrl = "https://math-examples-ai.example.test/v1";
    await page.addInitScript(
      ({ apiType, baseUrl }) => {
        if (
          window !== window.top ||
          sessionStorage.getItem("math-examples-ai-seeded")
        )
          return;
        sessionStorage.setItem("math-examples-ai-seeded", "1");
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
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({ title: "AI 확장 수학", nodes: [], edges: [] }),
        );
      },
      { apiType, baseUrl },
    );
    let attempts = 0;
    const nodes = expanded.map((e, i) => ({
      id: e.id,
      type: "math",
      text: writeMathWorksheet(e.create()),
      x: 30 + (i % 3) * 620,
      y: 30 + Math.floor(i / 3) * 1550,
      w: 520,
      h: 1200,
      color: "#ffffff",
      autoFit: "both",
    }));
    await page.route(baseUrl + "/**", async (route) => {
      attempts++;
      const body = route.request().postDataJSON();
      const instructions = body.instructions ?? body.messages[0].content;
      for (const text of [
        "studies",
        "calculus:derivative|integral",
        "statistics:summary|binomial",
        "actual calculation steps",
        "이차방정식의 두 근",
        "정적분과 넓이",
      ])
        expect(instructions).toContain(text);
      const request = JSON.parse(
        apiType === "responses"
          ? body.input[0].content
          : body.messages[1].content,
      );
      if (attempts === 2)
        expect(request.correction.validationError).toContain("수학 풀이");
      const responseNodes = structuredClone(nodes);
      if (attempts === 1) {
        const invalid = createWorksheetExample("quadratic-equation");
        invalid.studies![0].operation = "unsupported";
        responseNodes.find((node) => node.id === "quadratic-equation")!.text =
          writeMathWorksheet(invalid);
      }
      const result = {
        summary: "확장 영역의 단계별 수학 풀이 작성",
        nodes: responseNodes,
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
        "수와 식·방정식·부등식·함수 분석·미적분·벡터·행렬·통계·확률별로 변수와 풀이 단계와 검산이 있는 문제 풀이 카드를 작성해줘.",
      );
    await page
      .getByRole("button", { name: "AI 결과 만들기", exact: true })
      .click();
    const preview = page.locator(".ai-proposal");
    await expect(preview.locator(".math-worksheet-card")).toHaveCount(
      expanded.length,
    );
    await expect(preview.locator(".math-study-result")).toHaveCount(
      expanded.reduce((n, e) => n + (e.create().studies?.length ?? 0), 0),
    );
    await expect(preview.locator('[data-check-status="pass"]')).toHaveCount(
      expanded.reduce((n, e) => n + e.create().checks.length, 0),
    );
    expect(attempts).toBe(2);
    await reviewAndApplyAI(page);
    const cards = page.locator(".canvas .node-math");
    await expect(cards).toHaveCount(expanded.length);
    await expect(cards.locator(".math-study-result")).toHaveCount(15);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes
              .length,
        ),
      )
      .toBe(expanded.length);
    await page.reload();
    await expect(cards).toHaveCount(expanded.length);
    for (const example of expanded)
      await expect(
        cards.getByRole("heading", {
          name: example.create().title,
          exact: true,
        }),
      ).toHaveCount(1);
  });
