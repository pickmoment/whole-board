import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { Doc } from "../src/lib/board-types";
import { sceneView } from "../src/lib/presentation";

const doc: Doc = {
  title: "공유 보드 </title><script>window.injected=true</script>",
  background: {
    color: "#f8f9f5",
    pattern: "grid",
    patternColor: "#cfd5c5",
    spacing: 24,
  },
  activeJourneyId: "share",
  journeys: [
    {
      id: "other",
      title: "공유하지 않는 여정",
      scenes: [
        { id: "private", title: "다른 발표", x: 4000, y: 0, w: 800, h: 600 },
      ],
    },
    {
      id: "share",
      title: "요약 발표",
      scenes: [
        {
          id: "intro",
          title: "도입 <script>window.injected=true</script>",
          script: "공유하지 않는 발표자 비밀 스크립트",
          x: 100,
          y: 150,
          w: 800,
          h: 500,
        },
        { id: "end", title: "마무리", x: 1200, y: 300, w: 600, h: 800 },
      ],
    },
  ],
  layers: [
    { id: "default", name: "기본", visibility: "visible", locked: false },
    { id: "hidden", name: "숨김", visibility: "hidden", locked: false },
  ],
  nodes: [
    {
      id: "text",
      type: "text",
      x: 140,
      y: 200,
      w: 350,
      h: 130,
      color: "#ffffff",
      text: "공유하는 내용",
      richText: "<p><strong>공유하는 내용</strong></p>",
    },
    {
      id: "shape",
      type: "rect",
      x: 550,
      y: 350,
      w: 200,
      h: 140,
      color: "#e1ebdd",
      text: "도형",
    },
    {
      id: "last",
      type: "text",
      x: 1250,
      y: 400,
      w: 400,
      h: 200,
      color: "#ffffff",
      text: "마지막 내용",
    },
    {
      id: "private",
      type: "text",
      x: 4100,
      y: 100,
      w: 400,
      h: 200,
      color: "#ffffff",
      text: "발표 밖의 개인 메모",
    },
    {
      id: "hidden",
      type: "text",
      layerId: "hidden",
      x: 140,
      y: 200,
      w: 400,
      h: 200,
      color: "#ffffff",
      text: "숨긴 내용",
    },
    {
      id: "image",
      type: "image",
      x: 160,
      y: 470,
      w: 100,
      h: 100,
      color: "#ffffff",
      text: "공유 이미지",
      imageSrc:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cEPIAAAAASUVORK5CYII=",
    },
    {
      id: "diagram",
      type: "mermaid",
      x: 1250,
      y: 650,
      w: 400,
      h: 200,
      color: "#ffffff",
      text: "graph LR\n A[시작] --> B[끝]",
    },
  ],
  edges: [
    {
      id: "connection",
      from: "text",
      to: "shape",
      text: "연결",
      color: "#82907f",
    },
    {
      id: "private-connection",
      from: "shape",
      to: "private",
      color: "#82907f",
    },
  ],
};

