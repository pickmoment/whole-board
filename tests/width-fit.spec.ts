import { waitForTextFonts } from "./helpers/fonts";
import { editItemContent } from "./helpers/content-editor";
import { expect, test } from "@playwright/test";

test("fitting both dimensions keeps long Markdown lines wider than 640px", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "가로·높이 제한 회귀 검사",
        nodes: [
          {
            id: "fit",
            type: "text",
            x: 230,
            y: 180,
            w: 320,
            h: 672,
            text:
              "### 긴 문서\n\n- " +
              "긴 문장의 내용과 링크를 유지합니다. ".repeat(8) +
              "\n- 두 번째 항목",
            color: "#ffffff",
            fontSize: 14,
            lineHeight: 1.5,
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
  await waitForTextFonts(page.locator("#node-fit .markdown-body"));
  await page.locator("#node-fit").click();
  await page
    .getByRole("button", { name: "가로·높이 맞춤", exact: true })
    .click();
  const metrics = await page.locator("#node-fit").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const content = el.querySelector(".markdown-body")!;
    return {
      width: (el as HTMLElement).offsetWidth,
      bottomInset: box.bottom - content.getBoundingClientRect().bottom,
      rows: Array.from(content.querySelectorAll("li")).map((li) => ({
        height: li.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(li).lineHeight),
      })),
    };
  });
  expect(metrics.width).toBeGreaterThan(640);
  expect(metrics.bottomInset).toBeGreaterThanOrEqual(8);
  expect(metrics.bottomInset).toBeLessThan(16);
  metrics.rows.forEach((row) =>
    expect(row.height).toBeLessThanOrEqual(row.lineHeight + 1),
  );
});

for (const type of ["text", "rect", "sticky", "ellipse", "diamond"]) {
  test(`${type} width fitting hugs the text at fixed height`, async ({
    page,
  }) => {
    await page.addInitScript((type) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "가로 측정 회귀 검사",
          nodes: [
            {
              id: "fit",
              type,
              x: 260,
              y: 220,
              w: 440,
              h: 50,
              rotation: 0,
              text: "가로 맞춤 확인",
              color: "#e1ebdd",
              fontSize: 16,
              lineHeight: 1.4,
            },
          ],
          edges: [],
        }),
      );
    }, type);
    await page.goto("/");
    await waitForTextFonts(page.locator("#node-fit .markdown-body"));
    await page.locator("#node-fit").click();
    await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
    const metrics = await page.locator("#node-fit").evaluate((el) => {
      const box = el.getBoundingClientRect(),
        range = document.createRange();
      range.selectNodeContents(el.querySelector(".markdown-body p")!);
      const text = range.getBoundingClientRect();
      return {
        w: box.width,
        h: box.height,
        textW: text.width,
        left: text.left - box.left,
        right: box.right - text.right,
        x: Math.max(
          Math.abs(text.left - (box.left + box.width / 2)),
          Math.abs(text.right - (box.left + box.width / 2)),
        ),
        y: Math.max(
          Math.abs(text.top - (box.top + box.height / 2)),
          Math.abs(text.bottom - (box.top + box.height / 2)),
        ),
      };
    });
    expect(metrics.h).toBeCloseTo(50);
    if (type === "ellipse")
      expect(
        ((2 * metrics.x) / metrics.w) ** 2 + ((2 * metrics.y) / metrics.h) ** 2,
      ).toBeLessThanOrEqual(1);
    else if (type === "diamond")
      expect(
        (2 * metrics.x) / metrics.w + (2 * metrics.y) / metrics.h,
      ).toBeLessThanOrEqual(1);
    else {
      expect(metrics.left).toBeGreaterThanOrEqual(7);
      expect(metrics.right).toBeGreaterThanOrEqual(7);
      expect(metrics.w - metrics.textW).toBeLessThan(24);
    }
  });
}

