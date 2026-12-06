import { expect, test, type Page } from "@playwright/test";

const text =
  "중심 주제\n  첫 가지\n    상세 내용\n  두 번째 가지\n    실행 계획";

async function seed(page: Page, scale = 1) {
  await page.addInitScript(
    ({ text, scale }) => {
      if (localStorage.getItem("whole-board-workspace")) return;
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "fit",
          boards: [
            {
              id: "fit",
              view: { x: 250, y: 0, zoom: 0.6 },
              doc: {
                title: "마인드맵 맞춤",
                edges: [],
                nodes: [
                  {
                    id: "map",
                    type: "mindmap",
                    x: 300,
                    y: 300,
                    w: 500,
                    h: 400,
                    text,
                    scale,
                    color: "#e1ebdd",
                  },
                ],
              },
            },
          ],
        }),
      );
    },
    { text, scale },
  );
  await page.goto("/");
  await page.locator("#node-map").click({ position: { x: 2, y: 2 } });
}

const size = (page: Page) =>
  page.locator("#node-map").evaluate((el) => {
    const node = el as HTMLElement;
    return {
      w: parseFloat(node.style.width),
      h: parseFloat(node.style.height),
    };
  });
const natural = (page: Page) =>
  page.locator("#node-map svg").evaluate((svg) => {
    const bounds = (svg as SVGSVGElement).viewBox.baseVal;
    return {
      w: Math.ceil(bounds.width + 14),
      h: Math.ceil(bounds.height + 14),
    };
  });
const expectFitted = async (page: Page) => {
  await expect
    .poll(async () => {
      const actual = await size(page),
        expected = await natural(page);
      return { w: actual.w - expected.w, h: actual.h - expected.h };
    })
    .toEqual({ w: 0, h: 0 });
};

test("mindmap both fit follows content at natural size and preserves scale on reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seed(page, 1.5);
  await page.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  await expectFitted(page);
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "원문 편집", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "마인드맵 트리 메모 편집",
    exact: true,
  });
  const expanded = text + "\n  추가한 가지\n    하위 가지\n      더 깊은 내용";
  await editor.fill(expanded);
  await expectFitted(page);
  await editor.fill("제목만");
  await expectFitted(page);
  await editor.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const workspace = JSON.parse(
          localStorage.getItem("whole-board-workspace") || "{}",
        );
        return workspace.boards?.[0]?.doc.nodes[0]?.text;
      }),
    )
    .toBe("제목만");
  await page.reload();
  await expectFitted(page);
  expect(errors).toEqual([]);
});

test("single-axis mindmap fitting keeps the opposite dimension and removes SVG letterboxing", async ({
  page,
}) => {
  await seed(page);
  const before = await size(page);
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  const bounds = await natural(page);
  await expect
    .poll(async () => (await size(page)).h)
    .toBe(
      Math.ceil(((before.w - 14) * (bounds.h - 14)) / (bounds.w - 14) + 14),
    );
  expect((await size(page)).w).toBe(before.w);
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "높이", exact: true }).fill("240");
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await size(page)).w)
    .toBe(Math.ceil(((240 - 14) * (bounds.w - 14)) / (bounds.h - 14) + 14));
  expect((await size(page)).h).toBe(240);
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("450");
  expect((await size(page)).w).toBe(450);
  await expect(page.locator("#node-map")).not.toHaveAttribute("data-auto-fit");
});

