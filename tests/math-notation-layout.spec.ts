import { expect, test, type Page } from "@playwright/test";
import { createWorksheetExample } from "../src/lib/math-worksheet-examples";
import { writeMathWorksheet } from "../src/lib/math-worksheet";

async function seed(page: Page, fontSize: number) {
  const sheet = createWorksheetExample("fractions");
  sheet.steps.push(
    {
      name: "nested_fraction",
      expression: "(1/3) / ((1/2) + (1/4))",
      note: "중첩된 분수",
    },
    {
      name: "radical_fraction",
      expression: "sqrt(2) / 3",
      note: "분자에 근호가 있는 분수",
    },
    {
      name: "fraction_matrix",
      expression:
        "[fraction(1,3), fraction(1,6); fraction(1,2), fraction(1,4)]",
      note: "분수가 있는 행렬",
    },
    {
      name: "wide_fraction",
      expression: Array(24).fill("(1/3)").join(" + "),
      note: "가로 스크롤이 필요한 긴 수식",
    },
  );
  await page.addInitScript(
    ({ text, fontSize }) => {
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "fractions",
          boards: [
            {
              id: "fractions",
              view: { x: 0, y: 20, zoom: 0.6 },
              doc: {
                title: "분수 높이 검사",
                fontSize,
                nodes: [
                  {
                    id: "fraction-card",
                    type: "math",
                    x: 160,
                    y: 50,
                    w: 520,
                    h: 2400,
                    text,
                    color: "#ffffff",
                  },
                ],
                edges: [],
              },
            },
          ],
        }),
      );
    },
    { text: writeMathWorksheet(sheet), fontSize },
  );
  await page.goto("/");
  await expect(
    page.locator("#node-fraction-card math mfrac").first(),
  ).toBeVisible();
  // Reserve scrollbar space even on hosts that normally use overlay scrollbars.
  await page.addStyleTag({
    content: ".math-notation::-webkit-scrollbar { width: 12px; height: 12px; }",
  });
}

async function assertFractionLayout(page: Page, selector: string) {
  const notation = page.locator(`${selector} .math-notation`);
  const metrics = await notation.evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      const math = element.querySelector("math")!;
      const children = [...math.querySelectorAll("mfrac,mn,msqrt,mtable")].map(
        (child) => child.getBoundingClientRect(),
      );
      return {
        source: math.getAttribute("aria-label"),
        verticalOverflow: element.scrollHeight - element.clientHeight,
        clippedTop: Math.max(
          0,
          box.top - Math.min(...children.map((c) => c.top)),
        ),
        clippedBottom: Math.max(
          0,
          Math.max(...children.map((c) => c.bottom)) - box.bottom,
        ),
      };
    }),
  );
  expect(
    metrics.filter((m) => m.verticalOverflow > 0),
    JSON.stringify(metrics),
  ).toEqual([]);
  expect(
    metrics.filter((m) => m.clippedTop > 1 || m.clippedBottom > 1),
    JSON.stringify(metrics),
  ).toEqual([]);
  const wide = notation.filter({
    has: page.locator('math[aria-label^="wide_fraction ="]'),
  });
  await expect(wide).toHaveCount(1);
  expect(await wide.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  );
  expect(
    await wide.evaluate((el) => {
      el.scrollLeft = 40;
      return el.scrollLeft;
    }),
  ).toBeGreaterThan(0);
}

for (const fontSize of [12, 16, 24])
  test(`fractions, radicals and matrices fit vertically at ${fontSize}px while wide formulas still scroll horizontally`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1800 });
    await seed(page, fontSize);
    await assertFractionLayout(page, "#node-fraction-card");
    if (fontSize === 16)
      await page.screenshot({
        path: "/tmp/whole-board-fraction-scrollbars-fixed.png",
        animations: "disabled",
      });
    await page.locator("#node-fraction-card h3").dblclick();
    const dialog = page.getByRole("dialog", {
      name: "수식과 그래프 편집",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.locator(".worksheet-live-preview math mfrac").first(),
    ).toBeVisible();
    await assertFractionLayout(page, ".worksheet-live-preview");
  });