test("width fit preserves one line across fonts, inline formatting and intrinsic scaling", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "한 줄 회귀",
        nodes: [
          {
            id: "fit",
            type: "text",
            x: 200,
            y: 180,
            w: 440,
            h: 180,
            scale: 1.3,
            text: "첫 문장",
            color: "#ffffff",
            fontSize: 21,
            lineHeight: 1.4,
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  await page.locator("#node-fit").click();
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  const errors: unknown[] = [];
  for (const type of ["text", "rect", "sticky"]) {
    await page.getByRole("combobox", { name: "요소 종류" }).selectOption(type);
    for (const font of ["noto-sans", "noto-serif", "plex-mono"]) {
      await page
        .getByRole("combobox", { name: "항목 글꼴" })
        .selectOption(font);
      await waitForTextFonts(page.locator("#node-fit .markdown-body"));
      for (const text of [
        "가로 맞춤을 누르면 한 줄이 아래로 내려갑니다.",
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789",
        "**굵은 글씨**와 *기울임*이 섞인 한 줄",
        "`inline code` 와 [링크](https://example.com) 문장",
        "😃 생각과 도구 🚀 emoji width",
      ]) {
        await editItemContent(page, text);
        const state = await page
          .locator("#node-fit .markdown-body p")
          .evaluate((el) => ({
            height: (el as HTMLElement).offsetHeight,
            line: parseFloat(getComputedStyle(el).lineHeight),
            width: (el as HTMLElement).offsetWidth,
          }));
        if (state.height > state.line + 2)
          errors.push({ type, font, text, ...state });
      }
    }
  }
  expect(errors).toEqual([]);
});

test("width fit preserves explicit line breaks while rich text and table cells stay unwrapped", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "직접 줄바꿈과 서식",
        nodes: [
          {
            id: "plain",
            type: "text",
            x: 230,
            y: 180,
            w: 200,
            h: 140,
            text: "첫 번째 줄은 여기까지입니다.\n두 번째 줄은 직접 입력한 줄바꿈입니다.",
            color: "#ffffff",
            fontSize: 18,
            lineHeight: 1.4,
          },
          {
            id: "rich",
            type: "text",
            x: 230,
            y: 420,
            w: 200,
            h: 180,
            text: "서식 텍스트",
            color: "#ffffff",
            richText:
              '<div style="font-size:24px;line-height:1.4"><p><strong>굵은 글씨</strong>가 섞인 한 줄을 유지합니다.</p><table><tr><td>길이가 긴 첫 번째 셀</td><td>두 번째 셀의 문장도 한 줄</td></tr></table></div>',
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
  await waitForTextFonts(page.locator("#node-plain .markdown-body"));
  await page.locator("#node-plain").click();
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect(page.locator("#node-plain .markdown-body br")).toHaveCount(1);
  const lines = await page
    .locator("#node-plain .markdown-body p")
    .evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return [
        ...new Set(
          Array.from(r.getClientRects())
            .filter((b) => b.width > 0)
            .map((b) => Math.round(b.top)),
        ),
      ].length;
    });
  expect(lines).toBe(2);
  await page.locator("#node-rich").click();
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  const sizes = await page
    .locator("#node-rich .rich-text-content")
    .evaluate((el) => ({
      client: el.clientWidth,
      scroll: el.scrollWidth,
      rows: Array.from(el.querySelectorAll("p,td")).map((block) => {
        const s = getComputedStyle(block);
        return {
          h: (block as HTMLElement).offsetHeight,
          expected:
            parseFloat(s.lineHeight) +
            parseFloat(s.paddingTop) +
            parseFloat(s.paddingBottom) +
            parseFloat(s.borderTopWidth || "0") +
            parseFloat(s.borderBottomWidth || "0"),
        };
      }),
    }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.client + 1);
  sizes.rows.forEach((row) =>
    expect(row.h).toBeLessThanOrEqual(row.expected + 2),
  );
});