test("explicit sizing modes preserve actual font size or fit the fixed area and persist", async ({
  page,
}) => {
  await seed(page, 1.5);
  const modes = page.getByRole("group", {
    name: "마인드맵 크기 조절 방식",
    exact: true,
  });
  const areaMode = modes.getByRole("button", {
    name: "영역에 맞춤",
    exact: true,
  });
  const contentMode = modes.getByRole("button", {
    name: "내용에 맞춤",
    exact: true,
  });
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  const original = await size(page);
  await expect(areaMode).toHaveAttribute("aria-pressed", "true");
  await expect(font).toHaveAttribute("readonly", "");
  await contentMode.click();
  await font.fill("36");
  await font.press("Enter");
  await expect(
    page.locator("#node-map [data-mindmap-node] > text").first(),
  ).toHaveAttribute("font-size", "24");
  expect(await size(page)).not.toEqual(original);
  await expectFitted(page);
  const renderedFontSize = () =>
    page
      .locator("#node-map [data-mindmap-node] > text")
      .first()
      .evaluate((el) => {
        const matrix = (el as SVGTextElement).getScreenCTM()!;
        return (
          parseFloat(getComputedStyle(el).fontSize) *
          Math.hypot(matrix.a, matrix.b)
        );
      });
  // The board is zoomed to 60%; the font control already includes item scale.
  await expect.poll(renderedFontSize).toBeCloseTo(36 * 0.6, 0);
  const beforeGrowth = await size(page);
  await font.fill("54");
  await font.press("Enter");
  await expectFitted(page);
  await expect.poll(renderedFontSize).toBeCloseTo(54 * 0.6, 0);
  expect((await size(page)).w).toBeGreaterThan(beforeGrowth.w);
  const contentSize = await size(page);
  await areaMode.click();
  await expect(font).toHaveAttribute("readonly", "");
  expect(await size(page)).toEqual(contentSize);
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("320");
  await expect
    .poll(async () => Number(await font.inputValue()))
    .toBeLessThan(54);
  await expect
    .poll(async () =>
      Math.abs(
        Number(await font.inputValue()) - (await renderedFontSize()) / 0.6,
      ),
    )
    .toBeLessThan(0.1);
  await contentMode.click();
  await expectFitted(page);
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
  await expectFitted(page);
  await page.keyboard.press("0");
  await page.locator("#node-map [data-mindmap-node]").first().click();
  await expect(contentMode).toHaveAttribute("aria-pressed", "true");
});

test("area-fit font readout follows viewport resizing while focused and ignores board zoom", async ({
  page,
}) => {
  await seed(page, 1.5);
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  const effective = () =>
    page
      .locator("#node-map [data-mindmap-node] > text")
      .first()
      .evaluate((el) => {
        const matrix = (el as SVGTextElement).getScreenCTM()!;
        return (
          (parseFloat(getComputedStyle(el).fontSize) *
            Math.hypot(matrix.a, matrix.b)) /
          0.6
        );
      });
  await expect
    .poll(async () =>
      Math.abs(Number(await font.inputValue()) - (await effective())),
    )
    .toBeLessThan(0.1);
  const before = Number(await font.inputValue());
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("250");
  await expect
    .poll(async () => Number(await font.inputValue()))
    .toBeLessThan(before);
  // Keep focus in the read-only field while the SVG viewport changes.
  await font.focus();
  const smaller = Number(await font.inputValue());
  await page.locator("#node-map").evaluate((el) => {
    (el as HTMLElement).style.width = "100px";
  });
  await expect
    .poll(async () => Number(await font.inputValue()))
    .toBeLessThan(smaller);
  await expect
    .poll(async () =>
      Math.abs(Number(await font.inputValue()) - (await effective())),
    )
    .toBeLessThan(0.1);
});

test("content-fit boxes visibly grow from 12px to 16px", async ({ page }) => {
  await seed(page);
  await page.getByRole("button", { name: "내용에 맞춤", exact: true }).click();
  const font = page.getByRole("spinbutton", { name: "글자", exact: true });
  const box = page.locator("#node-map [data-mindmap-node] > rect").first();
  await font.fill("12");
  await font.press("Enter");
  await expectFitted(page);
  const small = (await box.boundingBox())!;
  await page
    .locator("#node-map")
    .screenshot({
      path: "/tmp/whole-board-mindmap-12px.png",
      animations: "disabled",
    });
  await font.fill("16");
  await font.press("Enter");
  await expectFitted(page);
  const large = (await box.boundingBox())!;
  expect(large.width / small.width).toBeGreaterThan(1.25);
  expect(large.height / small.height).toBeGreaterThan(1.25);
  await page
    .locator("#node-map")
    .screenshot({
      path: "/tmp/whole-board-mindmap-16px.png",
      animations: "disabled",
    });
});
