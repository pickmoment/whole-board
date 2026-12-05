import { expect, test } from "@playwright/test";

test("Markdown and formatted links open a separate tab without moving or editing the board", async ({
  page,
  context,
}) => {
  await context.route("https://example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>링크 대상</title><p>연결 완료</p>",
    }),
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "링크 테스트",
        edges: [],
        nodes: [
          {
            id: "markdown",
            type: "text",
            x: 230,
            y: 180,
            w: 300,
            h: 90,
            color: "#ffffff",
            text: "[Markdown 링크](https://example.com/markdown)",
          },
          {
            id: "rich",
            type: "text",
            x: 230,
            y: 400,
            w: 300,
            h: 90,
            color: "#ffffff",
            text: "서식 링크",
            richText:
              '<p><a href="https://example.com/rich" target="_self"><strong>서식 링크</strong></a></p>',
          },
        ],
      }),
    ),
  );
  await page.goto("/");
  const originalUrl = page.url();
  for (const [id, path] of [
    ["markdown", "markdown"],
    ["rich", "rich"],
  ]) {
    const node = page.locator("#node-" + id);
    const before = await node.boundingBox();
    const link = node.getByRole("link");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    const pending = page.waitForEvent("popup");
    await link.click();
    const popup = await pending;
    await popup.waitForLoadState();
    expect(popup.url()).toBe("https://example.com/" + path);
    expect(page.url()).toBe(originalUrl);
    await expect(page.locator(".inline-editor,.rich-text-editor")).toHaveCount(
      0,
    );
    expect(await node.boundingBox()).toEqual(before);
    await popup.close();
  }
});

test("named Markdown links and automatic URLs open new tabs with ordinary and modified clicks", async ({
  page,
  context,
}) => {
  await context.route("https://example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Markdown 문서</title>연결",
    }),
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "md",
        boards: [
          {
            id: "md",
            view: { x: 0, y: 0, zoom: 1 },
            doc: {
              title: "Markdown",
              edges: [],
              nodes: [
                {
                  id: "md",
                  type: "text",
                  x: 100,
                  y: 150,
                  w: 600,
                  h: 150,
                  color: "#ffffff",
                  text: "[문서 보기](https://example.com/named)\n\nhttps://example.com/automatic",
                },
              ],
            },
          },
        ],
      }),
    ),
  );
  await page.goto("/");
  const original = page.url();
  for (const [name, path] of [
    ["문서 보기", "named"],
    ["https://example.com/automatic", "automatic"],
  ]) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toHaveCSS("text-decoration-line", "underline");
    for (const key of [null, "Meta", "Control"] as const) {
      const pending = context.waitForEvent("page");
      await link.click({ modifiers: key ? [key] : [] });
      const popup = await pending;
      await popup.waitForLoadState();
      expect(popup.url()).toBe("https://example.com/" + path);
      expect(await popup.evaluate(() => window.opener)).toBeNull();
      expect(context.pages()).toHaveLength(2);
      expect(page.url()).toBe(original);
      await popup.close();
      await page.bringToFront();
    }
  }
});
