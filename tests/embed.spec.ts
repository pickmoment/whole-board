import { expect, test } from "@playwright/test";
import { embedFrameUrl, embedUrl } from "../src/lib/embed-url";
import { validDoc } from "../src/lib/board-document";

// Most cases exercise direct embeds; the numeric-host regression below covers the bridge.
test.use({ baseURL: "http://localhost:5192" });

const videoId = "dQw4w9WgXcQ";
const player = `https://www.youtube-nocookie.com/embed/${videoId}`;
const originalPlayer = `https://www.youtube.com/embed/${videoId}`;

test("YouTube links normalize to a player while unsafe URLs are rejected", () => {
  for (const url of [
    `https://www.youtube.com/watch?v=${videoId}&list=abc`,
    `https://youtu.be/${videoId}?si=share`,
    `https://m.youtube.com/shorts/${videoId}`,
    `https://www.youtube.com/live/${videoId}`,
    player,
  ])
    expect(embedUrl(url)).toBe(player);
  expect(embedUrl(`https://youtu.be/${videoId}?t=1m30s`)).toBe(
    player + "?start=90",
  );
  expect(embedUrl(`https://youtube.com/watch?v=${videoId}&t=90`)).toBe(
    player + "?start=90",
  );
  expect(embedUrl(" https://example.com/page?view=embed ")).toBe(
    "https://example.com/page?view=embed",
  );
  expect(embedUrl(originalPlayer + "?si=share&start=35&controls=0")).toBe(
    originalPlayer + "?si=share&start=35&controls=0",
  );
  for (const url of [
    "",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///tmp/test",
    "https://user:pass@example.com",
    "https://youtube.com/@channel",
    "https://youtu.be/bad-id",
  ])
    expect(embedUrl(url)).toBeNull();
});

test("iframe items support URL editing, interaction, resizing, undo and reload", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<button id="play" onclick="this.textContent=\'재생 중\'">재생</button>',
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "외부 콘텐츠 추가", exact: true })
    .click();
  const node = page.locator(".canvas .node-embed");
  await expect(node).toHaveCount(1);
  await expect(node.locator("iframe")).toHaveCount(0);
  const source = `https://youtu.be/${videoId}?t=90`;
  await page
    .getByRole("textbox", { name: "임베드 URL 또는 iframe 코드", exact: true })
    .fill(source);
  await page.getByRole("button", { name: "임베드 적용", exact: true }).click();
  const frame = node.locator("iframe");
  await expect(frame).toHaveAttribute("src", player + "?start=90");
  await expect(frame).toHaveCSS("pointer-events", "none");
  await node
    .getByRole("button", { name: "임베드 조작 모드", exact: true })
    .click();
  await expect(frame).toHaveCSS("pointer-events", "auto");
  await expect(node.locator(".embed-heading")).toHaveCount(0);
  const controls = node.getByRole("group", { name: "외부 콘텐츠 실행 도구" });
  const contentBounds = (await frame.boundingBox())!;
  const toolBounds = (await controls.boundingBox())!;
  const containerBounds = (await node
    .locator(".embedded-content")
    .boundingBox())!;
  expect(toolBounds.y + toolBounds.height).toBeLessThan(contentBounds.y);
  expect(toolBounds.x + toolBounds.width).toBeLessThanOrEqual(
    contentBounds.x + contentBounds.width + 1,
  );
  expect(contentBounds.height).toBeCloseTo(containerBounds.height, 0);

  await expect(node.locator(".embedded-content")).toHaveClass(/is-interactive/);
  await expect(node.getByRole("status")).toHaveText("제어 중");

  await node
    .frameLocator("iframe")
    .getByRole("button", { name: "재생", exact: true })
    .click();
  await expect(node.frameLocator("iframe").locator("#play")).toHaveText(
    "재생 중",
  );
  await expect(node.locator(".embedded-content")).toHaveClass(
    /has-keyboard-focus/,
  );
  await expect(node.getByRole("status")).toHaveText("키보드 제어 중");
  await page.screenshot({ path: "/tmp/whole-board-embed-control.png" });
  await page.getByRole("textbox", { name: "보드 이름", exact: true }).focus();
  await expect(node.locator(".embedded-content")).not.toHaveClass(
    /has-keyboard-focus/,
  );
  await expect(node.getByRole("status")).toHaveText("제어 중");

  await node
    .getByRole("button", { name: "임베드 선택 모드", exact: true })
    .click();
  await expect(frame).toHaveCSS("pointer-events", "none");
  await expect(node.locator(".content-control-status")).toHaveCount(0);
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("640");
  await page.getByRole("spinbutton", { name: "너비", exact: true }).blur();
  await expect(node).toHaveCSS("width", "640px");
  await expect(node.frameLocator("iframe").locator("#play")).toHaveText(
    "재생 중",
  );
  await page
    .getByRole("textbox", { name: "임베드 URL 또는 iframe 코드", exact: true })
    .fill("javascript:alert(1)");
  await page.getByRole("button", { name: "임베드 적용", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("올바른");
  await expect(frame).toHaveAttribute("src", player + "?start=90");
  await page
    .getByRole("textbox", { name: "임베드 URL 또는 iframe 코드", exact: true })
    .fill(source);
  await page.getByRole("button", { name: "임베드 적용", exact: true }).click();
  await page.screenshot({ path: "/tmp/whole-board-embed.png" });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { type: string }) => n.type === "embed")?.text,
      ),
    )
    .toBe(source);
  const doc = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
  expect(validDoc(doc)).toBe(true);
  expect(doc.nodes.find((n: { type: string }) => n.type === "embed").text).toBe(
    source,
  );
  await page.reload();
  await expect(frame).toHaveAttribute("src", player + "?start=90");
  await node.click({ position: { x: 12, y: 12 } });
  await expect(
    page.getByRole("textbox", {
      name: "임베드 URL 또는 iframe 코드",
      exact: true,
    }),
  ).toHaveValue(source);
  await page.getByTitle("복제 (⌘D)", { exact: true }).click();
  await expect(node).toHaveCount(2);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node).toHaveCount(1);
});