test("downloaded journey HTML works offline with only viewing and selected journey content", async ({
  page,
  browser,
}, testInfo) => {
  await page.route(
    /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/,
    (route) => route.abort(),
  );
  await page.addInitScript(
    (seed) => localStorage.setItem("thoughtspace-board", JSON.stringify(seed)),
    doc,
  );
  await page.goto("/");
  await expect(page.locator("#node-diagram svg")).toBeVisible();
  const original = await page.evaluate(() =>
    localStorage.getItem("thoughtspace-board"),
  );
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "발표 여정을 공유용 HTML로 저장",
      exact: true,
    })
    .click();
  await page
    .getByRole("menuitem", { name: "배포용 HTML", exact: true })
    .click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/요약 발표 - 배포용\.html$/);
  const filename = testInfo.outputPath("journey.html");
  await download.saveAs(filename);
  const html = await readFile(filename, "utf8");
  expect(html).not.toContain("발표 밖의 개인 메모");
  expect(html).not.toContain("숨긴 내용");
  expect(html).not.toContain("공유하지 않는 여정");
  expect(html).not.toContain("private-connection");
  expect(html).not.toContain('type="module"');
  expect(html).not.toContain("공유하지 않는 발표자 비밀 스크립트");
  expect(
    await page.evaluate(() => localStorage.getItem("thoughtspace-board")),
  ).toBe(original);

  const context = await browser.newContext({ offline: true });
  const viewer = await context.newPage();
  const errors: string[] = [];
  viewer.on("pageerror", (error) => errors.push(error.message));
  await viewer.goto(pathToFileURL(filename).href);
  await expect(viewer.locator("#viewer-count")).toHaveText("1 / 2");
  await expect(viewer.locator("#viewer-title")).toHaveText(
    doc.journeys![1].scenes[0].title,
  );
  await expect(viewer.locator("#node-text strong")).toHaveText("공유하는 내용");
  await expect(viewer.locator("#viewer-prev")).toBeDisabled();
  await expect(viewer.locator("#node-image img")).toBeVisible();
  await expect(
    viewer.locator('.world > svg[data-edge-id="connection"]'),
  ).toHaveCount(1);
  await expect(
    viewer.locator(
      ".inspector,.selection-corner,textarea,[contenteditable],.toolbar,.sidebar",
    ),
  ).toHaveCount(0);
  expect(
    await viewer.evaluate(
      () => (window as Window & { injected?: boolean }).injected,
    ),
  ).toBeUndefined();
  await expect(viewer.locator("#viewer-header,#viewer-hint")).toHaveCount(0);
  const motion = await viewer
    .getByRole("button", { name: "다음 장면", exact: true })
    .evaluate((button) => {
      (button as HTMLButtonElement).click();
      const world = document.querySelector(".world")!;
      return {
        duration: getComputedStyle(world).transitionDuration,
        animations: world
          .getAnimations()
          .map((animation) => animation.effect?.getTiming().duration),
      };
    });
  expect(motion.duration).toBe("0.45s");
  expect(motion.animations).toContain(450);
  await expect(viewer.locator("#viewer-title")).toHaveText("마무리");
  await expect(viewer.locator("#viewer-next")).toBeDisabled();
  await expect(viewer.locator("#node-diagram svg")).toBeVisible();
  await viewer.keyboard.press("Home");
  await expect(viewer.locator("#viewer-count")).toHaveText("1 / 2");
  await viewer.keyboard.press("End");
  await expect(viewer.locator("#viewer-count")).toHaveText("2 / 2");
  await viewer.locator("body").click({ position: { x: 3, y: 3 } });
  await viewer.keyboard.press("Shift+Space");
  await expect(viewer.locator("#viewer-count")).toHaveText("1 / 2");
  await viewer.keyboard.press("Space");
  await expect(viewer.locator("#viewer-count")).toHaveText("2 / 2");
  await viewer.keyboard.press("Escape");
  await viewer.keyboard.press("Delete");
  await viewer.keyboard.press("Control+d");
  await expect(viewer.locator(".board-node")).toHaveCount(5);
  await viewer.setViewportSize({ width: 390, height: 844 });
  const frame = viewer.locator("#viewer-frame");
  const readCamera = () =>
    viewer.locator(".world").evaluate((world) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(world).transform);
      return [matrix.m41, matrix.m42, matrix.a].map(
        (value) => Math.round(value * 1000) / 1000,
      );
    });
  const expected = sceneView(doc.journeys![1].scenes[1], { w: 390, h: 844 });
  await expect
    .poll(readCamera)
    .toEqual(
      [expected.x, expected.y, expected.zoom].map(
        (value) => Math.round(value * 1000) / 1000,
      ),
    );
  const box = (await frame.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.height).toBe(844);
  expect(
    await viewer.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(390);
  await viewer.screenshot({ path: testInfo.outputPath("viewer-mobile.png") });
  await viewer.setViewportSize({ width: 1440, height: 1000 });
  await viewer.keyboard.press("Home");
  await expect
    .poll(() =>
      viewer
        .locator(".world")
        .evaluate((world) => world.getAnimations().length),
    )
    .toBe(0);
  await viewer.screenshot({ path: testInfo.outputPath("viewer-desktop.png") });
  await viewer.emulateMedia({ reducedMotion: "reduce" });
  await viewer.getByRole("button", { name: "다음 장면", exact: true }).click();
  await expect(viewer.locator(".world")).toHaveCSS("transition-duration", "0s");
  expect(errors).toEqual([]);
  await context.close();
});

test("HTML export is disabled without scenes and also available in the export menu", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({ title: "빈 여정", nodes: [], edges: [], scenes: [] }),
    ),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  const save = page.getByRole("button", {
    name: "발표 여정을 공유용 HTML로 저장",
    exact: true,
  });
  await expect(save).toBeDisabled();
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await expect(save).toBeEnabled();
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "배포용 여정 HTML" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.html$/);
});

