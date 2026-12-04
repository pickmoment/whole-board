import { reviewAndApplyAI } from "./helpers/ai";
import { expect, test } from "@playwright/test";
const baseUrl = "https://ai.example.test/v1";
const settings = {
  baseUrl,
  token: "test-token",
  model: "company-model",
  apiType: "responses",
  effort: "high",
};
function code(color: string) {
  return `ctx.fillStyle='${color}'; ctx.fillRect(0,0,width,height); document.body.dataset.initial=width+'x'+height; addEventListener('resize',()=>{document.body.dataset.resizes=String(Number(document.body.dataset.resizes||0)+1);});`;
}
async function pixel(frame: any) {
  return frame
    .locator("canvas")
    .evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")!.getImageData(10, 10, 1, 1).data),
    );
}
for (const mode of ["add", "selection"]) {
  test(`AI ${mode} runs Canvas immediately and identical-size resize keeps its drawing`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ settings, originalCode }) => {
        if (window !== window.top) return;
        localStorage.setItem(
          "whole-board-ai-settings-v1",
          JSON.stringify(settings),
        );
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "Canvas AI 적용",
            nodes: [
              {
                id: "existing",
                type: "canvas",
                x: 230,
                y: 180,
                w: 400,
                h: 240,
                text: originalCode,
                color: "#ffffff",
              },
            ],
            edges: [],
          }),
        );
      },
      { settings, originalCode: code("#2255bb") },
    );
    let generation = 0;
    await page.route(baseUrl + "/**", async (route) => {
      generation++;
      const request = route.request().postDataJSON();
      const input = JSON.parse(request.input[0].content);
      const node =
        mode === "selection"
          ? input.board.nodes[0]
          : {
              id: "generated",
              type: "canvas",
              x: 700,
              y: 180,
              color: "#ffffff",
            };
      const result = {
        summary: "Canvas 갱신",
        nodes: [
          {
            ...node,
            w: 460 + generation * 20,
            h: 300 + generation * 10,
            text: code(generation === 1 ? "#cc3344" : "#33aa55"),
          },
        ],
        edges: [],
      };
      await route.fulfill({
        json: {
          output: [
            {
              type: "message",
              content: [{ type: "output_text", text: JSON.stringify(result) }],
            },
          ],
        },
      });
    });
    await page.goto("/?ai=true");
    if (mode === "selection") await page.locator("#node-existing").click();
    await page
      .getByRole("button", { name: "AI 작성·수정", exact: true })
      .click();
    for (const color of [
      [204, 51, 68, 255],
      [51, 170, 85, 255],
    ]) {
      if (generation)
        await page
          .getByRole("combobox", { name: "AI 작업 범위" })
          .selectOption("selection");
      await page
        .getByRole("textbox", { name: "AI 요청", exact: true })
        .fill("JS Canvas 계산기를 만들거나 갱신해줘");
      await page
        .getByRole("button", { name: "AI 결과 만들기", exact: true })
        .click();
      await expect(page.locator(".ai-proposal")).toBeVisible();
      await reviewAndApplyAI(page);
      const canvas = page.locator(".canvas .node-canvas.node-selected iframe");
      const frame = canvas.contentFrame();
      await expect.poll(() => pixel(frame)).toEqual(color);
      // Browser layout can emit a late resize after iframe startup or AI preview removal.
      await frame
        .locator("canvas")
        .evaluate(() => window.dispatchEvent(new Event("resize")));
      await expect.poll(() => pixel(frame)).toEqual(color);
    }
  });
}