test("generic web pages use sandboxed iframes and imported unsafe URLs never load", async ({
  page,
}) => {
  await page.route("https://example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "외부 페이지",
    }),
  );
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "외부 콘텐츠 저장 검사",
        edges: [],
        nodes: [
          {
            id: "web",
            type: "embed",
            x: 100,
            y: 150,
            w: 400,
            h: 260,
            text: "https://example.com/page",
            color: "#ffffff",
          },
          {
            id: "unsafe",
            type: "embed",
            x: 550,
            y: 150,
            w: 400,
            h: 260,
            text: "javascript:alert(1)",
            color: "#ffffff",
          },
        ],
      }),
    );
  });
  await page.goto("/");
  await expect(page.locator("#node-web iframe")).toHaveAttribute(
    "src",
    "https://example.com/page",
  );
  await expect(page.locator("#node-web iframe")).toHaveAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-presentation",
  );
  await expect(page.locator("#node-unsafe iframe")).toHaveCount(0);
  await expect(page.locator("#node-unsafe .embed-placeholder")).toBeVisible();
});

test("embed controls and URL input remain accessible on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "외부 콘텐츠 추가", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", {
      name: "임베드 URL 또는 iframe 코드",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "임베드 적용", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("pasted iframe markup extracts src, preserves player options and survives reload", async ({
  page,
}) => {
  await page.route(/^https:\/\/www\.youtube(?:-nocookie)?\.com\//, (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "테스트 플레이어",
    }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "외부 콘텐츠 추가", exact: true })
    .click();
  const input = page.getByRole("textbox", {
    name: "임베드 URL 또는 iframe 코드",
    exact: true,
  });
  const code = `<iframe width="560" height="315"
    src="https://www.youtube.com/embed/${videoId}?start=35&amp;controls=0"
    srcdoc="ignored" onload="window.embedInjected=true" allowfullscreen></iframe>
    <script>window.embedInjected=true</script>`;
  await input.fill(code);
  await page.getByRole("button", { name: "임베드 적용", exact: true }).click();
  const node = page.locator(".canvas .node-embed");
  const frame = node.locator("iframe");
  await expect(frame).toHaveAttribute(
    "src",
    originalPlayer + "?start=35&controls=0",
  );
  await expect(frame).not.toHaveAttribute("srcdoc");
  await expect(frame).not.toHaveAttribute("onload");
  expect(await page.evaluate(() => "embedInjected" in window)).toBe(false);
  for (const invalid of [
    '<iframe src="javascript:alert(1)"></iframe>',
    '<iframe srcdoc="<p>inline HTML</p>"></iframe>',
    '<div src="https://example.com"></div>',
  ]) {
    await input.fill(invalid);
    await page
      .getByRole("button", { name: "임베드 적용", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("올바른");
    await expect(frame).toHaveAttribute(
      "src",
      originalPlayer + "?start=35&controls=0",
    );
  }
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { type: string }) => n.type === "embed")?.text,
      ),
    )
    .toBe(code);
  await page.reload();
  await expect(frame).toHaveAttribute(
    "src",
    originalPlayer + "?start=35&controls=0",
  );
  await node.click({ position: { x: 12, y: 12 } });
  await expect(input).toHaveValue(code);
  await input.fill(
    `<IFRAME SRC='https://youtu.be/${videoId}?t=2m' allowfullscreen></IFRAME>`,
  );
  await page.getByRole("button", { name: "임베드 적용", exact: true }).click();
  await expect(frame).toHaveAttribute("src", player + "?start=120");
  await page.screenshot({ path: "/tmp/whole-board-iframe-code.png" });
});