test("presenter HTML includes notes and opens a synchronized script window from a local file", async ({
  page,
  browser,
}, testInfo) => {
  await page.route(
    /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/,
    (route) => route.abort(),
  );
  await page.addInitScript(
    (seed) => localStorage.setItem("thoughtspace-board", JSON.stringify(seed)),
    doc,
  );
  await page.goto("/");
  await expect(page.locator("#node-diagram svg")).toBeVisible();
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "발표 여정을 공유용 HTML로 저장",
      exact: true,
    })
    .click();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("menuitem", { name: "발표자용 HTML", exact: true })
    .click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/발표자용\.html$/);
  const filename = testInfo.outputPath("presenter.html");
  await download.saveAs(filename);
  expect(await readFile(filename, "utf8")).toContain(
    "공유하지 않는 발표자 비밀 스크립트",
  );
  const context = await browser.newContext({ offline: true });
  const viewer = await context.newPage();
  const errors: string[] = [];
  viewer.on("pageerror", (error) => errors.push(error.message));
  const popup = viewer.waitForEvent("popup");
  await viewer.goto(pathToFileURL(filename).href);
  const presenter = await popup;
  await presenter.waitForLoadState();
  await expect(presenter.locator("#script")).toHaveText(
    "공유하지 않는 발표자 비밀 스크립트",
  );
  await expect(viewer.locator("#viewer-launch")).toBeHidden();
  await expect(
    viewer.getByText("공유하지 않는 발표자 비밀 스크립트"),
  ).toHaveCount(0);
  await presenter
    .getByRole("button", { name: "다음 장면", exact: true })
    .click();
  await expect(viewer.locator("#viewer-count")).toHaveText("2 / 2");
  await expect(presenter.locator("#script")).toHaveText("스크립트 없음");
  await viewer.getByRole("button", { name: "이전 장면", exact: true }).click();
  await expect(presenter.locator("#script")).toHaveText(
    "공유하지 않는 발표자 비밀 스크립트",
  );
  await expect(
    viewer.getByRole("button", { name: "발표자 창 열기", exact: true }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
  await context.close();
});

test("a blocked automatic presenter window can be opened with a single start action", async ({
  page,
  browser,
}, testInfo) => {
  await page.addInitScript(
    (seed) => localStorage.setItem("thoughtspace-board", JSON.stringify(seed)),
    { ...doc, nodes: [], edges: [] },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "발표자용 여정 HTML" }).click();
  const download = await downloading;
  const filename = testInfo.outputPath("blocked-presenter.html");
  await download.saveAs(filename);
  const context = await browser.newContext({ offline: true });
  const viewer = await context.newPage();
  await viewer.addInitScript(() => {
    const original = window.open;
    let first = true;
    window.open = (...args) => {
      if (first) {
        first = false;
        return null;
      }
      return original.apply(window, args);
    };
  });
  await viewer.goto(pathToFileURL(filename).href);
  await expect(viewer.locator("#viewer-launch")).toBeVisible();
  const popup = viewer.waitForEvent("popup");
  await viewer
    .getByRole("button", { name: "스크립트 창과 함께 시작", exact: true })
    .click();
  const presenter = await popup;
  await expect(presenter.locator("#script")).toHaveText(
    "공유하지 않는 발표자 비밀 스크립트",
  );
  await expect(viewer.locator("#viewer-launch")).toBeHidden();
  await context.close();
});

test("presenter HTML without scripts does not open a script window", async ({
  page,
  browser,
}, testInfo) => {
  const seed = {
    title: "대본 없는 여정",
    nodes: [],
    edges: [],
    scenes: [{ id: "first", title: "도입", x: 0, y: 0, w: 800, h: 600 }],
  };
  await page.addInitScript(
    (doc) => localStorage.setItem("thoughtspace-board", JSON.stringify(doc)),
    seed,
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "발표 여정을 공유용 HTML로 저장",
      exact: true,
    })
    .click();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("menuitem", { name: "발표자용 HTML", exact: true })
    .click();
  const download = await downloading;
  const filename = testInfo.outputPath("no-script-presenter.html");
  await download.saveAs(filename);
  const html = await readFile(filename, "utf8");
  expect(html).not.toContain("const presenterToken");
  const context = await browser.newContext({ offline: true });
  const viewer = await context.newPage();
  await viewer.goto(pathToFileURL(filename).href);
  await expect(viewer.locator("#viewer-count")).toHaveText("1 / 1");
  await expect(viewer.locator("#viewer-launch")).toHaveCount(0);
  expect(context.pages()).toHaveLength(1);
  await context.close();
});

