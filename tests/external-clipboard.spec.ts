import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
async function paste(page: Page, html: string, text = "") {
  await page.evaluate(
    ({ html, text }) => {
      const data = new DataTransfer();
      if (html) data.setData("text/html", html);
      if (text) data.setData("text/plain", text);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", { bubbles: true, clipboardData: data }),
      );
    },
    { html, text },
  );
}
test("external plain text and quoted Excel TSV paste as editable board content", async ({
  page,
}) => {
  await page.goto("/");
  await paste(page, "", "메모 첫 줄\n다음 줄");
  await expect(page.locator(".node-selected")).toContainText("메모 첫 줄");
  await page.locator(".node-selected").dblclick();
  await page.locator("textarea.inline-editor").fill("편집 가능한 메모");
  await page.locator("textarea.inline-editor").press("Control+Enter");
  await paste(page, "", '항목\t금액\r\n"여러\n줄"\t1,200\r\n빈칸\t\r\n');
  const table = page.locator(".node-selected .rich-text-content table");
  await expect(table.locator("tr")).toHaveCount(3);
  await expect(table.locator("td")).toHaveCount(6);
  await expect(table.locator("td").nth(2)).toHaveText("여러\n줄");
  const id = await page.locator(".node-selected").getAttribute("id");
  await page.locator(".node-selected").dblclick();
  const editor = page.getByRole("textbox", { name: "서식 있는 텍스트 편집" });
  await editor.locator("td").nth(3).fill("2,400");
  await editor.press("Control+Enter");
  await expect(page.locator("#" + id + " td").nth(3)).toHaveText("2,400");
});
test("rich HTML retains formatting and Excel cell styles while removing executable markup", async ({
  page,
}) => {
  await page.goto("/");
  await paste(
    page,
    `<style>.xl1{color:#c00000;background-color:#fff2cc;font-weight:700}</style><h2>기획 문서</h2><p><strong>굵게</strong> <em>기울임</em> <span style="color:#123456;font-size:24px">색상 글자</span></p><table><tr><td class="xl1" colspan="2">합계</td></tr><tr><td>설계</td><td>1200</td></tr></table><script>window.pasteExecuted=true</script><img src="https://example.invalid/tracker" onerror="window.pasteExecuted=true"><a href="javascript:alert(1)">링크</a>`,
  );
  const rich = page.locator(".node-selected .rich-text-content");
  await expect(rich.locator("strong")).toHaveText("굵게");
  await expect(rich.locator("em")).toHaveText("기울임");
  await expect(rich.locator("span")).toHaveCSS("color", "rgb(18, 52, 86)");
  await expect(rich.locator("td").first()).toHaveCSS(
    "background-color",
    "rgb(255, 242, 204)",
  );
  await expect(rich.locator("td").first()).toHaveAttribute("colspan", "2");
  await expect(rich.locator("script,img,[onerror],a[href]")).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as any).pasteExecuted),
  ).toBeUndefined();
  const id = (await page.locator(".node-selected").getAttribute("id"))!;
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.at(-1)?.richText,
      ),
    )
    .toContain("<table>");
  await page.reload();
  await expect(page.locator("#" + id + " strong")).toHaveText("굵게");
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (
      (await readShareHash(
        new URL(await createShareUrl(doc)).hash,
      )) as typeof doc
    ).nodes.at(-1).richText;
  });
  expect(shared).toContain("합계");
});
test("clipboard images are embedded, persist, export to SVG and undo as one insertion", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 16;
    c.getContext("2d")!.fillRect(0, 0, 32, 16);
    const blob = await new Promise<Blob>((r) =>
      c.toBlob((b) => r(b!), "image/png"),
    );
    const data = new DataTransfer();
    data.items.add(new File([blob], "클립보드.png", { type: "image/png" }));
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, clipboardData: data }),
    );
  });
  const image = page.locator(".node-image img");
  await expect(image).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.at(-1)?.imageSrc,
      ),
    )
    .toMatch(/^data:image/);
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const file = await download;
  const path = await file.path();
  const fs = await import("node:fs/promises");
  expect(await fs.readFile(path!, "utf8")).toContain(
    '<image width="32" height="16" href="data:image/png;base64,',
  );
  await page.reload();
  await expect(image).toBeVisible();
  await page.locator(".node-image").click();
  await page.keyboard.press("Delete");
  await expect(image).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(image).toBeVisible();
});

test("multiple clipboard images with different heights do not overlap and rich SVG exports remain valid XML", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const data = new DataTransfer();
    for (const h of [20, 180]) {
      const c = document.createElement("canvas");
      c.width = 80;
      c.height = h;
      const blob = await new Promise<Blob>((r) =>
        c.toBlob((b) => r(b!), "image/png"),
      );
      data.items.add(new File([blob], h + ".png", { type: "image/png" }));
    }
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, clipboardData: data }),
    );
  });
  await expect(page.locator(".node-image")).toHaveCount(2);
  const boxes = await page.locator(".node-image").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }),
  );
  expect(boxes[1].top).toBeGreaterThan(boxes[0].bottom);
  const safe = await page.evaluate(async () => {
    const { richHtmlForSvg } = await import("/src/lib/rich-text.ts");
    const html = richHtmlForSvg(
      "<p>첫 줄<br>다음 줄</p><table><tr><td>셀</td></tr></table>",
    );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject width="200" height="100">${html}</foreignObject></svg>`;
    return !new DOMParser()
      .parseFromString(svg, "image/svg+xml")
      .querySelector("parsererror");
  });
  expect(safe).toBe(true);
});
