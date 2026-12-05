import { expect, test } from "@playwright/test";
import {
  appendMindMapChild,
  editMindMapLabel,
  insertMindMapSibling,
  reparentMindMap,
  removeMindMapItem,
  mindMapLineRange,
  mergeMindMapItem,
  moveMindMap,
  parseMindMap,
} from "../src/lib/mindmap";
import type { Item } from "../src/lib/board-types";
import type { Page } from "@playwright/test";
const source = "프로젝트\n  기획\n    조사\n    검토\n  개발\n    구현\n  출시";
const item: Item = {
  id: "tree",
  type: "text",
  variant: "tree",
  x: 180,
  y: 150,
  w: 360,
  h: 240,
  text: source,
  color: "#ffffff",
  autoFit: "height",
};

async function seed(page: Page, node = item) {
  await page.addInitScript((node) => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({ title: "트리 보기", nodes: [node], edges: [] }),
    );
  }, node);
  await page.goto("/");
}
async function savedText(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
  );
}

test("Shift ordering moves entire sibling subtrees and carries the caret and selection", () => {
  const input = "주제\n  A\n    A1\n    A2\n  B\n    B1\n  C\n";
  const caret = input.indexOf("A");
  const down = moveMindMap(input, caret, caret, 1);
  expect(down.text).toBe("주제\n  B\n    B1\n  A\n    A1\n    A2\n  C\n");
  expect(down.text[down.start]).toBe("A");
  expect(moveMindMap(down.text, down.start, down.end, -1)).toEqual({
    text: input,
    start: caret,
    end: caret,
  });
  expect(moveMindMap(input, caret, caret, -1).text).toBe(input);
  expect(
    moveMindMap(input, input.indexOf("C"), input.indexOf("C"), 1).text,
  ).toBe(input);
  expect(moveMindMap(input, 0, 0, 1).text).toBe(input);
  const begin = input.indexOf("  A"),
    end = input.indexOf("  C");
  const selected = moveMindMap(input, begin, end, 1);
  expect(selected.text).toBe("주제\n  C\n  A\n    A1\n    A2\n  B\n    B1\n");
  expect(selected.text.slice(selected.start, selected.end)).toBe(
    input.slice(begin, end),
  );
  const tabs = "주제\n\tA\n\t\tA1\n\tB";
  expect(moveMindMap(tabs, tabs.indexOf("B"), tabs.indexOf("B"), -1).text).toBe(
    "주제\n\tB\n\tA\n\t\tA1",
  );
  expect(
    moveMindMap(input, input.indexOf("A1"), input.indexOf("B1") + 2, 1).text,
  ).toBe(input);
});

test("inline source edits preserve indentation and children append to the right parent", () => {
  expect(editMindMapLabel("주제\n  - 가지\n    상세", 1, "바뀐 가지")).toBe(
    "주제\n  - 바뀐 가지\n    상세",
  );
  const added = appendMindMapChild(source, 1)!;
  expect(added.id).toBe(4);
  expect(added.text).toBe(
    "프로젝트\n  기획\n    조사\n    검토\n    새 항목\n  개발\n    구현\n  출시",
  );
  expect(parseMindMap(added.text).children[0].children).toHaveLength(3);
  expect(mindMapLineRange(added.text, 4)?.line).toBe("    새 항목");
});

test("outliner structural edits preserve branches and single-root boundaries", () => {
  const original = "주제\n  A\n    A1\n      상세\n    A2\n  B\n    B1\n  C\n";
  expect(insertMindMapSibling(original, 1, "새 가지")?.text).toBe(
    "주제\n  A\n    A1\n      상세\n    A2\n  새 가지\n  B\n    B1\n  C\n",
  );
  expect(insertMindMapSibling("주제", 0)?.text).toBe("주제\n  새 항목");
  expect(insertMindMapSibling("주제\n  A\n", 1, "B")?.text).toBe(
    "주제\n  A\n  B\n",
  );
  const nested = reparentMindMap(original, 5);
  expect(nested.text).toBe(
    "주제\n  A\n    A1\n      상세\n    A2\n    B\n      B1\n  C\n",
  );
  expect(nested.id).toBe(5);
  expect(reparentMindMap(nested.text, nested.id, true).text).toBe(original);
  const lifted = reparentMindMap(original, 2, true);
  expect(lifted).toEqual({
    text: "주제\n  A\n    A2\n  A1\n    상세\n  B\n    B1\n  C\n",
    id: 3,
  });
  expect(reparentMindMap(original, 1).text).toBe(original);
  expect(reparentMindMap(original, 1, true).text).toBe(original);
  expect(reparentMindMap(original, 0, true).text).toBe(original);
  expect(removeMindMapItem(original, 1).text).toBe(
    "주제\n  A1\n    상세\n  A2\n  B\n    B1\n  C\n",
  );
  expect(removeMindMapItem(original, 0).text).toBe(original);
});

