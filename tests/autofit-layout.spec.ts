import { waitForTextFonts } from "./helpers/fonts";
import { editItemContent } from "./helpers/content-editor";
import { expect, test } from "@playwright/test";
async function saved(page: any) {
  return page.evaluate(() =>
    JSON.parse(
      localStorage.getItem("thoughtspace-board") || "null",
    )?.nodes.find((n: { id: string }) => n.id === "note"),
  );
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("autofit-seed")) return;
    sessionStorage.setItem("autofit-seed", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "맞춤 테스트",
        nodes: [
          {
            id: "note",
            type: "text",
            x: 230,
            y: 180,
            w: 260,
            h: 180,
            text: "짧은 메모",
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    );
  });
  await page.goto("/");
  await waitForTextFonts(page.locator("#node-note .markdown-body"));
  await page.locator("#node-note").click();
});
test("continuous content fitting follows text changes and manual size changes disable it", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "가로·높이 맞춤", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "가로·높이 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const before = await page.locator("#node-note").boundingBox();
  await editItemContent(
    page,
    "내용이 길어지면 자동으로 넓어지는 메모입니다\n두 번째 줄입니다\n세 번째 줄입니다",
  );
  await expect
    .poll(async () => (await page.locator("#node-note").boundingBox())!.height)
    .toBeGreaterThan(before!.height + 15);
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("410");
  await expect(
    page
      .getByRole("group", { name: "내용 자동 맞춤" })
      .locator('[aria-pressed="true"]'),
  ).toHaveCount(0);
  const manual = await page.locator("#node-note").boundingBox();
  await editItemContent(page, "짧게");
  await expect
    .poll(async () => (await page.locator("#node-note").boundingBox())!.width)
    .toBeCloseTo(manual!.width, 0);
});
test("fixed-width content fit grows downwards and persists its mode", async ({
  page,
}) => {
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  const before = (await page.locator("#node-note").boundingBox())!;
  await editItemContent(
    page,
    Array.from(
      { length: 8 },
      (_, i) => `${i + 1}. 고정된 폭에서 아래쪽으로 확장할 내용`,
    ).join("\n"),
  );
  await expect
    .poll(async () => (await page.locator("#node-note").boundingBox())!.height)
    .toBeGreaterThan(before.height + 80);
  const after = (await page.locator("#node-note").boundingBox())!;
  expect(after.width).toBeCloseTo(before.width);
  expect(after.y).toBeCloseTo(before.y);
  await expect.poll(async () => (await saved(page))?.autoFit).toBe("height");
  await page.reload();
  await page.locator("#node-note").click();
  await expect(
    page.getByRole("button", { name: "높이 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("vertical alignment controls position text and the compact inspector uses both columns", async ({
  page,
}) => {
  await page.getByRole("button", { name: "위쪽 정렬", exact: true }).click();
  const top = (await page.locator("#node-note .markdown-body").boundingBox())!
    .y;
  await page.getByRole("button", { name: "아래쪽 정렬", exact: true }).click();
  const bottom = (await page
    .locator("#node-note .markdown-body")
    .boundingBox())!.y;
  expect(bottom - top).toBeGreaterThan(100);
  const inspector = (await page.locator(".inspector").boundingBox())!;
  expect(inspector.width).toBeGreaterThan(260);
  await page.screenshot({ path: "/tmp/whole-board-compact-inspector.png" });
  expect(inspector.height).toBeLessThan(520);
  const size = (await page
    .getByRole("spinbutton", { name: "글자", exact: true })
    .boundingBox())!;
  const line = (await page
    .getByRole("spinbutton", { name: "항목 줄 간격", exact: true })
    .boundingBox())!;
  expect(size.y).toBeCloseTo(line.y, 0);
  expect(line.x).toBeGreaterThan(size.x);
  await page.screenshot({ path: "/tmp/whole-board-compact-inspector.png" });
  await expect
    .poll(async () => (await saved(page))?.verticalAlign)
    .toBe("bottom");
  await page.reload();
  await page.locator("#node-note").click();
  await expect(
    page.getByRole("button", { name: "아래쪽 정렬", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = (await page.locator(".inspector").boundingBox())!;
  expect(mobile.x).toBeGreaterThanOrEqual(0);
  expect(mobile.x + mobile.width).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "/tmp/whole-board-compact-inspector-mobile.png",
  });
});

test("width fit keeps height and position, persists and toggles off without resizing", async ({
  page,
}) => {
  const group = page.getByRole("group", { name: "내용 자동 맞춤" });
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
  const before = (await page.locator("#node-note").boundingBox())!;
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await editItemContent(
    page,
    "가로로 길어지는 메모입니다. 높이는 유지하면서 내용을 한 줄에 표시합니다.",
  );
  await expect
    .poll(async () => (await page.locator("#node-note").boundingBox())!.width)
    .toBeGreaterThan(before.width + 30);
  // New characters can load another web-font subset and trigger a final fit.
  // Wait for the edited content and its current on-screen width to be saved.
  await waitForTextFonts(page.locator("#node-note .markdown-body"));
  await expect
    .poll(async () => {
      const node = await saved(page);
      const box = await page.locator("#node-note").boundingBox();
      return {
        text: node?.text,
        autoFit: node?.autoFit,
        widthMatches: node?.w === box?.width,
      };
    })
    .toEqual({
      text: "가로로 길어지는 메모입니다. 높이는 유지하면서 내용을 한 줄에 표시합니다.",
      autoFit: "width",
      widthMatches: true,
    });
  const after = (await page.locator("#node-note").boundingBox())!;
  expect(after.height).toBeCloseTo(before.height);
  expect(after.x).toBeCloseTo(before.x);
  expect(after.y).toBeCloseTo(before.y);
  await page.reload();
  await page.locator("#node-note").click();
  await expect(
    page.getByRole("button", { name: "가로 맞춤", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
  await editItemContent(page, "짧게");
  await expect.poll(async () => (await saved(page))?.text).toBe("짧게");
  expect((await saved(page)).w).toBeCloseTo(after.width);
  expect((await saved(page)).autoFit).toBeUndefined();
});
