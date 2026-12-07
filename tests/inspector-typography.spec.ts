import { expect, test } from "@playwright/test";
import { DEFAULT_CHART } from "../src/lib/chart";
import { typographyControls } from "../src/lib/typography";

test("text capabilities cover all item types without exposing ineffective controls", () => {
  for (const type of ["pen", "path", "image", "embed", "canvas"] as const)
    expect(typographyControls({ type })).toBeNull();
  for (const type of [
    "text",
    "sticky",
    "rect",
    "ellipse",
    "diamond",
    "triangle",
    "arrow",
    "frame",
    "icon",
    "math",
    "graph",
    "chart",
    "mindmap",
    "mermaid",
  ] as const)
    expect(typographyControls({ type })).not.toBeNull();
  expect(typographyControls({ type: "mindmap" })?.lineHeight).toBe(false);
  expect(typographyControls({ type: "chart" }, true)?.horizontal).toBe(true);
  expect(typographyControls({ type: "icon" })?.vertical).toBe(false);
});

const cases = [
  { type: "text", target: ".node-text", line: true, initial: "12" },
  { type: "frame", target: ".frame-title", line: true, initial: "21.6" },
  {
    type: "frame",
    variant: "column",
    target: ".column-heading",
    line: true,
    initial: "12",
  },
  { type: "icon", target: ".icon-caption", line: false, initial: "9" },
  { type: "math", target: ".math-expression", line: true, initial: "12" },
  { type: "graph", target: ".graph-equation", line: true, initial: "12" },
  {
    type: "chart",
    table: true,
    target: ".data-sheet-view textarea",
    line: true,
    initial: "12",
  },
  {
    type: "chart",
    table: false,
    target: "svg.data-chart",
    line: false,
    initial: "12",
  },
] as const;
for (const example of cases) {
  test(`${example.type} ${"variant" in example ? example.variant : "table" in example ? example.table : ""} has consistent fields that change rendered text`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ example, sheet }) => {
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "속성창 정리",
            font: "d2coding",
            nodes: [
              {
                id: "item",
                type: example.type,
                autoFit: example.type === "math" ? "both" : undefined,
                variant: "variant" in example ? example.variant : undefined,
                x: 180,
                y: 180,
                w: 520,
                h: 310,
                color: "#e1ebdd",
                icon: "Lightbulb",
                text:
                  example.type === "chart"
                    ? JSON.stringify({
                        ...sheet,
                        type:
                          "table" in example && example.table ? "table" : "bar",
                      })
                    : example.type === "graph"
                      ? "sin(x)"
                      : example.type === "math"
                        ? "1 + 2"
                        : "Example text",
              },
            ],
            edges: [],
          }),
        );
      },
      { example, sheet: DEFAULT_CHART },
    );
    await page.goto("/");
    const node = page.locator("#node-item");
    await node.click({ position: { x: 2, y: 2 } });
    const section = page.getByRole("region", {
      name: "텍스트 설정",
      exact: true,
    });
    const font = section.getByRole("combobox", {
      name: "항목 글꼴",
      exact: true,
    });
    const size = section.getByRole("spinbutton", { name: "글자", exact: true });
    const line = section.getByLabel("항목 줄 간격", { exact: true });
    await expect(size).toHaveValue(example.initial);
    if (example.line) await expect(line).toBeEnabled();
    else await expect(line).toBeDisabled();
    await page
      .locator(".inspector")
      .evaluate((el) =>
        Promise.all(el.getAnimations().map((animation) => animation.finished)),
      );
    const boxes = await Promise.all([
      font.boundingBox(),
      size.boundingBox(),
      line.boundingBox(),
    ]);
    expect(boxes[1]!.y).toBeCloseTo(boxes[2]!.y, 0);
    expect(boxes[1]!.width).toBeCloseTo(boxes[2]!.width, 0);
    expect(boxes[0]!.x).toBeCloseTo(boxes[1]!.x, 0);
    expect(boxes[0]!.x + boxes[0]!.width).toBeCloseTo(
      boxes[2]!.x + boxes[2]!.width,
      0,
    );
    await size.fill("24");
    await size.press("Enter");
    const rendered = node.locator(example.target).first();
    if (example.type === "chart" && "table" in example && !example.table)
      await expect(rendered.locator(":scope > text").first()).toHaveAttribute(
        "font-size",
        "40",
      );
    else await expect(rendered).toHaveCSS("font-size", "24px");
    if (example.line) {
      await line.fill("2");
      await line.press("Enter");
      await expect(rendered).toHaveCSS("line-height", "48px");
    }
    await section
      .getByRole("button", { name: "보드 기본값 사용", exact: true })
      .click();
    await expect(size).toHaveValue(example.initial);
    if (example.type === "text") {
      const inspector = page.locator(".inspector");
      await inspector.screenshot({
        path: "/tmp/whole-board-inspector-typography.png",
        animations: "disabled",
      });
    }
  });
}

test("mindmap sizing modes are compact icons alongside size and rotation", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "마인드맵 속성",
        nodes: [
          {
            id: "map",
            type: "mindmap",
            x: 180,
            y: 180,
            w: 500,
            h: 300,
            text: "Root\n  Branch",
            color: "#e1ebdd",
            font: "d2coding",
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  await page.locator("#node-map").click({ position: { x: 2, y: 2 } });
  const geometry = page.locator(".inspector-geometry");
  const modes = geometry.getByRole("group", {
    name: "마인드맵 크기 조절 방식",
  });
  await expect(
    page.getByRole("combobox", { name: "마인드맵 크기 조절 방식" }),
  ).toHaveCount(0);
  await expect(
    modes.getByRole("button", { name: "영역에 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await modes.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await expect(
    modes.getByRole("button", { name: "내용에 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const groupBox = (await modes.boundingBox())!;
  const rotation = (await geometry
    .getByRole("button", { name: "회전 초기화", exact: true })
    .boundingBox())!;
  expect(groupBox.y).toBeCloseTo(rotation.y, 0);
  expect(groupBox.x + groupBox.width).toBeLessThan(rotation.x);
  await page.locator(".inspector").screenshot({
    path: "/tmp/whole-board-mindmap-inspector.png",
    animations: "disabled",
  });
});
