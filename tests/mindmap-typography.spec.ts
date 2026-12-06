import { expect, test } from "@playwright/test";
import { layoutMindMap, parseMindMap } from "../src/lib/mindmap";

const text =
  "중심 주제\n  글꼴에 맞게 줄바꿈하는 긴 항목입니다\n    세부 내용\n  ABC WWW iii 0123456789";

test("mindmap layout accepts font measurements and keeps labels within their boxes", () => {
  const root = parseMindMap("가나다라마바사아\n  WWWWWWWWWWWWWWW");
  const narrow = layoutMindMap(root, {
    fontSize: 20,
    measureText: (label) => Array.from(label).length * 8,
  });
  const wide = layoutMindMap(root, {
    fontSize: 20,
    measureText: (label) => Array.from(label).length * 25,
  });
  expect(wide.boxes[0].lines.length).toBeGreaterThan(
    narrow.boxes[0].lines.length,
  );
  for (const box of wide.boxes) {
    for (const line of box.lines)
      expect(Array.from(line).length * 25).toBeLessThanOrEqual(box.w - 36);
    expect(box.lines.length * 20 * 1.375).toBeLessThan(box.h);
  }
});

test("mindmap fonts and sizes follow board defaults, item overrides, and editor previews", async ({
  page,
}) => {
  await page.addInitScript((text) => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "마인드맵 글꼴",
        font: "d2coding",
        fontSize: 24,
        edges: [],
        nodes: [
          {
            id: "map",
            type: "mindmap",
            text,
            x: 250,
            y: 140,
            w: 600,
            h: 300,
            color: "#e1ebdd",
          },
          {
            id: "custom",
            type: "mindmap",
            text: "별도 설정\n  내용",
            font: "lee-seoyun",
            fontSize: 18,
            x: 850,
            y: 400,
            w: 300,
            h: 150,
            color: "#e1ebdd",
          },
        ],
      }),
    );
  }, text);
  await page.goto("/");
  const labels = page.locator("#node-map [data-mindmap-node] > text");
  await expect(labels.first()).toHaveCSS("font-family", /D2Coding/);
  await expect(labels.first()).toHaveCSS("font-size", "24px");
  await expect(
    page.locator("#node-map [data-mindmap-order] text").first(),
  ).toHaveCSS("font-family", /D2Coding/);
  await expect(
    page.locator("#node-custom [data-mindmap-node] > text").first(),
  ).toHaveCSS("font-family", /LeeSeoyun/);
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "보드 기본 글꼴", exact: true })
    .selectOption("ridi-batang");
  await expect(labels.first()).toHaveCSS("font-family", /RIDIBatang/);
  await expect(
    page.locator("#node-custom [data-mindmap-node] > text").first(),
  ).toHaveCSS("font-family", /LeeSeoyun/);
  await page.locator("#node-map").click({ position: { x: 2, y: 2 } });
  await page
    .getByRole("combobox", { name: "항목 글꼴", exact: true })
    .selectOption("nanum-square-round");
  await page.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "글자", exact: true }).fill("32");
  await expect(labels.first()).toHaveCSS("font-family", /NanumSquareRound/);
  await expect(labels.first()).toHaveCSS("font-size", "32px");
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page
    .locator("#node-map [data-mindmap-node]")
    .evaluateAll((groups) =>
      groups.map((group) => {
        const box = (group.querySelector("rect") as SVGRectElement).getBBox();
        const text = (group.querySelector("text") as SVGTextElement).getBBox();
        return Math.max(
          box.x - text.x,
          text.x + text.width - box.x - box.width,
          box.y - text.y,
          text.y + text.height - box.y - box.height,
        );
      }),
    );
  expect(Math.max(...overflow)).toBeLessThanOrEqual(1);
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  const preview = page
    .locator(".edit-preview [data-mindmap-node] > text")
    .first();
  await expect(preview).toHaveCSS("font-family", /NanumSquareRound/);
  await expect(preview).toHaveCSS("font-size", "32px");
  await page.screenshot({
    path: "/tmp/whole-board-mindmap-font-preview.png",
    animations: "disabled",
  });
});

test("short-label boxes, padding and branch spacing grow between 12px and 16px", () => {
  const root = parseMindMap("Root\n  One\n  Two\n    Sub");
  const small = layoutMindMap(root, { fontSize: 12 });
  const large = layoutMindMap(root, { fontSize: 16 });
  for (let i = 0; i < small.boxes.length; i++) {
    expect(large.boxes[i].w).toBeGreaterThan(small.boxes[i].w);
    expect(large.boxes[i].h).toBeGreaterThan(small.boxes[i].h);
    expect(large.boxes[i].w / small.boxes[i].w).toBeCloseTo(16 / 12, 1);
    expect(large.boxes[i].h / small.boxes[i].h).toBeCloseTo(16 / 12, 1);
  }
  expect(large.boxes[1].x).toBeGreaterThan(small.boxes[1].x);
});
