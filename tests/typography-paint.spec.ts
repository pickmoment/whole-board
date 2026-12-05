import { editItemContent } from "./helpers/content-editor";
import { expect, test } from "@playwright/test";
import { paintColor } from "../src/lib/colors";
import { WEB_FONTS } from "../src/lib/fonts";

test("paint alpha changes color without applying opacity to text", () => {
  expect(paintColor("#ffffff", 0.25)).toBe("rgba(255, 255, 255, 0.25)");
  expect(paintColor("#abc", 0)).toBe("rgba(170, 187, 204, 0)");
  expect(WEB_FONTS.length).toBeGreaterThanOrEqual(16);
});

test("board typography is inherited, individual overrides persist, and reset restores defaults", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "보드 기본 글꼴" })
    .selectOption("pretendard");
  await page
    .getByRole("spinbutton", { name: "보드 기본 글자 크기" })
    .fill("22");
  await page.getByRole("spinbutton", { name: "보드 기본 줄 간격" }).fill("1.4");
  await page.getByRole("button", { name: "텍스트", exact: true }).click();
  await page.locator(".canvas").click({ position: { x: 650, y: 700 } });
  await page.locator("textarea.inline-editor").fill("글꼴을 고르는 메모");
  await page.locator("textarea.inline-editor").press("Control+Enter");
  const item = page.locator(".node-selected"),
    id = (await item.getAttribute("id"))!;
  await expect(item.locator(".node-text")).toHaveCSS("font-size", "22px");
  await expect(item.locator(".node-text")).toHaveCSS("line-height", "30.8px");
  await page
    .getByRole("combobox", { name: "항목 글꼴" })
    .selectOption("gowun-dodum");
  await page.getByRole("spinbutton", { name: "글자", exact: true }).fill("28");
  await page.getByRole("spinbutton", { name: "항목 줄 간격" }).fill("1.6");
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "보드 기본 글꼴" })
    .selectOption("suit");
  await page
    .getByRole("spinbutton", { name: "보드 기본 글자 크기" })
    .fill("18");
  await page.getByRole("spinbutton", { name: "보드 기본 줄 간격" }).fill("1.2");
  await page.locator("#" + id).click();
  await expect(page.locator("#" + id + " .node-text")).toHaveCSS(
    "font-size",
    "28px",
  );
  await expect(page.locator("#" + id + " .node-text")).toHaveCSS(
    "line-height",
    "44.8px",
  );
  expect(
    await page.locator("#" + id).evaluate((el) => el.style.fontFamily),
  ).toContain("Gowun Dodum");
  await page
    .getByRole("button", { name: "보드 기본값 사용", exact: true })
    .click();
  await expect(page.locator("#" + id + " .node-text")).toHaveCSS(
    "font-size",
    "18px",
  );
  await expect(page.locator("#" + id + " .node-text")).toHaveCSS(
    "line-height",
    "21.6px",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.font,
      ),
    )
    .toBe("suit");
  await page.reload();
  await expect(page.locator("#" + id + " .node-text")).toHaveCSS(
    "font-size",
    "18px",
  );
  expect(
    await page.locator("#" + id).evaluate((el) => el.style.fontFamily),
  ).toContain("SUIT");
});

test("opacity changes only the fill and supports undo and save", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  const slider = page.getByRole("slider", { name: "색상 불투명도" });
  await slider.focus();
  await slider.press("Home");
  await expect(page.locator("#node-step1")).toHaveCSS(
    "background-color",
    "rgba(255, 255, 255, 0)",
  );
  await expect(page.locator("#node-step1")).toHaveCSS("opacity", "1");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "step1")?.opacity,
      ),
    )
    .toBe(0);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator("#node-step1")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
});

test("new vector assets have no default caption but accept an optional one", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("벡터 에셋", { exact: true }).click();
  await page.getByRole("textbox", { name: "에셋 검색" }).fill("아이디어");
  await page
    .locator(".asset-grid")
    .getByTitle("아이디어", { exact: true })
    .click();
  await expect(page.locator(".node-selected .icon-caption")).toHaveCount(0);
  await page
    .locator(".library-panel")
    .getByRole("button", { name: "닫기", exact: true })
    .click();
  await page.locator(".node-selected").click();
  await editItemContent(page, "직접 쓴 캡션");
  await expect(page.locator(".node-selected .icon-caption")).toHaveText(
    "직접 쓴 캡션",
  );
});
