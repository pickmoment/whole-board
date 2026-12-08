import { editItemContent } from "./helpers/content-editor";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("asset picker has a distinct icon, searchable Unicode categories and bounded initial rendering", async ({
  page,
}) => {
  await page.goto("/#ai=true");
  const assets = page.getByRole("button", {
    name: "아이콘·이모지",
    exact: true,
  });
  expect(await assets.locator("svg").getAttribute("class")).not.toBe(
    await page
      .getByRole("button", { name: "AI 작성·수정" })
      .locator("svg")
      .getAttribute("class"),
  );
  await assets.click();
  await page.getByRole("tab", { name: "이모지", exact: true }).click();
  await expect(page.locator(".emoji-assets button")).toHaveCount(120);
  await page.getByRole("button", { name: /더 보기/ }).click();
  await expect(page.locator(".emoji-assets button")).toHaveCount(240);
  await page
    .getByRole("group", { name: "이모지 분류" })
    .getByRole("button", { name: "여행·장소", exact: true })
    .click();
  const search = page.getByRole("textbox", { name: "아이콘·이모지 검색" });
  for (const query of ["로켓", "rocket", "🚀"]) {
    await search.fill(query);
    await expect(
      page.getByRole("button", { name: "로켓 이모지 추가", exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole("button", { name: "로켓 이모지 추가", exact: true })
    .click();
  await expect(page.locator(".node-selected .visual-emoji")).toHaveText("🚀");
  await expect(page.locator(".node-selected .icon-caption")).toHaveCount(0);
  await search.fill("고양이");
  await expect(page.locator(".asset-empty")).toBeVisible();
  await page
    .getByRole("group", { name: "이모지 분류" })
    .getByRole("button", { name: "동물·자연", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "고양이 얼굴 이모지 추가", exact: true }),
  ).toBeVisible();
});

test("compound emoji remain intact through captions, copy, reload, sharing and SVG export", async ({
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
    .fill("개발자");
  await page
    .getByRole("button", { name: "기술 전문가 이모지 추가", exact: true })
    .click();
  const id = (await page.locator(".node-selected").getAttribute("id"))!;
  await expect(page.locator("#" + id + " .visual-emoji")).toHaveText("🧑‍💻");
  await page
    .locator(".library-panel")
    .getByRole("button", { name: "닫기", exact: true })
    .click();
  await page.locator("#" + id).click();
  await editItemContent(page, "개발 담당");
  await expect(page.locator("#" + id + " .icon-caption")).toHaveText(
    "개발 담당",
  );
  await page.locator("#" + id).click();
  await page.keyboard.press(`${mod}+c`);
  await page.keyboard.press(`${mod}+v`);
  await expect(page.locator(".visual-emoji")).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.filter((n: { emoji?: string }) => n.emoji === "🧑‍💻").length,
      ),
    )
    .toBe(2);
  await page.reload();
  await expect(page.locator(".visual-emoji")).toHaveCount(2);
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const { validDoc } = await import("/src/lib/board-document.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    const restored = await readShareHash(
      new URL(await createShareUrl(doc)).hash,
    );
    return validDoc(restored)
      ? restored.nodes.filter((n) => n.emoji).map((n) => [n.emoji, n.text])
      : null;
  });
  expect(shared).toEqual([
    ["🧑‍💻", "개발 담당"],
    ["🧑‍💻", "개발 담당"],
  ]);
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await pending;
  const svg = await readFile((await download.path())!, "utf8");
  expect(svg.match(/🧑‍💻/g)).toHaveLength(2);
  expect(svg).toContain("개발 담당");
  expect(svg).toContain("Apple Color Emoji");
});
