import { expect, test, type Page, type Locator } from "@playwright/test";
import { safeTextLink, textLinkAtOffset } from "../src/lib/text-links";

const url = "https://example.com/docs?q=1#part";
async function seed(page: Page, locked = false) {
  await page.addInitScript(
    ({ url, locked }) => {
      (window as unknown as { opened: string[] }).opened = [];
      (window as unknown as { nativeOpen: typeof window.open }).nativeOpen =
        window.open;
      window.open = ((href: string) => {
        (window as unknown as { opened: string[] }).opened.push(href);
        return null;
      }) as typeof window.open;
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "links",
          boards: [
            {
              id: "links",
              view: { x: 0, y: 0, zoom: 1 },
              doc: {
                title: "링크",
                layers: [
                  {
                    id: "default",
                    name: "기본",
                    visibility: "visible",
                    locked,
                  },
                ],
                edges: [],
                nodes: [
                  {
                    id: "plain",
                    type: "text",
                    text: `문서 ${url}`,
                    x: 80,
                    y: 100,
                    w: 500,
                    h: 70,
                  },
                  {
                    id: "rich",
                    type: "text",
                    text: "서식 링크",
                    richText:
                      "<p>문서 https://<strong>example.com</strong>/docs?q=1#part</p>",
                    x: 80,
                    y: 210,
                    w: 500,
                    h: 70,
                  },
                  {
                    id: "tree",
                    type: "text",
                    variant: "tree",
                    text: `링크 모음\n  ${url}\n  www.example.org/test`,
                    x: 80,
                    y: 320,
                    w: 500,
                    h: 140,
                  },
                  {
                    id: "mind",
                    type: "mindmap",
                    text: url,
                    x: 650,
                    y: 100,
                    w: 400,
                    h: 150,
                  },
                  {
                    id: "note",
                    type: "sticky",
                    text: url,
                    x: 650,
                    y: 320,
                    w: 400,
                    h: 120,
                  },
                  {
                    id: "frame",
                    type: "frame",
                    text: url,
                    x: 80,
                    y: 540,
                    w: 500,
                    h: 180,
                  },
                ].map((n) => ({ color: "#ffffff", ...n })),
              },
            },
          ],
        }),
      );
    },
    { url, locked },
  );
  await page.goto("/");
  await expect(page.locator("#node-tree")).toBeVisible();
}
const opened = (page: Page) =>
  page.evaluate(() => (window as unknown as { opened: string[] }).opened);
// Click actual glyphs; the center of a stretched text box can be empty space.
async function glyph(locator: Locator) {
  return locator.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode()!;
    const range = document.createRange();
    range.setStart(node, Math.min(3, node.textContent!.length - 1));
    range.setEnd(node, Math.min(4, node.textContent!.length));
    const rect = range.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
}
async function modifiedClick(
  page: Page,
  target: Locator,
  key: "Control" | "Meta",
) {
  await page.keyboard.down(key);
  await page.mouse.click(
    ...(await glyph(target).then((p) => [p.x, p.y] as const)),
  );
  await page.keyboard.up(key);
}

test("URL detection handles punctuation, fragments, multiple links and unsafe schemes", () => {
  for (const value of [
    url,
    "https://example.com/a_(b)",
    "www.example.com/path",
    "mailto:hello@example.com",
    "tel:+821012345678",
  ])
    expect(textLinkAtOffset(`참고 (${value}).`, 6)).toBe(safeTextLink(value));
  expect(
    textLinkAtOffset(`첫 링크 ${url} 다음 https://other.example/test`, 5),
  ).toBe(url);
  expect(
    textLinkAtOffset(
      `첫 링크 ${url} 다음 https://other.example/test`,
      5 + url.length + 5,
    ),
  ).toBe("https://other.example/test");
  expect(textLinkAtOffset(`설명 ${url}`, 1)).toBeNull();
  expect(safeTextLink("javascript:alert(1)")).toBeNull();
  expect(safeTextLink("data:text/html,test")).toBeNull();
});

for (const key of ["Control", "Meta"] as const) {
  test(`${key}+click opens links across all text renderers without edits`, async ({
    page,
  }) => {
    await seed(page);
    for (const selector of [
      "#node-plain a",
      "#node-rich strong",
      "#node-tree .tree-memo-label >> text=" + url,
      "#node-mind text",
      "#node-note a",
      "#node-frame a",
    ]) {
      const target = page.locator(selector);
      await modifiedClick(page, target, key);
    }
    await expect.poll(() => opened(page)).toEqual(Array(6).fill(url));
    await expect(
      page.locator(".inline-editor,.tree-memo-inline-editor"),
    ).toHaveCount(0);
    await expect(page.getByTitle("실행 취소 (⌘Z)")).toBeDisabled();
  });
}

