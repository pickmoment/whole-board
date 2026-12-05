import { expect, test } from "@playwright/test";
import { initialDoc, templateDoc } from "../src/lib/board-templates";
import { validDoc } from "../src/lib/board-document";

test("the welcome template creates independent items and valid internal connections", () => {
  const before = structuredClone(initialDoc);
  const first = templateDoc("welcome", 250, -50);
  const second = templateDoc("welcome", 0, 0);
  expect(validDoc(initialDoc)).toBe(true);
  expect(validDoc({ title: "샘플 복사", ...first })).toBe(true);
  const ids = [...initialDoc.nodes, ...first.nodes, ...second.nodes].map(
    (node) => node.id,
  );
  expect(new Set(ids).size).toBe(ids.length);
  expect(first.nodes[0].x).toBe(initialDoc.nodes[0].x + 250);
  expect(first.nodes[0].y).toBe(initialDoc.nodes[0].y - 50);
  expect(initialDoc).toEqual(before);
});

test("a fresh workspace shows the current guide with usable checkboxes and readable content", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    initialDoc.title,
  );
  await expect(page.locator("#node-caption")).toContainText("저장된 보드");
  await expect(page.locator("#node-hint")).toContainText("JSON 파일로 백업");
  await page.evaluate(() => document.fonts.ready);
  const clipped = await page
    .locator(
      "#node-note .sticky-content, #node-hint .markdown-body, #node-caption .markdown-body, #node-step3 .markdown-body",
    )
    .evaluateAll((elements) =>
      elements
        .filter((element) => {
          const node = element.closest(".board-node")!.getBoundingClientRect();
          const content = element.getBoundingClientRect();
          return (
            content.bottom > node.bottom + 1 ||
            content.right > node.right + 1 ||
            element.scrollHeight > element.clientHeight + 1
          );
        })
        .map((element) => element.closest(".board-node")!.id),
    );
  expect(clipped).toEqual([]);
  await page.screenshot({ path: "/tmp/whole-board-welcome.png" });
  const checkbox = page.locator("#node-note").getByRole("checkbox").first();
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes.find(
            (node: { id: string }) => node.id === "note",
          ).text,
      ),
    )
    .toContain("[x]");
  await page.reload();
  await expect(checkbox).toBeChecked();
});

test("the sample's item, selection and group bookmark exercises work as described", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page
    .getByRole("button", { name: "항목 북마크 추가", exact: true })
    .click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: "선택 북마크 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "그룹화", exact: true }).click();
  await page
    .getByRole("button", { name: "그룹 북마크 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "북마크", exact: true }).click();
  await expect(page.locator(".bookmark-row")).toHaveCount(3);
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!).bookmarks?.map(
          (bookmark: { target: { type: string } }) => bookmark.target.type,
        ),
      ),
    )
    .toEqual(["item", "selection", "group"]);
});

test("existing boards stay intact and the latest sample can be added from templates", async ({
  page,
}) => {
  const doc = {
    title: "내 작업",
    nodes: [
      {
        id: "personal",
        type: "text",
        x: 50,
        y: 200,
        w: 200,
        h: 60,
        text: "보존할 내용",
        color: "#ffffff",
      },
    ],
    edges: [],
  };
  await page.addInitScript(
    (doc) => localStorage.setItem("thoughtspace-board", JSON.stringify(doc)),
    doc,
  );
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "보드 이름" })).toHaveValue(
    "내 작업",
  );
  await expect(page.locator(".board-node")).toHaveCount(1);
  await page
    .getByRole("button", { name: "템플릿 라이브러리", exact: true })
    .click();
  await page
    .locator(".template-card")
    .filter({ hasText: "시작 가이드" })
    .click();
  await expect(page.locator(".board-node")).toHaveCount(11);
  await expect(page.locator("#node-personal")).toHaveText("보존할 내용");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(page.locator(".board-node")).toHaveCount(1);
  await expect(page.locator("#node-personal")).toHaveText("보존할 내용");
});
