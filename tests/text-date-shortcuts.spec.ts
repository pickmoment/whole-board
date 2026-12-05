import { expect, test } from "@playwright/test";
import { currentTimeValue } from "../src/lib/current-time";
import { dateShortcut } from "../src/lib/text-date-shortcuts";

test.use({ timezoneId: "Asia/Seoul" });
const now = new Date("2026-12-05T05:06:07Z");

test("commands respect boundaries, escapes, device dates and clock changes", () => {
  expect(currentTimeValue("date", now, "Asia/Seoul")).toBe("2026-12-05");
  expect(currentTimeValue("datetime", now, "Asia/Seoul")).toBe(
    "2026-12-05 14:06:07",
  );
  expect(
    currentTimeValue("time", new Date("2026-12-04T15:06:07Z"), "Asia/Seoul"),
  ).toBe("00:06:07");
  expect(
    currentTimeValue(
      "date",
      new Date("2026-12-04T15:06:07Z"),
      "America/Los_Angeles",
    ),
  ).toBe("2026-12-04");
  expect(dateShortcut("날짜: !날짜 ", false, now)?.start).toBe(4);
  for (const value of [
    "!날짜날",
    "!시간부터",
    "!현재부터",
    "\\!날짜",
    "!!날짜",
    "\\!현재",
    "!내일",
    "!오늘",
    "!지금",
  ])
    expect(dateShortcut(value, true, now)).toBeNull();
  expect(dateShortcut("!날짜", false, now)).toBeNull();
});

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(now);
});

test("plain text expands at the caret on space, Enter and blur and saves the result", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-note").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "항목 내용", exact: true });
  await editor.fill("날짜 !날짜 뒤쪽");
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(6, 6),
  );
  await editor.press("Space");
  await expect(editor).toHaveValue("날짜 2026-12-05  뒤쪽");
  await editor.fill("!시간");
  await editor.press("Enter");
  await expect(editor).toHaveValue("14:06:07\n");
  await editor.fill("!오늘 !지금");
  await editor.press("Space");
  await expect(editor).toHaveValue("!오늘 !지금 ");
  await editor.fill("!현재");
  await editor.press("Space");
  await expect(editor).toHaveValue("2026-12-05 14:06:07 ");
  await editor.fill("!날짜");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-note")).toContainText("2026-12-05");
});

test("single line inputs and sheet navigation use commands without the removed menu or hotkeys", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  const title = page.getByRole("textbox", { name: "시트 제목", exact: true });
  await title.fill("기록 !날짜");
  await title.press("Tab");
  await expect(title).toHaveValue("기록 2026-12-05");
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  const first = node.getByRole("textbox", { name: "2행 1열", exact: true });
  await first.fill("!시간");
  await first.press("Enter");
  await expect(first).toHaveValue("14:06:07");
  await expect(
    node.getByRole("textbox", { name: "3행 1열", exact: true }),
  ).toBeFocused();
  await first.click({ button: "right" });
  await expect(
    page.getByRole("menuitem", { name: /현재 (날짜|시간)/ }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await first.fill("유지");
  await first.press("ControlOrMeta+Semicolon");
  await first.press("ControlOrMeta+Shift+Semicolon");
  await first.press("Enter");
  await expect(first).toHaveValue("유지");
});

test("Korean composition stays intact and expands only after a delimiter", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-note").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "항목 내용", exact: true });
  await editor.evaluate((el: HTMLTextAreaElement) => {
    el.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(el, "!날짜");
    el.setSelectionRange(3, 3);
    el.dispatchEvent(
      new InputEvent("input", { bubbles: true, isComposing: true }),
    );
    el.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "Enter",
        isComposing: true,
      }),
    );
  });
  await expect(editor).toHaveValue("!날짜");
  await editor.dispatchEvent("compositionend", { data: "짜" });
  await expect(editor).toHaveValue("!날짜");
  await editor.press("Space");
  await expect(editor).toHaveValue("2026-12-05 ");
  await editor.fill("!시간부터 ");
  await expect(editor).toHaveValue("!시간부터 ");
});

test("rich text keeps formatting when commands span inline nodes and saves on apply", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "서식",
        nodes: [
          {
            id: "rich",
            type: "text",
            x: 180,
            y: 150,
            w: 400,
            h: 240,
            text: "기록",
            richText: "<p><strong>기록</strong></p>",
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  await page.locator("#node-rich").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("textbox", {
    name: "서식 있는 텍스트 편집",
    exact: true,
  });
  await editor.evaluate((el) => {
    el.innerHTML = "<p><strong>기록 !날</strong><em>짜</em> 뒷말</p>";
    const range = document.createRange();
    range.setStart(el.querySelector("em")!.firstChild!, 1);
    range.collapse(true);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });
  await editor.press("Space");
  await expect(editor).toHaveText("기록 2026-12-05  뒷말");
  await expect(editor.locator("strong")).toContainText("기록");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-rich")).toContainText("2026-12-05");
  await expect(page.locator("#node-rich strong")).toContainText("기록");
});

test("tree editing commits the expanded value before Enter and blur handlers", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "트리",
        nodes: [
          {
            id: "tree",
            type: "text",
            variant: "tree",
            x: 180,
            y: 150,
            w: 360,
            h: 240,
            text: "주제\n  항목",
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  const tree = page.locator("#node-tree");
  await tree.getByRole("button", { name: "항목 편집", exact: true }).click();
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await editor.fill("!날짜");
  await editor.press("ControlOrMeta+Enter");
  await expect(
    tree.getByRole("button", { name: "2026-12-05 편집", exact: true }),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: "2026-12-05 편집", exact: true })
    .click();
  await editor.fill("!시간");
  await editor.blur();
  await expect(
    tree.getByRole("button", { name: "14:06:07 편집", exact: true }),
  ).toBeVisible();
});
