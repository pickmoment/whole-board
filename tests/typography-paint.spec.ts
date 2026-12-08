import { editItemContent } from "./helpers/content-editor";
import { expect, test } from "@playwright/test";
import { paintColor } from "../src/lib/colors";
import { WEB_FONTS } from "../src/lib/fonts";

test("paint alpha changes color without applying opacity to text", () => {
  expect(paintColor("#ffffff", 0.25)).toBe("rgba(255, 255, 255, 0.25)");
  expect(paintColor("#abc", 0)).toBe("rgba(170, 187, 204, 0)");
  expect(WEB_FONTS.length).toBeGreaterThanOrEqual(16);
});

test("board typography defaults to IBM Gothic, 12px and 1.5 line spacing", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({ title: "글자 설정", nodes: [], edges: [] }),
    ),
  );
  await page.goto("/");
  await page.getByTitle("보드 기본 글자 설정", { exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "보드 기본 글꼴" }),
  ).toHaveValue("plex-sans");
  await expect(
    page.getByRole("spinbutton", { name: "보드 기본 글자 크기" }),
  ).toHaveValue("12");
  await expect(
    page.getByRole("spinbutton", { name: "보드 기본 줄 간격" }),
  ).toHaveValue("1.5");
  await page.getByRole("button", { name: "텍스트", exact: true }).click();
  await page.locator(".canvas").click({ position: { x: 650, y: 700 } });
  const editor = page.locator("textarea.inline-editor");
  await editor.fill("기본 글자 설정");
  await editor.press("Control+Enter");
  const item = page.locator(".node-selected");
  await expect(item).toHaveCSS("font-family", '"IBM Plex Sans KR", sans-serif');
  await expect(item.locator(".node-text")).toHaveCSS("font-size", "12px");
  await expect(item.locator(".node-text")).toHaveCSS("line-height", "18px");
});

test("board typography is inherited, individual overrides persist, and reset restores defaults", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({ title: "글자 설정", nodes: [], edges: [] }),
    ),
  );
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
  await page
    .getByRole("button", { name: "아이콘·이모지", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "아이콘·이모지 검색" })
    .fill("아이디어");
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

test("single-weight fonts allow synthesized bold in board text and content previews", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "단일 굵기 글꼴",
        edges: [],
        nodes: ["gowun-dodum", "nanum-pen", "jua", "do-hyeon"].map(
          (font, i) => ({
            id: font,
            type: "text",
            font,
            text: "보통 글씨와 **굵은 글씨**",
            x: 240,
            y: 120 + i * 100,
            w: 420,
            h: 70,
            color: "#fff",
            fontSize: 22,
          }),
        ),
      }),
    ),
  );
  await page.goto("/");
  for (const font of ["gowun-dodum", "nanum-pen", "jua", "do-hyeon"]) {
    const bold = page.locator(`#node-${font} strong`);
    expect(
      await bold.evaluate((el) => Number(getComputedStyle(el).fontWeight)),
    ).toBeGreaterThanOrEqual(700);
    await expect(bold).toHaveCSS("font-synthesis-weight", "auto");
    await expect(bold).toHaveCSS("font-synthesis-style", "none");
  }
  await page.locator("#node-gowun-dodum").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  await expect(page.locator(".item-content-preview strong")).toHaveCSS(
    "font-synthesis-weight",
    "auto",
  );
});
