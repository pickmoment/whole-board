import { expect, test } from "@playwright/test";

test("presentation lets locked Canvas and embeds run while preserving board edits and journey navigation", async ({
  page,
}) => {
  await page.route("https://runtime.example.test/player", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<button onclick="this.textContent='재생 중'">재생</button><input aria-label="콘텐츠 입력" />`,
    }),
  );
  await page.addInitScript(() => {
    if (window !== window.top || sessionStorage.getItem("presentation-content"))
      return;
    sessionStorage.setItem("presentation-content", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "발표 콘텐츠",
        layers: [
          {
            id: "default",
            name: "잠긴 레이어",
            locked: true,
            visibility: "visible",
          },
        ],
        scenes: [
          { id: "first", title: "전체", x: 0, y: 0, w: 1000, h: 650 },
          { id: "second", title: "외부 콘텐츠", x: 500, y: 0, w: 500, h: 650 },
        ],
        nodes: [
          {
            id: "runtime",
            type: "canvas",
            x: 80,
            y: 150,
            w: 360,
            h: 220,
            color: "#ffffff",
            text: `document.body.dataset.clicks='0'; canvas.addEventListener('pointerdown',()=>document.body.dataset.clicks=String(Number(document.body.dataset.clicks)+1)); addEventListener('keydown',e=>document.body.dataset.key=e.key); draw((ctx,w,h)=>{ctx.fillStyle='#355344';ctx.fillRect(0,0,w,h);});`,
          },
          {
            id: "player",
            type: "embed",
            x: 550,
            y: 150,
            w: 360,
            h: 220,
            color: "#ffffff",
            text: "https://runtime.example.test/player",
          },
          {
            id: "protected",
            type: "text",
            x: 80,
            y: 450,
            w: 300,
            h: 100,
            color: "#ffffff",
            text: "편집할 수 없는 발표 내용",
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
  const canvasNode = page.locator("#node-runtime");
  await expect(canvasNode).toHaveAttribute("inert", "");
  const original = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await expect
    .poll(() =>
      page.locator(".world").evaluate((el) => el.getAnimations().length),
    )
    .toBe(0);
  await expect(canvasNode).not.toHaveAttribute("inert", "");
  await expect(page.locator("#node-player")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#node-protected")).toHaveAttribute("inert", "");
  await canvasNode
    .getByRole("button", { name: "Canvas 조작 모드", exact: true })
    .press("Space");
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  const runtime = page.frameLocator("#node-runtime iframe");
  await expect(canvasNode.locator("iframe")).toHaveCSS(
    "pointer-events",
    "auto",
  );
  await runtime.locator("canvas").click();
  await expect(runtime.locator("body")).toHaveAttribute("data-clicks", "1");
  await page.keyboard.press("7");
  await expect(runtime.locator("body")).toHaveAttribute("data-key", "7");
  await expect(
    canvasNode.getByRole("status", { name: "키보드 제어 중" }),
  ).toBeVisible();
  // Exporting an actively controlled runtime must not treat its status badge
  // as unfinished content or retain the editor's current keyboard target.
  const exported = await page.evaluate(async () => {
    const { createJourneyHtml } = await import("/src/lib/presentation-html.ts");
    const html = await createJourneyHtml(
      JSON.parse(localStorage.getItem("thoughtspace-board")!),
      document.querySelector<HTMLElement>(".world")!,
    );
    const snapshot = new DOMParser().parseFromString(html, "text/html");
    return {
      statuses: snapshot.querySelectorAll(
        ".content-control-status,.is-interactive,.has-keyboard-focus",
      ).length,
      runtimes: snapshot.querySelectorAll("iframe").length,
    };
  });
  expect(exported.statuses).toBe(0);
  expect(exported.runtimes).toBe(2);

  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await canvasNode
    .getByRole("button", { name: "Canvas 다시 실행", exact: true })
    .click();
  await expect(runtime.locator("body")).toHaveAttribute("data-clicks", "0");
  await expect(canvasNode.locator("iframe")).toHaveAttribute(
    "sandbox",
    "allow-scripts",
  );
  const embed = page.frameLocator("#node-player iframe");
  await page
    .getByRole("button", { name: "임베드 조작 모드", exact: true })
    .press("Space");
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await embed.getByRole("button", { name: "재생", exact: true }).click();
  await expect(
    embed.getByRole("button", { name: "재생 중", exact: true }),
  ).toBeVisible();
  await embed.getByRole("textbox", { name: "콘텐츠 입력" }).fill("입력 가능");
  await expect(embed.getByRole("textbox", { name: "콘텐츠 입력" })).toHaveValue(
    "입력 가능",
  );
  await page.getByRole("button", { name: "다음 장면", exact: true }).click();
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await page.getByRole("button", { name: "이전 장면", exact: true }).click();
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Control+d");
  await expect(page.locator(".board-node")).toHaveCount(3);
  await expect(
    page.locator(".inspector,.edit-code-modal,.inline-editor,.resize-handle"),
  ).toHaveCount(0);
  await expect(page.locator(".zoom-controls")).toHaveCount(0);
  await page.keyboard.press("+");
  await page.keyboard.press("0");
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!),
      ),
    )
    .toEqual(original);
  await page.keyboard.press("Escape");
  await expect(page.locator(".app")).not.toHaveClass(/presentation/);
  await expect(canvasNode).toHaveAttribute("inert", "");
});
