import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("technical catalog searches domain terms and categories without hiding empty-category controls", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "아이콘·이모지", exact: true })
    .click();
  await page.getByRole("tab", { name: "아이콘", exact: true }).click();
  const query = page.getByRole("textbox", { name: "아이콘·이모지 검색" });
  const category = page.getByRole("combobox", { name: "아이콘 분류" });
  for (const [word, label] of [
    ["redis", "캐시"],
    ["부하 분산", "로드 밸런서"],
    ["논리 곱", "AND 게이트"],
    ["integrator", "적분기"],
    ["swimlane", "스윔레인"],
  ]) {
    await query.fill(word);
    await expect(
      page.locator(".vector-assets").getByTitle(label, { exact: true }),
    ).toBeVisible();
  }
  await category.selectOption("회로·제어");
  await query.fill("server");
  await expect(page.locator(".asset-empty")).toBeVisible();
  await expect(category).toBeVisible();
  await category.selectOption("시스템·클라우드");
  await expect(
    page.locator(".vector-assets").getByTitle("서버", { exact: true }),
  ).toBeVisible();
});

test("engineering symbols retain strokes, scale, copy, save, share and export without decoration", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page
    .getByRole("button", { name: "아이콘·이모지", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "아이콘·이모지 검색" })
    .fill("resistor");
  await page
    .locator(".vector-assets")
    .getByTitle("저항", { exact: true })
    .click();
  const id = (await page.locator(".node-selected").getAttribute("id"))!;
  const node = page.locator("#" + id);
  await expect(
    node.getByRole("img", { name: "저항", exact: true }),
  ).toBeVisible();
  await expect(node.locator(".icon-ray,.icon-caption")).toHaveCount(0);
  await expect(node.locator(".technical-icon")).toHaveCSS(
    "border-width",
    "0px",
  );
  await page
    .locator(".library-panel")
    .getByRole("button", { name: "닫기", exact: true })
    .click();
  await node.click();
  await page.getByRole("spinbutton", { name: "아이콘 선 두께" }).fill("2.5");
  await page
    .locator(".inspector .color-palette")
    .getByTitle("#2563eb", { exact: true })
    .click();
  await expect(node.locator(".technical-icon svg")).toHaveAttribute(
    "stroke-width",
    "2.5",
  );
  await expect(node.locator(".technical-icon")).toHaveCSS(
    "color",
    "rgb(37, 99, 235)",
  );
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("200");
  await page.getByRole("spinbutton", { name: "높이", exact: true }).fill("200");
  await expect(node.locator(".technical-icon svg")).toHaveAttribute(
    "width",
    "168",
  );
  await node.click();
  await page.keyboard.press(`${mod}+c`);
  await page.keyboard.press(`${mod}+v`);
  await expect(page.locator(".technical-icon")).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.filter((n: { icon?: string }) => n.icon === "Resistor")
            .length,
      ),
    )
    .toBe(2);
  await page.reload();
  await expect(page.locator(".technical-icon")).toHaveCount(2);
  const restored = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (await readShareHash(
      new URL(await createShareUrl(doc)).hash,
    )) as typeof doc;
  });
  expect(
    restored.nodes.filter((n: { icon?: string }) => n.icon === "Resistor"),
  ).toHaveLength(2);
  expect(
    restored.nodes.find((n: { icon?: string }) => n.icon === "Resistor"),
  ).toMatchObject({ color: "#2563eb", strokeWidth: 2.5, w: 200, h: 200 });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const svg = await readFile((await (await pending).path())!, "utf8");
  expect(svg).toContain('color="#2563eb"');
  expect(svg).toContain('stroke-width="2.5"');
  expect(svg).toContain('width="168" height="168" viewBox="0 0 24 24"');
});