test("numeric loopback hosts use a localhost player without changing board origin", async ({
  page,
}) => {
  const source =
    "https://www.youtube.com/embed/TVM6Nswlfbg?si=-PKfAYz4cmzMZ5_t";
  expect(embedFrameUrl(source, "http://127.0.0.1:5500/dist/index.html")).toBe(
    "http://localhost:5500/dist/embed-player.html#" +
      encodeURIComponent(source),
  );
  expect(embedFrameUrl(source, "http://localhost:5500/dist/index.html")).toBe(
    source,
  );
  expect(embedFrameUrl(source, "https://board.example.com/index.html")).toBe(
    source,
  );
  expect(
    embedFrameUrl(
      "https://example.com/page",
      "http://127.0.0.1:5500/dist/index.html",
    ),
  ).toBe("https://example.com/page");
  let referrer = "";
  await page.route("https://www.youtube.com/**", (route) => {
    referrer = route.request().headers().referer || "";
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<button onclick=\"this.textContent='Playing'\">Play</button>",
    });
  });
  await page.addInitScript((source) => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "기존 보드 유지",
        edges: [],
        nodes: [
          {
            id: "youtube",
            type: "embed",
            x: 200,
            y: 180,
            w: 560,
            h: 350,
            color: "#ffffff",
            text: source,
          },
        ],
      }),
    );
  }, source);
  await page.goto("http://127.0.0.1:5192/");
  await expect(
    page.locator("#node-youtube > .embedded-content > iframe"),
  ).toHaveAttribute(
    "src",
    "http://localhost:5192/embed-player.html#" + encodeURIComponent(source),
  );
  const nested = page
    .frameLocator("#node-youtube iframe")
    .frameLocator("iframe");
  await expect(
    nested.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await expect.poll(() => referrer).toBe("http://localhost:5192/");
  await page.locator("#node-youtube").click({ position: { x: 12, y: 12 } });
  await page
    .getByRole("button", { name: "임베드 조작 모드", exact: true })
    .click();
  await nested
    .getByRole("button", { name: "Play", exact: true })
    .press("Enter");
  await expect(
    nested.getByRole("button", { name: "Playing", exact: true }),
  ).toBeVisible();
  expect(new URL(page.url()).hostname).toBe("127.0.0.1");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
    ),
  ).toBe(source);
});

test("localhost player bridge rejects non-YouTube and executable URLs", async ({
  page,
}) => {
  for (const source of [
    "javascript:alert(1)",
    "https://example.com/embed/TVM6Nswlfbg",
    "https://www.youtube.com/watch?v=TVM6Nswlfbg",
  ]) {
    await page.goto("/embed-player.html#" + encodeURIComponent(source));
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(page.locator("body")).toContainText(
      "유효한 유튜브 재생 주소가 아닙니다.",
    );
  }
});
