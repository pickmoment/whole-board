import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function openTaskBoard(page: Page, text: string, type = "text") {
  await page.addInitScript(
    ({ text, type }) => {
      if (sessionStorage.getItem("task-board-seeded")) return;
      sessionStorage.setItem("task-board-seeded", "true");
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "체크리스트 검증",
          nodes: [
            {
              id: "tasks",
              type,
              x: 130,
              y: 110,
              w: 520,
              h: 500,
              text,
              color: "#f5e7a4",
              fontSize: 16,
            },
          ],
          edges: [],
        }),
      );
    },
    { text, type },
  );
  await page.goto("/");
  return page.locator("#node-tasks");
}
async function savedText(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
  );
}

test("preview tasks toggle both ways, save their source, and support undo/redo", async ({
  page,
}) => {
  const source = "- [ ] 아이디어 정리\n- [x] 자료 조사";
  const node = await openTaskBoard(page, source);
  const boxes = node.getByRole("checkbox");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.first()).toBeEnabled();
  await boxes.first().click();
  await expect(boxes.first()).toBeChecked();
  await boxes.last().click();
  await expect(boxes.last()).not.toBeChecked();
  const updated = "- [x] 아이디어 정리\n- [ ] 자료 조사";
  await expect.poll(() => savedText(page)).toBe(updated);
  await expect(page.locator("textarea.inline-editor")).toHaveCount(0);
  await expect(page.locator(".board-node")).toHaveCount(1);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(boxes.last()).toBeChecked();
  await page.getByTitle("다시 실행 (⌘⇧Z)").click();
  await expect(boxes.last()).not.toBeChecked();
  await expect.poll(() => savedText(page)).toBe(updated);
  await page.reload();
  await expect(
    page.locator("#node-tasks input[type=checkbox]").first(),
  ).toBeChecked();
  await expect(
    page.locator("#node-tasks input[type=checkbox]").last(),
  ).not.toBeChecked();
  await page.locator("#node-tasks").dblclick({ position: { x: 400, y: 30 } });
  await expect(page.locator("#node-tasks textarea")).toHaveValue(updated);
});

test("nested and numbered tasks use parsed positions and preserve code, Unicode and CRLF", async ({
  page,
}) => {
  const source =
    "메모 🎯\r\n\r\n```md\r\n- [ ] 코드 속 항목\r\n```\r\n\r\n- [ ] 첫 번째\r\n  - [X] 중첩 항목\r\n\r\n1. [ ] 번호 항목\r\n\r\n다른 글의 [ ] 문자는 그대로";
  const node = await openTaskBoard(page, source);
  const before = await node.getAttribute("style");
  const boxes = node.getByRole("checkbox");
  await expect(boxes).toHaveCount(3);
  await boxes.nth(1).click();
  await expect(boxes.nth(1)).not.toBeChecked();
  const expected = source.replace("[X] 중첩", "[ ] 중첩");
  await expect.poll(() => savedText(page)).toBe(expected);
  expect(await node.getAttribute("style")).toBe(before);
  await boxes.nth(2).focus();
  await boxes.nth(2).press("Space");
  await expect(boxes.nth(2)).toBeChecked();
  await expect(boxes.nth(2)).toBeFocused();
  await expect
    .poll(() => savedText(page))
    .toBe(expected.replace("1. [ ]", "1. [x]"));
  await boxes.first().dblclick();
  await expect(boxes.first()).not.toBeChecked();
  await expect(page.locator("textarea.inline-editor")).toHaveCount(0);
  await expect(page.locator(".board-node")).toHaveCount(1);
});

for (const type of ["sticky", "rect", "frame"]) {
  test(`${type} tasks update the original source across split Markdown fragments`, async ({
    page,
  }) => {
    const source =
      "- [ ] 첫 단락의 할 일\n\n설명\n\n- [ ] 두 번째 단락의 할 일\n- [x] 마친 일";
    const node = await openTaskBoard(page, source, type);
    const boxes = node.getByRole("checkbox");
    await expect(boxes).toHaveCount(3);
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await expect(boxes.nth(0)).toBeChecked();
    await expect(boxes.nth(1)).toBeChecked();
    await expect
      .poll(() => savedText(page))
      .toBe(source.replace("[ ] 첫", "[x] 첫").replace("[ ] 두", "[x] 두"));
  });
}