for (const mode of ["distribution", "presenter"] as const) {
  test(`${mode} HTML enables saved YouTube and Canvas controls without the editor server`, async ({
    page,
    browser,
  }, testInfo) => {
    await page.route("https://www.youtube.com/**", (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: "<button onclick=\"this.textContent='재생 중'\">재생</button>",
      }),
    );
    await page.addInitScript(() => {
      if (window !== window.top) return;
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "배포 콘텐츠",
          edges: [],
          scenes: [{ id: "all", title: "콘텐츠", x: 0, y: 0, w: 1000, h: 650 }],
          layers: [
            {
              id: "default",
              name: "기본",
              locked: true,
              visibility: "visible",
            },
          ],
          nodes: [
            {
              id: "video",
              type: "embed",
              x: 80,
              y: 160,
              w: 360,
              h: 220,
              color: "#fff",
              text: "https://www.youtube.com/embed/dQw4w9WgXcQ?start=30",
            },
            {
              id: "js",
              type: "canvas",
              x: 550,
              y: 160,
              w: 360,
              h: 220,
              color: "#fff",
              text: "document.body.dataset.clicks='0';canvas.addEventListener('click',()=>document.body.dataset.clicks=String(Number(document.body.dataset.clicks)+1));addEventListener('keydown',event=>document.body.dataset.key=event.key);draw((ctx,w,h)=>ctx.fillRect(0,0,w,h));",
            },
          ],
        }),
      );
    });
    await page.goto("/");
    await page
      .getByRole("button", { name: "발표 여정 설계", exact: true })
      .click();
    const pending = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "발표 여정을 공유용 HTML로 저장",
        exact: true,
      })
      .click();
    await page
      .getByRole("menuitem", {
        name: mode === "distribution" ? "배포용 HTML" : "발표자용 HTML",
        exact: true,
      })
      .click();
    const filename = testInfo.outputPath(`${mode}-content.html`);
    await (await pending).saveAs(filename);
    // A fresh file context has no live editor or localhost bridge available.
    const context = await browser.newContext();
    const editorRequests: string[] = [];
    context.on("request", (request) => {
      if (/https?:\/\/(localhost|127\.0\.0\.1)/.test(request.url()))
        editorRequests.push(request.url());
    });
    await context.route(/https?:\/\/(localhost|127\.0\.0\.1)/, (route) =>
      route.abort(),
    );
    await context.route(
      /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/,
      (route) => route.abort(),
    );
    const hostedPlayer =
      "https://pickmoment.github.io/whole-board/embed-player.html";
    const bridgeDocument = await readFile("public/embed-player.html", "utf8");
    await context.route(hostedPlayer, (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: bridgeDocument,
      }),
    );
    const youtubeReferrers: string[] = [];
    await context.route("https://www.youtube.com/**", (route) => {
      const referrer = route.request().headers().referer || "";
      youtubeReferrers.push(referrer);
      // Match YouTube's error 153 condition: a direct file:// iframe has no
      // HTTP referrer and cannot pass this playback test.
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body:
          referrer === "https://pickmoment.github.io/"
            ? "<button onclick=\"this.textContent='재생 중'\">재생</button>"
            : "<p>오류 153</p>",
      });
    });
    const viewer = await context.newPage();
    await viewer.goto(pathToFileURL(filename).href);
    await expect(viewer.locator("#node-video iframe")).toHaveAttribute(
      "src",
      hostedPlayer +
        "#" +
        encodeURIComponent(
          "https://www.youtube.com/embed/dQw4w9WgXcQ?start=30",
        ),
    );
    await expect(
      viewer.locator(".world[inert],#node-video[inert],#node-js[inert]"),
    ).toHaveCount(0);
    const video = viewer
      .frameLocator("#node-video iframe")
      .frameLocator("iframe");
    await video.getByRole("button", { name: "재생", exact: true }).click();
    await expect(
      video.getByRole("button", { name: "재생 중", exact: true }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("link", { name: "YouTube에서 열기" }),
    ).toHaveAttribute(
      "href",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30",
    );
    const canvas = viewer.frameLocator("#node-js iframe");
    await canvas.locator("canvas").click();
    await expect(canvas.locator("body")).toHaveAttribute("data-clicks", "1");
    await viewer.keyboard.press("ArrowRight");
    await expect(canvas.locator("body")).toHaveAttribute(
      "data-key",
      "ArrowRight",
    );
    await expect(viewer.locator("#viewer-count")).toHaveText("1 / 1");
    await viewer.locator("body").click({ position: { x: 2, y: 2 } });
    await viewer.keyboard.press("Delete");
    await expect(viewer.locator(".board-node")).toHaveCount(2);
    expect(editorRequests).toEqual([]);
    expect(youtubeReferrers).toEqual(["https://pickmoment.github.io/"]);
    await context.close();
  });
}
