import { expect, test, type Page } from "@playwright/test";

async function seed(page: Page) {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "다이어그램 글꼴",
        font: "d2coding",
        fontSize: 22,
        edges: [],
        nodes: [
          {
            id: "default",
            type: "mermaid",
            x: 250,
            y: 150,
            w: 500,
            h: 220,
            text: "---\nconfig:\n  flowchart:\n    htmlLabels: true\n---\nflowchart LR\n A[글꼴 확인] --> B[다이어그램]",
            color: "#fff",
          },
          {
            id: "override",
            type: "mermaid",
            x: 250,
            y: 450,
            w: 500,
            h: 220,
            font: "ridi-batang",
            fontSize: 28,
            text: "flowchart LR\n A[개별 글꼴] --> B[유지하기]",
            color: "#fff",
          },
        ],
      }),
    );
  });
  await page.goto("/");
}

test("HTML labels and SVG labels inherit board fonts, retain item overrides, and update editor previews", async ({
  page,
}) => {
  await seed(page);
  const html = page.locator("#node-default .nodeLabel").first();
  const svg = page.locator("#node-override svg");
  await expect(page.locator("#node-default foreignObject")).not.toHaveCount(0);
  await expect(html).toHaveCSS("font-family", /D2Coding/);
  await expect(html).toHaveCSS("font-size", "22px");
  await expect(svg).toHaveCSS("font-family", /RIDIBatang/);
  await expect(svg.locator("text").first()).toHaveCSS(
    "font-family",
    /RIDIBatang/,
  );
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "보드 기본 글꼴", exact: true })
    .selectOption("lee-seoyun");
  await expect(html).toHaveCSS("font-family", /LeeSeoyun/);
  await expect(svg).toHaveCSS("font-family", /RIDIBatang/);
  await page.locator("#node-default").click({ position: { x: 2, y: 2 } });
  await page
    .getByRole("combobox", { name: "항목 글꼴", exact: true })
    .selectOption("nanum-square-round");
  await expect(html).toHaveCSS("font-family", /NanumSquareRound/);
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const preview = page.locator(".code-item-rendered .nodeLabel").first();
  await expect(preview).toHaveCSS("font-family", /NanumSquareRound/);
  await expect(preview).toHaveCSS("font-size", "22px");
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await page
    .getByRole("button", { name: "보드 기본값 사용", exact: true })
    .click();
  await expect(html).toHaveCSS("font-family", /LeeSeoyun/);
  await page.screenshot({
    path: "/tmp/whole-board-mermaid-fonts.png",
    animations: "disabled",
  });
});

test("a web font stylesheet is loaded before measuring Mermaid boxes", async ({
  page,
}) => {
  let requests = 0;
  await page.route(
    "https://fonts.googleapis.com/css2?family=Poor+Story*",
    async (route) => {
      requests++;
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    },
  );
  await seed(page);
  await page.locator("#node-default").click({ position: { x: 2, y: 2 } });
  await page
    .getByRole("combobox", { name: "항목 글꼴", exact: true })
    .selectOption("poor-story");
  const node = page.locator("#node-default");
  await expect(node.locator(".nodeLabel").first()).toHaveCSS(
    "font-family",
    /Poor Story/,
  );
  expect(requests).toBe(1);
  const metrics = await node.evaluate((el) => {
    const label = el.querySelector(".nodeLabel")!;
    const box = label.closest("g.node")!.querySelector("rect")!;
    const font = [...document.fonts].filter((f) =>
      f.family.includes("Poor Story"),
    );
    return {
      textWidth: label.getBoundingClientRect().width,
      boxWidth: box.getBoundingClientRect().width,
      loaded:
        font.some((f) => f.status === "loaded") &&
        document.fonts.check('22px "Poor Story"', "글꼴 확인 다이어그램"),
    };
  });
  expect(metrics.loaded).toBe(true);
  expect(metrics.boxWidth).toBeGreaterThan(metrics.textWidth);
});