test("outliner continuously adds, splits, indents and removes rows while keeping focus", async ({
  page,
}) => {
  await seed(page);
  const tree = page.locator("#node-tree .tree-memo-content");
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await tree.getByRole("button", { name: "개발 편집", exact: true }).click();
  await editor.press("End");
  await editor.press("Enter");
  await expect(editor).toHaveValue("");
  await expect(editor).toBeFocused();
  await editor.fill("테스트출시");
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(3, 3),
  );
  await editor.press("Enter");
  await expect(editor).toHaveValue("출시");
  await expect(editor).toBeFocused();
  await editor.press("Tab");
  await expect(editor).toBeFocused();
  await expect
    .poll(() => savedText(page))
    .toContain("  테스트\n    출시\n  출시");
  await editor.press("Shift+Tab");
  await expect(editor).toBeFocused();
  await expect
    .poll(() => savedText(page))
    .toContain("  테스트\n  출시\n  출시");
  await editor.press("Enter");
  await expect(editor).toHaveValue("");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("출시");
  await expect(editor).toBeFocused();
  await editor.press("Control+Enter");
  await expect
    .poll(() => savedText(page))
    .toBe(
      "프로젝트\n  기획\n    조사\n    검토\n  개발\n    구현\n  테스트\n  출시\n  출시",
    );
});

test("merging outline rows preserves source formatting and descendants and validates limits", () => {
  expect(
    mergeMindMapItem(
      "주제\n  - 앞\n  - 뒤\n    자식\n      손자\n  끝\n",
      2,
      1,
      "수정",
    ),
  ).toEqual({
    text: "주제\n  - 앞수정\n  자식\n    손자\n  끝\n",
    id: 1,
  });
  expect(mergeMindMapItem("주제\n\t앞\n\t\t자식", 1, 0, "합침")?.text).toBe(
    "주제합침\n  자식",
  );
  expect(mergeMindMapItem(source, 0, 0, "루트")).toBeNull();
  expect(mergeMindMapItem(source, 1, 2, "역방향")).toBeNull();
  expect(() =>
    mergeMindMapItem("주제\n  " + "가".repeat(500) + "\n  뒤", 2, 1, "뒤"),
  ).toThrow(/500자/);
});

