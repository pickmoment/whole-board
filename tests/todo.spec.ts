import { expect, test } from "@playwright/test";
import { DEFAULT_TODO, readTodo, writeTodo } from "../src/lib/todo";
import { validDoc } from "../src/lib/board-document";
import {
  copyBoardSelection,
  pasteBoardSelection,
} from "../src/lib/board-clipboard";
import { createSavedAsset } from "../src/lib/saved-assets";
import { matchesBoardSearch } from "../src/lib/board-search";
import type { Doc } from "../src/lib/board-types";

const fixture: Doc = {
  title: "할 일 테스트",
  edges: [],
  nodes: [
    {
      id: "tasks",
      type: "todo",
      x: 200,
      y: 240,
      w: 360,
      h: 280,
      color: "#ffffff",
      text: DEFAULT_TODO,
    },
  ],
};

test("todo completion survives serialization, clipboard and saved assets", () => {
  const list = {
    title: "출시 준비",
    tasks: [
      { text: "기획 확인", done: true },
      { text: "배포", done: false },
    ],
  };
  expect(readTodo(writeTodo(list))).toEqual(list);
  expect(readTodo("# 빈 목록\n\n")).toEqual({ title: "빈 목록", tasks: [] });
  expect(
    readTodo("# 준비\r\n- [X] 완료\r\n- [ ] 대기").tasks.map(
      (task) => task.done,
    ),
  ).toEqual([true, false]);
  const doc = {
    ...fixture,
    nodes: [{ ...fixture.nodes[0], text: writeTodo(list) }],
  };
  expect(validDoc(doc)).toBe(true);
  const pasted = pasteBoardSelection(
    copyBoardSelection(doc, ["tasks"]),
    doc,
    24,
  )!;
  expect(readTodo(pasted.doc.nodes.at(-1)!.text)).toEqual(list);
  expect(validDoc(createSavedAsset(doc, ["tasks"]).doc)).toBe(true);
  expect(matchesBoardSearch(doc.nodes[0], "배포", ["todo"])).toBe(true);
});

test("create and manage a todo list with undo and persisted completion", async ({
  page,
}) => {
  await page.addInitScript(
    (doc) => {
      if (sessionStorage.getItem("todo-seeded")) return;
      sessionStorage.setItem("todo-seeded", "1");
      localStorage.setItem("thoughtspace-board", JSON.stringify(doc));
    },
    { ...fixture, nodes: [] },
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "할 일 목록 추가", exact: true })
    .click();
  const list = page.locator(".node-todo");
  await expect(list).toBeVisible();
  await list
    .getByRole("textbox", { name: "할 일 제목", exact: true })
    .fill("출시 준비");
  await list
    .getByRole("textbox", { name: "할 일 제목", exact: true })
    .press("Enter");
  await list
    .getByRole("textbox", { name: "1번째 할 일", exact: true })
    .fill("기획 검토");
  await list
    .getByRole("textbox", { name: "1번째 할 일", exact: true })
    .press("Enter");
  await list
    .getByRole("textbox", { name: "새 할 일", exact: true })
    .fill("배포하기");
  await list
    .getByRole("textbox", { name: "새 할 일", exact: true })
    .press("Enter");
  await expect(list.getByRole("checkbox")).toHaveCount(2);
  await list
    .getByRole("checkbox", { name: "기획 검토 완료", exact: true })
    .check();
  await expect(list.getByText("1/2 완료", { exact: true })).toBeVisible();
  await expect(list.getByRole("progressbar")).toHaveAttribute("value", "1");
  await expect
    .poll(() =>
      list
        .locator(".todo-task-text")
        .evaluateAll((inputs) =>
          inputs.map((input) => (input as HTMLInputElement).value),
        ),
    )
    .toEqual(["배포하기", "기획 검토"]);
  await list
    .getByRole("checkbox", { name: "기획 검토 완료", exact: true })
    .uncheck();
  await expect
    .poll(() =>
      list
        .locator(".todo-task-text")
        .evaluateAll((inputs) =>
          inputs.map((input) => (input as HTMLInputElement).value),
        ),
    )
    .toEqual(["기획 검토", "배포하기"]);
  await list
    .getByRole("checkbox", { name: "기획 검토 완료", exact: true })
    .check();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "{}")
            .nodes?.[0]?.text,
      ),
    )
    .toContain("- [x] 기획 검토");
  await page.screenshot({ path: "/tmp/whole-board-todo.png" });
  await page.reload();
  await expect(
    list.getByRole("checkbox", { name: "기획 검토 완료", exact: true }),
  ).toBeChecked();
  await expect(
    list.getByRole("textbox", { name: "할 일 제목", exact: true }),
  ).toHaveValue("출시 준비");
  await list
    .getByRole("button", { name: "완료 항목 삭제", exact: true })
    .click();
  await expect(list.getByRole("checkbox")).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(list.getByRole("checkbox")).toHaveCount(2);
  await expect(
    list.getByRole("checkbox", { name: "기획 검토 완료", exact: true }),
  ).toBeChecked();
  await list
    .getByRole("button", { name: "1번째 할 일 삭제", exact: true })
    .click();
  await expect(list.getByRole("checkbox")).toHaveCount(1);
  await list
    .getByRole("button", { name: "완료 항목 삭제", exact: true })
    .click();
  await expect(list.getByText("새로운 할 일을 추가해 보세요.")).toBeVisible();
  await list
    .getByRole("textbox", { name: "새 할 일", exact: true })
    .fill("다음 계획");
  await list.getByRole("button", { name: "할 일 추가", exact: true }).click();
  await expect(list.getByRole("checkbox")).toHaveCount(1);
  await list.getByRole("button", { name: "전체 삭제", exact: true }).click();
  await expect(list.getByRole("checkbox")).toHaveCount(0);
  await expect(
    list
      .locator(".todo-heading")
      .getByRole("button", { name: "전체 삭제", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(list.getByRole("checkbox")).toHaveCount(1);
});

test("bulk Markdown edits preview without changing the board until applied", async ({
  page,
}) => {
  await page.addInitScript(
    (doc) => localStorage.setItem("thoughtspace-board", JSON.stringify(doc)),
    fixture,
  );
  await page.goto("/");
  const list = page.locator(".canvas .node-todo");
  await list.locator(".todo-count").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  await editor
    .getByRole("textbox", { name: "항목 내용", exact: true })
    .fill("# 이번 주\n\n- [x] 검토\n- [ ] 배포");
  await expect(editor.locator(".todo-title")).toHaveValue("이번 주");
  await expect(
    editor.getByRole("checkbox", { name: "검토 완료", exact: true }),
  ).toBeChecked();
  await expect(editor.getByRole("checkbox").first()).toBeDisabled();
  await expect(list.locator(".todo-title")).toHaveValue("할 일");
  await editor.getByRole("button", { name: "적용", exact: true }).click();
  await expect(list.locator(".todo-title")).toHaveValue("이번 주");
  await expect(
    list.getByRole("checkbox", { name: "검토 완료", exact: true }),
  ).toBeChecked();
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(list.locator(".todo-title")).toHaveValue("할 일");
});