test("plain tree links still edit on an ordinary click and open www links with a modifier", async ({
  page,
}) => {
  await seed(page);
  const label = page
    .locator("#node-tree")
    .getByRole("button", { name: "www.example.org/test 편집", exact: true });
  await modifiedClick(page, label, "Control");
  expect(await opened(page)).toEqual(["https://www.example.org/test"]);
  await label.click();
  const editor = page.locator("#node-tree textarea");
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue("www.example.org/test");
  await editor.press("Control+Enter");
  const before = await opened(page);
  await page.keyboard.down("Control");
  const p = await glyph(page.locator("#node-rich strong"));
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 30, p.y + 30, { steps: 3 });
  await page.mouse.up();
  await page.keyboard.up("Control");
  expect(await opened(page)).toEqual(before);
});

test("modified clicks find the clicked URL inside a text editor and preserve focus", async ({
  page,
}) => {
  await seed(page);
  await page.locator("#node-plain").dblclick({ position: { x: 10, y: 10 } });
  const editor = page.locator("#node-plain textarea");
  await editor.fill(url);
  const box = (await editor.boundingBox())!;
  await page.keyboard.down("Control");
  await page.mouse.click(box.x + 36, box.y + 14);
  await page.keyboard.up("Control");
  await expect.poll(() => opened(page)).toEqual([url]);
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue(url);
});

for (const mode of ["locked", "presentation"]) {
  test(`links work in ${mode} while content stays read-only`, async ({
    page,
  }) => {
    await seed(page, mode === "locked");
    if (mode === "presentation")
      await page
        .getByRole("button", { name: "발표 모드", exact: true })
        .click();
    await modifiedClick(page, page.locator("#node-rich strong"), "Control");
    await expect.poll(() => opened(page)).toEqual([url]);
    await expect(page.locator("#node-rich")).toHaveAttribute("inert");
    await expect(
      page.locator(".inline-editor,.tree-memo-inline-editor"),
    ).toHaveCount(0);
  });
}

test("modified clicks open exactly one real tab with no opener", async ({
  page,
  context,
}) => {
  await context.route("https://example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>문서</title>연결",
    }),
  );
  await seed(page);
  await page.evaluate(() => {
    window.open = (
      window as unknown as { nativeOpen: typeof window.open }
    ).nativeOpen;
  });
  const before = page.url();
  for (const key of ["Meta", "Control"] as const) {
    const nextTab = context.waitForEvent("page");
    await modifiedClick(page, page.locator("#node-plain a"), key);
    const tab = await nextTab;
    await tab.waitForLoadState();
    expect(tab.url()).toBe(url);
    expect(await tab.evaluate(() => window.opener)).toBeNull();
    expect(context.pages()).toHaveLength(2);
    expect(page.url()).toBe(before);
    await tab.close();
    await page.bringToFront();
  }
});

test("modifier clicks on non-link text and empty space do not open nearby URLs", async ({
  page,
}) => {
  await seed(page);
  await page.keyboard.down("Meta");
  const label = page
    .locator("#node-tree")
    .getByRole("button", { name: "링크 모음 편집", exact: true });
  const point = await glyph(label);
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up("Meta");
  expect(await opened(page)).toEqual([]);
  await page.locator("#node-tree textarea").press("Control+Enter");
  await page.keyboard.down("Meta");
  await page.locator("#node-rich").click({ position: { x: 480, y: 60 } });
  await page.keyboard.up("Meta");
  expect(await opened(page)).toEqual([]);
});

test("URLs stand out in tree notes, wrapped mind maps and formatted text without changing their source", async ({
  page,
}) => {
  await seed(page);
  for (const selector of [
    "#node-tree .text-link",
    "#node-mind .text-link",
    "#node-rich .text-link",
  ]) {
    const links = page.locator(selector);
    expect(await links.count()).toBeGreaterThan(0);
    await expect(links.first()).toHaveCSS("text-decoration-line", "underline");
    await expect(links.first()).toHaveAttribute("data-text-link-href", url);
  }
  const rich = page.locator("#node-rich .text-link");
  expect(await rich.allTextContents()).toEqual([
    "https://",
    "example.com",
    "/docs?q=1#part",
  ]);
  const wrapped = page.locator("#node-mind .text-link");
  expect((await wrapped.allTextContents()).join("")).toBe(url);
  // Every wrapped segment retains the complete destination.
  await modifiedClick(page, wrapped.last(), "Control");
  expect(await opened(page)).toEqual([url]);
  await expect(page.locator("#node-tree .text-link").first()).toHaveAttribute(
    "title",
    /Cmd\/Ctrl/,
  );
  await page.screenshot({ path: "/tmp/whole-board-visible-text-links.png" });
});