for (const large of [false, true]) {
  test(`Escape discards blank new rows and retains existing rows (${large ? "large editor" : "card"})`, async ({
    page,
  }) => {
    await seed(page);
    if (large) {
      await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
      await page
        .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
        .click();
    }
    const scope = large
      ? page.locator(".edit-code-modal")
      : page.locator("#node-tree");
    const editor = scope.getByRole("textbox", {
      name: "트리 항목 이름",
      exact: true,
    });
    const label = (name: string) =>
      scope.getByRole("button", { name: `${name} 편집`, exact: true });
    await scope.getByRole("button", { name: "개발 접기", exact: true }).click();
    await label("개발").click();
    await editor.press("End");
    await editor.press("Enter");
    await expect(editor).toHaveValue("");
    await editor.press("Escape");
    await expect(editor).toHaveCount(0);
    await expect(label("개발")).toBeFocused();
    await expect.poll(() => savedText(page)).toBe(source);
    await label("개발").press("Enter");
    await editor.press("End");
    await editor.press("Enter");
    await editor.fill("임시 입력");
    await editor.press("Tab");
    await editor.fill("   ");
    await editor.press("Escape");
    await expect(editor).toHaveCount(0);
    await expect.poll(() => savedText(page)).toBe(source);
    await scope
      .getByRole("button", { name: "개발 하위 항목 추가", exact: true })
      .click();
    await expect(editor).toHaveValue("");
    await editor.press("Escape");
    await expect(editor).toHaveCount(0);
    await expect.poll(() => savedText(page)).toBe(source);
    await expect(label("새 항목")).toHaveCount(0);
    await label("개발").click();
    await editor.fill("");
    await editor.press("Escape");
    await expect(label("개발")).toBeFocused();
    await expect.poll(() => savedText(page)).toBe(source);
    if (large)
      await scope.getByRole("button", { name: "완료", exact: true }).click();
    await page.reload();
    await expect.poll(() => savedText(page)).toBe(source);
    await expect(
      page
        .locator("#node-tree")
        .getByRole("button", { name: "새 항목 편집", exact: true }),
    ).toHaveCount(0);
  });

  test(`arrow keys select visible rows after Escape and Enter resumes editing (${large ? "large editor" : "card"})`, async ({
    page,
  }) => {
    await seed(page);
    if (large) {
      await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
      await page
        .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
        .click();
    }
    const scope = large
      ? page.locator(".edit-code-modal")
      : page.locator("#node-tree");
    const label = (name: string) =>
      scope.getByRole("button", { name: `${name} 편집`, exact: true });
    const editor = scope.getByRole("textbox", {
      name: "트리 항목 이름",
      exact: true,
    });
    await scope.getByRole("button", { name: "기획 접기", exact: true }).click();
    await label("개발").click();
    await editor.fill("개발 수정");
    await editor.press("Escape");
    await label("개발 수정").press("ArrowUp");
    await expect(label("기획")).toBeFocused();
    await label("기획").press("ArrowUp");
    await label("프로젝트").press("ArrowUp");
    await expect(label("프로젝트")).toBeFocused();
    for (const name of ["프로젝트", "기획", "개발 수정", "구현", "출시"])
      await label(name).press("ArrowDown");
    await expect(label("출시")).toBeFocused();
    await expect(editor).toHaveCount(0);
    await expect
      .poll(() => savedText(page))
      .toBe(source.replace("개발", "개발 수정"));
    await label("출시").press("ArrowUp");
    await expect(label("구현")).toBeFocused();
    await label("구현").press("Enter");
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue("구현");
    await editor.fill("구현 완료");
    await editor.press("Escape");
    await expect(label("구현 완료")).toBeFocused();
    await expect
      .poll(() => savedText(page))
      .toBe(source.replace("개발", "개발 수정").replace("구현", "구현 완료"));
    await label("구현 완료").press("ArrowUp");
    await label("개발 수정").press("Shift+ArrowUp");
    await expect(label("개발 수정")).toBeFocused();
    await expect
      .poll(() => savedText(page))
      .toBe(
        "프로젝트\n  개발 수정\n    구현 완료\n  기획\n    조사\n    검토\n  출시",
      );
  });

  test(`Escape saves edited and newly created rows (${large ? "large editor" : "card"})`, async ({
    page,
  }) => {
    await seed(page);
    if (large) {
      await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
      await page
        .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
        .click();
    }
    const scope = large
      ? page.locator(".edit-code-modal")
      : page.locator("#node-tree");
    const editor = scope.getByRole("textbox", {
      name: "트리 항목 이름",
      exact: true,
    });
    await scope.getByRole("button", { name: "개발 편집", exact: true }).click();
    await editor.fill("개발 수정");
    await editor.press("Escape");
    await expect(editor).toHaveCount(0);
    await expect(
      scope.getByRole("button", { name: "개발 수정 편집", exact: true }),
    ).toBeFocused();
    await expect.poll(() => savedText(page)).toContain("  개발 수정\n    구현");
    await scope
      .getByRole("button", { name: "개발 수정 편집", exact: true })
      .click();
    await editor.press("End");
    await editor.press("Enter");
    await editor.fill("작성 중인 항목");
    await editor.press("Escape");
    await expect(
      scope.getByRole("button", { name: "작성 중인 항목 편집", exact: true }),
    ).toBeFocused();
    await expect
      .poll(() => savedText(page))
      .toContain("  작성 중인 항목\n  출시");
    if (large) {
      await expect(scope).toBeVisible();
      await scope.getByRole("button", { name: "완료", exact: true }).click();
    }
    await page.reload();
    await expect(
      page
        .locator("#node-tree")
        .getByRole("button", { name: "작성 중인 항목 편집", exact: true }),
    ).toBeVisible();
  });
}

test("Backspace at the start joins the preceding visible row and retains the caret and children", async ({
  page,
}) => {
  await seed(page);
  const tree = page.locator("#node-tree");
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await tree.getByRole("button", { name: "기획 접기", exact: true }).click();
  await tree.getByRole("button", { name: "개발 편집", exact: true }).click();
  await editor.fill("개발 수정");
  await editor.press("Home");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("기획개발 수정");
  await expect(editor).toBeFocused();
  expect(
    await editor.evaluate((el: HTMLTextAreaElement) => el.selectionStart),
  ).toBe(2);
  await expect
    .poll(() => savedText(page))
    .toBe("프로젝트\n  기획개발 수정\n    조사\n    검토\n  구현\n  출시");
  await editor.press("Home");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("프로젝트기획개발 수정");
  await expect
    .poll(() => savedText(page))
    .toBe("프로젝트기획개발 수정\n  조사\n  검토\n  구현\n  출시");
  await editor.press("Home");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("프로젝트기획개발 수정");
  await editor.press("Escape");
  await page.reload();
  await expect(
    tree.getByRole("button", {
      name: "프로젝트기획개발 수정 편집",
      exact: true,
    }),
  ).toBeVisible();
});

