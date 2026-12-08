import { expect, test } from "@playwright/test";

test("keyboard control follows one actual target across Canvas, YouTube and external frames", async ({
  page,
}) => {
  await page.route("https://www.youtube.com/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<button>영상</button>",
    }),
  );
  await page.route("https://content.example.test/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<input aria-label="외부 입력">',
    }),
  );
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "콘텐츠 포커스",
        edges: [],
        nodes: [
          {
            id: "js",
            type: "canvas",
            x: 50,
            y: 200,
            w: 280,
            h: 200,
            color: "#fff",
            text: "draw((ctx,w,h)=>ctx.fillRect(0,0,w,h));",
          },
          {
            id: "youtube",
            type: "embed",
            x: 380,
            y: 200,
            w: 280,
            h: 200,
            color: "#fff",
            text: "https://www.youtube.com/embed/dQw4w9WgXcQ",
          },
          {
            id: "web",
            type: "embed",
            x: 710,
            y: 200,
            w: 280,
            h: 200,
            color: "#fff",
            text: "https://content.example.test/",
          },
        ],
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  await page
    .locator("#node-js")
    .getByRole("button", { name: "Canvas 조작 모드", exact: true })
    .click();
  for (const id of ["youtube", "web"])
    await page
      .locator(`#node-${id}`)
      .getByRole("button", { name: "임베드 조작 모드", exact: true })
      .click();
  const focus = {
    js: () => page.frameLocator("#node-js iframe").locator("canvas").click(),
    youtube: () =>
      page
        .frameLocator("#node-youtube iframe")
        .frameLocator("iframe")
        .getByRole("button", { name: "영상" })
        .click(),
    web: () =>
      page
        .frameLocator("#node-web iframe")
        .getByRole("textbox", { name: "외부 입력" })
        .click(),
  };
  for (const id of ["js", "youtube", "web", "js", "web", "youtube"] as const) {
    await focus[id]();
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.closest(".board-node")?.id),
      )
      .toBe(`node-${id}`);
    await expect(
      page.getByRole("status", { name: "키보드 제어 중", exact: true }),
    ).toHaveCount(1);
    await expect(page.locator(`#node-${id} .has-keyboard-focus`)).toHaveCount(
      1,
    );
  }
  // Moving focus without a parent-page click must clear every previous target.
  await page.locator(".bookmarks-trigger").focus();
  await expect(
    page.getByRole("status", { name: "키보드 제어 중", exact: true }),
  ).toHaveCount(0);
});
