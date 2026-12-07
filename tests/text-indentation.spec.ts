import { expect, test, type Locator } from "@playwright/test";
import { indentText, newlineWithIndent } from "../src/lib/text-indentation";

test("indentation transforms preserve selections and untouched lines", () => {
  expect(indentText("abc", 1, 1)).toEqual({ text: "a  bc", start: 3, end: 3 });
  expect(indentText("abc", 1, 2)).toEqual({ text: "a  c", start: 3, end: 3 });
  expect(indentText("one\ntwo\nthree", 0, 8)).toEqual({
    text: "  one\n  two\nthree",
    start: 2,
    end: 12,
  });
  expect(indentText("  one\n\ttwo\nthree", 0, 11, true)).toEqual({
    text: "one\ntwo\nthree",
    start: 0,
    end: 8,
  });
  expect(indentText(" \n\ttext", 1, 4, true)).toEqual({
    text: "\ntext",
    start: 0,
    end: 2,
  });
  expect(indentText("\ntext", 0, 1)).toEqual({
    text: "  \ntext",
    start: 2,
    end: 3,
  });
  expect(indentText("text", 0, 4, true)).toEqual({
    text: "text",
    start: 0,
    end: 4,
  });
  expect(newlineWithIndent("\t  before after", 9, 10)).toEqual({
    text: "\t  before\n\t  after",
    start: 13,
    end: 13,
  });
  expect(newlineWithIndent("  ", 2, 2)).toEqual({
    text: "  \n  ",
    start: 5,
    end: 5,
  });
  expect(newlineWithIndent("\ntext", 0, 0)).toEqual({
    text: "\n\ntext",
    start: 1,
    end: 1,
  });
});

async function exercise(editor: Locator) {
  await editor.fill("one\ntwo\nthree");
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(0, 8),
  );
  await editor.press("Tab");
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue("  one\n  two\nthree");
  await expect
    .poll(() =>
      editor.evaluate((el: HTMLTextAreaElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    )
    .toEqual([2, 12]);
  await editor.press("Shift+Tab");
  await expect(editor).toHaveValue("one\ntwo\nthree");
  await editor.fill("\t  first tail");
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(8, 9),
  );
  await editor.press("Enter");
  await expect(editor).toHaveValue("\t  first\n\t  tail");
  await editor.pressSequentially("next");
  await expect(editor).toHaveValue("\t  first\n\t  nexttail");
  await editor.fill("text");
  await editor.press("End");
  await editor.press("Tab");
  await expect(editor).toHaveValue("text  ");
  await editor.press("ControlOrMeta+z");
  await expect(editor).toHaveValue("text");
  // IME confirmation and modified Enter must retain their existing meaning.
  await editor.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(editor).toHaveValue("text");
}

for (const surface of ["dialog", "inline", "code"] as const) {
  test(`${surface} editor supports indentation, auto-indent, caret placement and undo`, async ({
    page,
  }) => {
    await page.addInitScript(
      (surface) =>
        localStorage.setItem(
          "thoughtspace-board",
          JSON.stringify({
            title: "텍스트 편집",
            nodes: [
              {
                id: "edit",
                type: surface === "code" ? "canvas" : "text",
                x: 180,
                y: 180,
                w: 400,
                h: 240,
                color: "#fff",
                text: "Initial text",
              },
            ],
            edges: [],
          }),
        ),
      surface,
    );
    await page.goto("/");
    const node = page.locator("#node-edit");
    if (surface === "inline") {
      await node.dblclick();
      await exercise(
        page.getByRole("textbox", {
          name: "Markdown 텍스트 편집",
          exact: true,
        }),
      );
      await page.keyboard.press("Control+Enter");
      await expect(node).toContainText("text");
    } else {
      await node.click();
      await page
        .getByRole("button", {
          name: surface === "code" ? "JavaScript 코드 편집" : "내용 편집",
          exact: true,
        })
        .click();
      const editor = page.getByRole("textbox", {
        name: surface === "code" ? "JavaScript Canvas 코드" : "항목 내용",
        exact: true,
      });
      await exercise(editor);
      if (surface === "dialog") {
        await editor.press("Control+Enter");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(node).toContainText("text");
      }
    }
  });
}

test("rich text indents and outdents paragraphs and keeps indentation on Enter", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "서식 들여쓰기",
        nodes: [
          {
            id: "rich",
            type: "text",
            x: 180,
            y: 180,
            w: 400,
            h: 240,
            color: "#fff",
            text: "First\nSecond",
            richText: "<p>First</p><p><strong>Second</strong></p>",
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
  await editor.press("Tab");
  await expect(editor).toBeFocused();
  await expect(editor.locator("blockquote")).toContainText("Second");
  await editor.press("Shift+Tab");
  await expect(editor.locator("blockquote")).toHaveCount(0);
  await editor.press("Tab");
  await editor.press("Enter");
  await editor.pressSequentially("Third");
  await expect(editor.locator("blockquote")).toContainText("Third");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-rich blockquote")).toContainText("Third");
  await expect(page.locator("#node-rich strong").first()).toContainText(
    "Second",
  );
});

test("inline newlines scroll the caret into view at the end and in the middle", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "커서 스크롤",
        nodes: [
          {
            id: "edit",
            type: "text",
            x: 180,
            y: 180,
            w: 300,
            h: 100,
            text: "Text",
            color: "#fff",
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  await page.locator("#node-edit").dblclick();
  const editor = page.getByRole("textbox", {
    name: "Markdown 텍스트 편집",
    exact: true,
  });
  const lines = Array.from({ length: 40 }, (_, i) => `Line ${i}`).join("\n");
  await editor.fill(lines);
  await editor.evaluate((el: HTMLTextAreaElement) => {
    el.setSelectionRange(el.value.length, el.value.length);
    el.scrollTop = 0;
  });
  await editor.press("Enter");
  await expect
    .poll(() => editor.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await expect
    .poll(() =>
      editor.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight),
    )
    .toBeLessThan(3);
  await editor.fill(lines);
  await editor.evaluate((el: HTMLTextAreaElement) => {
    const at = el.value.indexOf("Line 20");
    el.setSelectionRange(at, at);
    el.scrollTop = 0;
  });
  await editor.press("Enter");
  await expect
    .poll(() => editor.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await editor.evaluate((el) => el.scrollTop)).toBeLessThan(
    await editor.evaluate((el) => el.scrollHeight - el.clientHeight - 50),
  );
  await editor.evaluate((el: HTMLTextAreaElement) => {
    el.setSelectionRange(0, 0);
    el.scrollTop = el.scrollHeight;
  });
  await editor.press("Enter");
  const lineHeight = await editor.evaluate((el) =>
    parseFloat(getComputedStyle(el).lineHeight),
  );
  await expect
    .poll(() => editor.evaluate((el) => el.scrollTop))
    .toBeLessThan(lineHeight * 2);
});