test("Backspace keeps normal text deletion and refuses merges that exceed the label limit", async ({
  page,
}) => {
  await seed(page, {
    ...item,
    text: "주제\n  " + "가".repeat(500) + "\n  다음",
  });
  const tree = page.locator("#node-tree");
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await tree.getByRole("button", { name: "다음 편집", exact: true }).click();
  await editor.evaluate((el: HTMLTextAreaElement) =>
    el.setSelectionRange(0, 1),
  );
  await editor.press("Backspace");
  await expect(editor).toHaveValue("음");
  await editor.press("Home");
  await editor.press("Backspace");
  await expect(tree.getByRole("status")).toContainText("500자");
  await expect(editor).toHaveValue("음");
  await expect(editor).toBeFocused();
  await expect
    .poll(() => savedText(page))
    .toBe("주제\n  " + "가".repeat(500) + "\n  다음");
});

test("outliner skips folded descendants and preserves children when removing a row", async ({
  page,
}) => {
  await seed(page);
  const tree = page.locator("#node-tree .tree-memo-content");
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await tree.getByRole("button", { name: "기획 접기", exact: true }).click();
  await tree.getByRole("button", { name: "기획 편집", exact: true }).click();
  await editor.press("ArrowDown");
  await expect(editor).toHaveValue("개발");
  await editor.press("ArrowUp");
  await expect(editor).toHaveValue("기획");
  await editor.fill("");
  await editor.press("Backspace");
  await expect(editor).toHaveValue("프로젝트");
  await expect
    .poll(() => savedText(page))
    .toBe("프로젝트\n  조사\n  검토\n  개발\n    구현\n  출시");
});

test("long outlines scroll locally and keyboard navigation keeps the edited row in view", async ({
  page,
}) => {
  await seed(page, {
    ...item,
    autoFit: undefined,
    text:
      "주제\n" +
      Array.from({ length: 45 }, (_, i) => `  항목 ${i + 1}`).join("\n"),
  });
  const tree = page.locator("#node-tree .tree-memo-content");
  await tree.getByRole("button", { name: "항목 1 편집", exact: true }).click();
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  const before = await page.locator("#node-tree").boundingBox();
  for (let i = 0; i < 35; i++) await editor.press("ArrowDown");
  await expect(editor).toHaveValue("항목 36");
  expect(await tree.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const card = (await tree.boundingBox())!,
    row = (await editor.boundingBox())!;
  expect(row.y + row.height).toBeLessThanOrEqual(card.y + card.height + 2);
  const after = (await page.locator("#node-tree").boundingBox())!;
  expect(after.x).toBeCloseTo(before!.x, 0);
  expect(after.y).toBeCloseTo(before!.y, 0);
  await editor.press("Escape");
  for (let i = 36; i < 45; i++)
    await tree
      .getByRole("button", { name: `항목 ${i} 편집`, exact: true })
      .press("ArrowDown");
  const last = tree.getByRole("button", { name: "항목 45 편집", exact: true });
  await expect(last).toBeFocused();
  await expect
    .poll(async () => {
      const row = (await last.boundingBox())!;
      const card = (await tree.boundingBox())!;
      return row.y + row.height <= card.y + card.height + 2;
    })
    .toBe(true);
  const final = (await page.locator("#node-tree").boundingBox())!;
  expect(final.x).toBeCloseTo(before!.x, 0);
  expect(final.y).toBeCloseTo(before!.y, 0);
  await page.screenshot({
    path: "/tmp/whole-board-outliner-long.png",
    animations: "disabled",
  });
});

test("tree-note editor reorders branches using Shift+arrows and preserves changes when reopened", async ({
  page,
}) => {
  await seed(page, {
    ...item,
    type: "mindmap",
    variant: undefined,
    w: 680,
    h: 400,
    autoFit: undefined,
  });
  await page.locator("#node-tree").click();
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "원문 편집", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "마인드맵 트리 메모 편집",
    exact: true,
  });
  await editor.focus();
  await editor.evaluate(
    (el: HTMLTextAreaElement, pos) => el.setSelectionRange(pos, pos),
    source.indexOf("기획"),
  );
  await editor.press("Shift+ArrowDown");
  const reordered =
    "프로젝트\n  개발\n    구현\n  기획\n    조사\n    검토\n  출시";
  await expect(editor).toHaveValue(reordered);
  await expect
    .poll(() => editor.evaluate((el: HTMLTextAreaElement) => el.selectionStart))
    .toBe(reordered.indexOf("기획"));
  await editor.press("Shift+ArrowUp");
  await expect(editor).toHaveValue(source);
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "완료", exact: true })
    .click();
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "원문 편집", exact: true })
    .click();
  const large = page.getByRole("textbox", {
    name: "마인드맵 트리 메모 편집",
    exact: true,
  });
  await large.evaluate(
    (el: HTMLTextAreaElement, pos) => el.setSelectionRange(pos, pos),
    source.indexOf("기획"),
  );
  await large.press("Shift+ArrowDown");
  await expect(large).toHaveValue(reordered);
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "완료", exact: true })
    .click();
  await expect(
    page.locator('#node-tree [data-mindmap-node="1"] text'),
  ).toHaveText("개발");
});

