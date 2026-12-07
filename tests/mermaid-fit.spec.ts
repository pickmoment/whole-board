import { expect, test, type Page } from "@playwright/test";

const sources = [
  {
    name: "SVG flowchart",
    source: "flowchart LR\n A[Start] --> B[Finish]",
    label: ".nodeLabel",
  },
  {
    name: "HTML flowchart",
    source:
      "---\nconfig:\n  flowchart:\n    htmlLabels: true\n---\nflowchart LR\n A[Start] --> B[Finish]",
    label: ".nodeLabel",
  },
  {
    name: "sequence",
    source:
      "sequenceDiagram\n Alice->>Bob: Hello\n Note over Alice,Bob: Next step",
    label: "text.actor",
  },
];

async function seed(page: Page, source: string) {
  await page.addInitScript((source) => {
    if (localStorage.getItem("whole-board-workspace")) return;
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "diagram",
        boards: [
          {
            id: "diagram",
            view: { x: 100, y: 0, zoom: 0.75 },
            doc: {
              title: "Mermaid 맞춤",
              font: "d2coding",
              fontSize: 16,
              nodes: [
                {
                  id: "diagram",
                  type: "mermaid",
                  x: 240,
                  y: 220,
                  w: 600,
                  h: 340,
                  rotation: 17,
                  scale: 1.2,
                  text: source,
                  color: "#ffffff",
                },
              ],
              edges: [],
            },
          },
        ],
      }),
    );
  }, source);
  await page.goto("/");
  await page.locator("#node-diagram").click();
}

async function expectNaturalSize(page: Page) {
  await expect
    .poll(() =>
      page.locator("#node-diagram").evaluate((el) => {
        const svg = el.querySelector<SVGSVGElement>(".mermaid-content > svg");
        if (!svg) return null;
        const bounds = svg.viewBox.baseVal;
        const node = el as HTMLElement;
        return {
          w:
            Math.round(parseFloat(node.style.width)) -
            Math.ceil(bounds.width + 42),
          h:
            Math.round(parseFloat(node.style.height)) -
            Math.ceil(bounds.height + 36),
        };
      }),
    )
    .toEqual({ w: 0, h: 0 });
}

for (const example of sources) {
  test(`${example.name} supports area and content fit with actual font sizes and persistence`, async ({
    page,
  }) => {
    await seed(page, example.source);
    const node = page.locator("#node-diagram");
    const svg = node.locator(".mermaid-content > svg");
    const label = svg.locator(example.label).first();
    await expect(label).toBeVisible();
    const modes = page.getByRole("group", {
      name: "Mermaid 크기 조절 방식",
      exact: true,
    });
    const size = page.getByRole("spinbutton", { name: "글자", exact: true });
    const actualFont = () =>
      label.evaluate((el) => {
        const graphics =
          el instanceof SVGGraphicsElement
            ? el
            : (el.closest("foreignObject") as SVGGraphicsElement);
        const matrix = graphics.getScreenCTM()!;
        return (
          (parseFloat(getComputedStyle(el).fontSize) *
            Math.hypot(matrix.a, matrix.b)) /
          0.75
        );
      });
    await expect(size).toHaveAttribute("readonly", "");
    await expect
      .poll(async () =>
        Math.abs(Number(await size.inputValue()) - (await actualFont())),
      )
      .toBeLessThan(0.1);
    const before = Number(await size.inputValue());
    await page
      .getByRole("spinbutton", { name: "너비", exact: true })
      .fill("300");
    await expect
      .poll(async () => Number(await size.inputValue()))
      .toBeLessThan(before);
    await modes
      .getByRole("button", { name: "내용에 맞춤", exact: true })
      .click();
    await expectNaturalSize(page);
    await expect(size).not.toHaveAttribute("readonly", "");
    await size.fill("28.8");
    await size.press("Enter");
    await expect(label).toHaveCSS("font-size", "24px");
    await expectNaturalSize(page);
    await expect.poll(actualFont).toBeCloseTo(28.8, 0);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("whole-board-workspace")!).boards[0]
              .doc.nodes[0].autoFit,
        ),
      )
      .toBe("both");
    await page.reload();
    await expect(label).toBeVisible();
    await expectNaturalSize(page);
    await page.keyboard.press("0");
    await node.locator(".mermaid-content").click();
    await expect(
      modes.getByRole("button", { name: "내용에 맞춤", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });
}

test("content fit follows asynchronous source rendering and single-axis modes keep the other dimension", async ({
  page,
}) => {
  await seed(page, sources[0].source);
  const node = page.locator("#node-diagram");
  await expect(node.locator(".mermaid-content > svg")).toBeVisible();
  const modes = page.getByRole("group", {
    name: "Mermaid 크기 조절 방식",
    exact: true,
  });
  await modes.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await expectNaturalSize(page);
  const before = await node.boundingBox();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Mermaid 편집",
    exact: true,
  });
  await dialog
    .getByRole("textbox", { name: "Mermaid 코드", exact: true })
    .fill("flowchart TB\n A[Start] --> B[Middle]\n B --> C[Finish]");
  await dialog.getByRole("button", { name: "적용", exact: true }).click();
  await expect(node.locator(".nodeLabel")).toHaveCount(3);
  await expectNaturalSize(page);
  expect((await node.boundingBox())!.height).toBeGreaterThan(before!.height);
  await modes.getByRole("button", { name: "영역에 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("450");
  await modes.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "너비", exact: true }),
  ).toHaveValue("450");
  await expect(node).toHaveAttribute("data-auto-fit", "height");
  await page.getByRole("spinbutton", { name: "높이", exact: true }).fill("240");
  await modes.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "높이", exact: true }),
  ).toHaveValue("240");
  await expect(node).toHaveAttribute("data-auto-fit", "width");
});

test("content fit can be chosen before an invalid diagram is corrected", async ({
  page,
}) => {
  await seed(page, "flowchart LR\n A[");
  const node = page.locator("#node-diagram");
  await expect(node.locator(".error-text")).toBeVisible();
  await page.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await expect(node).toHaveAttribute("data-auto-fit", "both");
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Mermaid 편집",
    exact: true,
  });
  await dialog
    .getByRole("textbox", { name: "Mermaid 코드", exact: true })
    .fill(sources[0].source);
  await dialog.getByRole("button", { name: "적용", exact: true }).click();
  await expect(node.locator(".mermaid-content > svg")).toBeVisible();
  await expectNaturalSize(page);
});