for (const mobile of [false, true]) {
  test(`large tree memo defaults to a spacious editable outline (${mobile ? "mobile" : "desktop"})`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await seed(page);
    await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
    await page
      .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
      .click();
    const modal = page.getByRole("dialog", {
      name: "트리 메모 크게 편집",
      exact: true,
    });
    const box = (await modal.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.width).toBeGreaterThan(viewport.width * 0.9);
    expect(box.height).toBeGreaterThan(viewport.height * 0.9);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    await expect(modal.locator(".mindmap-editor")).toHaveCount(0);
    await expect(modal.locator(".edit-preview")).toHaveCount(0);
    await modal.getByRole("button", { name: "기획 접기", exact: true }).click();
    await expect(
      modal.getByRole("button", { name: "조사 편집", exact: true }),
    ).toHaveCount(0);
    await modal
      .getByRole("button", { name: "기획 펼치기", exact: true })
      .click();
    await modal.getByRole("button", { name: "개발 편집", exact: true }).click();
    const editor = modal.getByRole("textbox", {
      name: "트리 항목 이름",
      exact: true,
    });
    await editor.press("End");
    await editor.press("Enter");
    await editor.fill("출시 준비");
    await editor.press("Tab");
    await expect(editor).toBeFocused();
    await editor.press("Control+Enter");
    await expect
      .poll(() => savedText(page))
      .toContain("  개발\n    구현\n    출시 준비\n  출시");
    await modal.getByRole("button", { name: "원문 편집", exact: true }).click();
    await expect(
      modal.getByRole("textbox", {
        name: "마인드맵 트리 메모 편집",
        exact: true,
      }),
    ).toHaveValue(/출시 준비/);
    await modal.getByRole("button", { name: "트리 편집", exact: true }).click();
    await expect(
      modal.getByRole("button", { name: "출시 준비 편집", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `/tmp/whole-board-large-outliner-${mobile ? "mobile" : "desktop"}.png`,
      animations: "disabled",
    });
    await modal
      .getByRole("button", { name: "출시 준비 편집", exact: true })
      .click();
    await editor.fill("출시 준비 완료");
    await modal.getByRole("button", { name: "완료", exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(
      page
        .locator("#node-tree")
        .getByRole("button", { name: "출시 준비 완료 편집", exact: true }),
    ).toBeVisible();
  });
}

test("mind map properties open a separate outline editor with live preview", async ({
  page,
}) => {
  await seed(page, {
    ...item,
    type: "mindmap",
    variant: undefined,
    w: 680,
    h: 400,
    autoFit: undefined,
  });
  await page.locator("#node-tree").click();
  await expect(
    page.locator(".inspector textarea,.inspector .tree-memo-editor"),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "기획 편집", exact: true })
    .click();
  await page
    .locator(".edit-code-modal")
    .getByRole("textbox", { name: "트리 항목 이름", exact: true })
    .fill("기획 수정");
  await page
    .locator(".edit-code-modal")
    .getByRole("button", { name: "완료", exact: true })
    .click();
  await page
    .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
    .click();
  const modal = page.getByRole("dialog", {
    name: "트리 메모 크게 편집",
    exact: true,
  });
  await expect(
    modal.getByRole("button", { name: "기획 수정 편집", exact: true }),
  ).toBeVisible();
  await modal
    .getByRole("button", { name: "기획 수정 편집", exact: true })
    .click();
  const editor = modal.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await editor.fill("최종 기획");
  await editor.press("Control+Enter");
  await expect(
    modal.locator('.edit-preview [data-mindmap-node="1"] text'),
  ).toHaveText("최종 기획");
  await page.screenshot({
    path: "/tmp/whole-board-large-outliner-mindmap.png",
    animations: "disabled",
  });
});

test("converting a mind map displays structured tree notes with folding", async ({
  page,
}) => {
  await seed(page, {
    ...item,
    type: "mindmap",
    variant: undefined,
    w: 680,
    h: 400,
    autoFit: undefined,
  });
  await page.locator("#node-tree").click();
  await page
    .getByRole("button", { name: "트리 메모로 전환", exact: true })
    .click();
  const tree = page.locator("#node-tree .tree-memo-content");
  await expect(tree).toBeVisible();
  await expect(tree.locator("[data-tree-memo-node]")).toHaveCount(7);
  await expect(tree.locator("ul ul")).toHaveCount(3);
  const before = (await page.locator("#node-tree").boundingBox())!.height;
  await tree.getByRole("button", { name: "기획 접기", exact: true }).click();
  await expect(
    tree.getByRole("button", { name: "조사 편집", exact: true }),
  ).toHaveCount(0);
  await expect(
    tree.getByRole("button", { name: "기획 펼치기", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect
    .poll(async () => (await page.locator("#node-tree").boundingBox())!.height)
    .toBeLessThan(before);
  await tree.getByRole("button", { name: "기획 펼치기", exact: true }).click();
  await expect(
    tree.getByRole("button", { name: "조사 편집", exact: true }),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: "프로젝트 접기", exact: true })
    .click();
  await expect(tree.locator("[data-tree-memo-node]")).toHaveCount(1);
  await tree
    .getByRole("button", { name: "프로젝트 펼치기", exact: true })
    .click();
  await expect(tree.locator("[data-tree-memo-node]")).toHaveCount(7);
  await expect.poll(() => savedText(page)).toBe(source);
  await page
    .getByRole("button", { name: "마인드맵으로 변환", exact: true })
    .click();
  await expect(page.locator("#node-tree .mindmap-content")).toBeVisible();
});

test("tree view supports inline renaming, child creation, reordering, SVG and persistence", async ({
  page,
}) => {
  await seed(page);
  const tree = page.locator("#node-tree .tree-memo-content");
  await tree.getByRole("button", { name: "기획 편집", exact: true }).click();
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await editor.fill("기획 정리");
  await editor.press("Control+Enter");
  await expect(
    tree.getByRole("button", { name: "기획 정리 편집", exact: true }),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: "기획 정리 편집", exact: true })
    .click();
  await editor.fill("기획 정리");
  await editor.press("Escape");
  await expect(
    tree.getByRole("button", { name: "기획 정리 편집", exact: true }),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: "기획 정리 하위 항목 추가", exact: true })
    .click();
  await expect(editor).toHaveValue("");
  await editor.fill("새 아이디어");
  await editor.press("Control+Enter");
  await expect(
    tree.getByRole("button", { name: "새 아이디어 편집", exact: true }),
  ).toBeVisible();
  await tree
    .getByRole("button", { name: "기획 정리 편집", exact: true })
    .click();
  await editor.press("Shift+ArrowDown");
  await expect(editor).toHaveValue("기획 정리");
  await editor.press("Control+Enter");
  const expected =
    "프로젝트\n  개발\n    구현\n  기획 정리\n    조사\n    검토\n    새 아이디어\n  출시";
  await expect.poll(() => savedText(page)).toBe(expected);
  await page.screenshot({
    path: "/tmp/whole-board-tree-memo-view.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const file = await (await download).path();
  const fs = await import("node:fs/promises");
  const svg = await fs.readFile(file!, "utf8");
  expect(svg).toContain("새 아이디어");
  expect(svg).toContain("tree-memo-content");
  expect(
    await page.evaluate(
      (svg) =>
        new DOMParser()
          .parseFromString(svg, "image/svg+xml")
          .querySelector("parsererror") === null,
      svg,
    ),
  ).toBe(true);
  await page.reload();
  await expect(
    tree.getByRole("button", { name: "새 아이디어 편집", exact: true }),
  ).toBeVisible();
});

test("mobile tree view permits direct edits and folding without opening source editing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { ...item, x: 24, y: 90, w: 330 });
  const tree = page.locator("#node-tree .tree-memo-content");
  await tree.getByRole("button", { name: "기획 편집", exact: true }).click();
  const editor = tree.getByRole("textbox", {
    name: "트리 항목 이름",
    exact: true,
  });
  await editor.fill("모바일 기획");
  await editor.press("Control+Enter");
  await tree
    .getByRole("button", { name: "모바일 기획 접기", exact: true })
    .click();
  await expect(
    tree.getByRole("button", { name: "조사 편집", exact: true }),
  ).toHaveCount(0);
  await tree
    .getByRole("button", { name: "모바일 기획 펼치기", exact: true })
    .click();
  await expect(
    tree.getByRole("button", { name: "조사 편집", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".edit-code-modal")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: "/tmp/whole-board-tree-memo-mobile.png",
    animations: "disabled",
  });
});

test("desktop tree editing keeps keyboard shortcuts without the touch toolbar", async ({
  page,
}) => {
  await seed(page);
  await page
    .locator("#node-tree")
    .getByRole("button", { name: "개발 편집", exact: true })
    .click();
  await expect(
    page.getByRole("toolbar", { name: "트리 항목 이동" }),
  ).toHaveCount(0);
});

for (const device of [
  { name: "phone", width: 390 },
  { name: "tablet", width: 1024 },
]) {
  test.describe(`touch tree controls (${device.name})`, () => {
    test.use({
      hasTouch: true,
      viewport: { width: device.width, height: 844 },
    });
    test("reparents and reorders complete branches while preserving the draft, caret and focus", async ({
      page,
    }) => {
      await seed(page, { ...item, x: 24, y: 90, w: 330 });
      const tree = page.locator("#node-tree");
      const toolbar = page.getByRole("toolbar", { name: "트리 항목 이동" });
      await expect(toolbar).toHaveCount(0);
      await tree
        .getByRole("button", { name: "프로젝트 편집", exact: true })
        .tap();
      for (const name of ["내어쓰기", "들여쓰기", "위로 이동", "아래로 이동"])
        await expect(
          toolbar.getByRole("button", { name, exact: true }),
        ).toBeDisabled();
      const editor = tree.getByRole("textbox", {
        name: "트리 항목 이름",
        exact: true,
      });
      await editor.press("Control+Enter");
      await tree.getByRole("button", { name: "개발 편집", exact: true }).tap();
      await editor.fill("개발 수정");
      await editor.evaluate((el: HTMLTextAreaElement) =>
        el.setSelectionRange(2, 2),
      );
      await expect(
        toolbar.getByRole("button", { name: "내어쓰기", exact: true }),
      ).toBeDisabled();
      await toolbar
        .getByRole("button", { name: "들여쓰기", exact: true })
        .tap();
      await expect(editor).toBeFocused();
      await expect(editor).toHaveValue("개발 수정");
      await expect
        .poll(() =>
          editor.evaluate((el: HTMLTextAreaElement) => el.selectionStart),
        )
        .toBe(2);
      await expect
        .poll(() => savedText(page))
        .toBe(
          "프로젝트\n  기획\n    조사\n    검토\n    개발 수정\n      구현\n  출시",
        );
      await toolbar
        .getByRole("button", { name: "내어쓰기", exact: true })
        .tap();
      await toolbar
        .getByRole("button", { name: "위로 이동", exact: true })
        .tap();
      await expect(editor).toBeFocused();
      await expect
        .poll(() => savedText(page))
        .toBe(
          "프로젝트\n  개발 수정\n    구현\n  기획\n    조사\n    검토\n  출시",
        );
      await expect(
        toolbar.getByRole("button", { name: "위로 이동", exact: true }),
      ).toBeDisabled();
      await expect(
        toolbar.getByRole("button", { name: "들여쓰기", exact: true }),
      ).toBeDisabled();
      await toolbar
        .getByRole("button", { name: "아래로 이동", exact: true })
        .tap();
      await toolbar
        .getByRole("button", { name: "아래로 이동", exact: true })
        .tap();
      await expect(
        toolbar.getByRole("button", { name: "아래로 이동", exact: true }),
      ).toBeDisabled();
      await expect(editor).toBeFocused();
      await expect
        .poll(() => savedText(page))
        .toBe(
          "프로젝트\n  기획\n    조사\n    검토\n  출시\n  개발 수정\n    구현",
        );
      await page.screenshot({
        path: `/tmp/whole-board-tree-toolbar-${device.name}.png`,
      });
      await editor.press("Control+Enter");
      await expect(toolbar).toHaveCount(0);
      await expect(page.locator(".edit-code-modal")).toHaveCount(0);
    });

    test("large editor keeps its toolbar above the visible keyboard area", async ({
      page,
    }) => {
      await seed(page, { ...item, x: 24, y: 90, w: 330 });
      await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
      await page
        .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
        .click();
      const modal = page.getByRole("dialog", {
        name: "트리 메모 크게 편집",
        exact: true,
      });
      await modal.getByRole("button", { name: "개발 편집", exact: true }).tap();
      const toolbar = page.getByRole("toolbar", { name: "트리 항목 이동" });
      // Headless Chrome has no soft keyboard; emulate its visual viewport resize.
      await page.evaluate(() => {
        Object.defineProperty(window.visualViewport!, "height", {
          configurable: true,
          get: () => window.innerHeight - 300,
        });
        window.visualViewport!.dispatchEvent(new Event("resize"));
      });
      await expect
        .poll(async () => {
          const box = (await toolbar.boundingBox())!;
          return box.y + box.height;
        })
        .toBeLessThanOrEqual(544);
      await toolbar
        .getByRole("button", { name: "들여쓰기", exact: true })
        .tap();
      await expect(
        modal.getByRole("textbox", { name: "트리 항목 이름", exact: true }),
      ).toBeFocused();
      await expect(modal).toBeVisible();
      await expect
        .poll(() => savedText(page))
        .toContain("    개발\n      구현");
      await modal.getByRole("button", { name: "완료", exact: true }).click();
      await expect(toolbar).toHaveCount(0);
    });
  });
}

test.describe("tall soft keyboards", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("toolbar follows a panned, shrinking visual viewport even when innerHeight also shrinks", async ({
    page,
  }) => {
    await seed(page, { ...item, x: 24, y: 90, w: 330 });
    await page
      .locator("#node-tree")
      .getByRole("button", { name: "개발 편집", exact: true })
      .tap();
    const toolbar = page.getByRole("toolbar", { name: "트리 항목 이동" });
    await expect(toolbar).toBeVisible();
    await page.evaluate(() => {
      const state = { height: 320, top: 180 };
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        get: () => state.height,
      });
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        get: () => state.height,
      });
      Object.defineProperty(window.visualViewport!, "offsetTop", {
        configurable: true,
        get: () => state.top,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
      // Emulate a final keyboard animation offset changing without another event.
      requestAnimationFrame(() => {
        state.height = 200;
        state.top = 40;
      });
    });
    await expect
      .poll(async () => {
        const box = (await toolbar.boundingBox())!;
        return box.y + box.height;
      })
      .toBe(232);
    const box = (await toolbar.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(40);
    await toolbar.getByRole("button", { name: "들여쓰기", exact: true }).tap();
    await expect(page.locator("#node-tree textarea")).toBeFocused();
    await expect.poll(() => savedText(page)).toContain("    개발\n      구현");
    await page.evaluate(() => {
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: 844,
      });
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        value: 844,
      });
      Object.defineProperty(window.visualViewport!, "offsetTop", {
        configurable: true,
        value: 0,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect
      .poll(async () => {
        const rect = (await toolbar.boundingBox())!;
        return rect.y + rect.height;
      })
      .toBe(772);
  });

  test("overlay keyboard geometry keeps the large-editor toolbar above a tall keyboard", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const keyboard = Object.assign(new EventTarget(), {
        boundingRect: new DOMRect(0, 844, 390, 0),
      });
      Object.defineProperty(navigator, "virtualKeyboard", {
        configurable: true,
        value: keyboard,
      });
    });
    await seed(page, { ...item, x: 24, y: 90, w: 330 });
    await page.locator("#node-tree").click({ position: { x: 2, y: 2 } });
    await page
      .getByRole("button", { name: "트리 메모 크게 편집", exact: true })
      .click();
    const modal = page.getByRole("dialog", {
      name: "트리 메모 크게 편집",
      exact: true,
    });
    await modal.getByRole("button", { name: "개발 편집", exact: true }).tap();
    const toolbar = page.getByRole("toolbar", { name: "트리 항목 이동" });
    for (const top of [300, 180, 400]) {
      await page.evaluate((top) => {
        const keyboard = (
          navigator as Navigator & {
            virtualKeyboard: EventTarget & { boundingRect: DOMRect };
          }
        ).virtualKeyboard;
        keyboard.boundingRect = new DOMRect(0, top, 390, 844 - top);
        keyboard.dispatchEvent(new Event("geometrychange"));
      }, top);
      await expect
        .poll(async () => {
          const box = (await toolbar.boundingBox())!;
          return box.y + box.height;
        })
        .toBe(top - 8);
      expect((await toolbar.boundingBox())!.y).toBeGreaterThanOrEqual(0);
    }
    await toolbar.getByRole("button", { name: "위로 이동", exact: true }).tap();
    await expect(
      modal.getByRole("textbox", { name: "트리 항목 이름", exact: true }),
    ).toBeFocused();
    await expect
      .poll(() => savedText(page))
      .toContain("프로젝트\n  개발\n    구현\n  기획");
  });
});
