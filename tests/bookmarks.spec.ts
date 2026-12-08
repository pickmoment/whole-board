import { expect, test, type Page } from "@playwright/test";
import type { BoardBookmark, Doc } from "../src/lib/board-types";
import {
  bookmarkItems,
  bookmarkTitle,
  sameBookmarkTarget,
  validBookmarks,
} from "../src/lib/board-bookmarks";
import { validDoc } from "../src/lib/board-document";

const fixture: Doc = {
  title: "북마크 연습",
  nodes: [
    {
      id: "a",
      type: "rect",
      x: 130,
      y: 220,
      w: 180,
      h: 90,
      text: "출시 아이디어",
      color: "#e1ebdd",
    },
    {
      id: "b",
      type: "rect",
      x: 420,
      y: 220,
      w: 180,
      h: 90,
      text: "실행 계획",
      color: "#e8e2f2",
    },
  ],
  edges: [],
};
async function seed(page: Page, doc = fixture) {
  await page.addInitScript((doc) => {
    if (sessionStorage.getItem("bookmark-seeded")) return;
    sessionStorage.setItem("bookmark-seeded", "true");
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "test",
        boards: [{ id: "test", doc, view: { x: 0, y: 0, zoom: 1 } }],
      }),
    );
  }, doc);
  await page.goto("/");
}
const panel = (page: Page) =>
  page.getByRole("region", { name: "보드 북마크", exact: true });
const open = (page: Page) =>
  page.getByRole("button", { name: "북마크", exact: true }).click();
const saved = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(
        localStorage.getItem("thoughtspace-board") || "null",
      ) as Doc | null,
  );

test("bookmark targets follow live item and group membership, including moved and removed members", () => {
  const item: BoardBookmark = {
    id: "one",
    title: "아이디어",
    target: { type: "item", id: "a" },
  };
  const group: BoardBookmark = {
    id: "two",
    title: "작업 그룹",
    target: { type: "group", id: "g" },
  };
  const doc = {
    ...fixture,
    nodes: fixture.nodes.map((item) => ({
      ...item,
      groupId: "g",
      x: item.x + 2000,
    })),
    bookmarks: [item, group],
  };
  expect(validDoc(fixture)).toBe(true);
  expect(validDoc(doc)).toBe(true);
  expect(bookmarkItems(doc, item.target)[0].x).toBe(2130);
  expect(bookmarkItems(doc, group.target)).toHaveLength(2);
  expect(
    bookmarkItems({ ...doc, nodes: doc.nodes.slice(1) }, group.target),
  ).toHaveLength(1);
  expect(bookmarkItems({ ...doc, nodes: [] }, group.target)).toHaveLength(0);
  expect(validDoc({ ...doc, nodes: [] })).toBe(true);
  expect(bookmarkTitle(fixture.nodes, group.target)).toBe(
    "그룹 · 출시 아이디어",
  );
  expect(
    bookmarkTitle(
      [{ ...fixture.nodes[0], type: "chart", text: '{"type":"table"}' }],
      item.target,
    ),
  ).toBe("데이터 시트");
  for (const invalid of [
    null,
    {},
    [null],
    [{ ...item, title: " " }],
    [{ ...item, title: "가".repeat(81) }],
    [{ ...item, target: { type: "view", id: "a" } }],
    [item, item],
    Array.from({ length: 101 }, (_, i) => ({ ...item, id: String(i) })),
  ]) {
    expect(validBookmarks(invalid)).toBe(false);
    expect(validDoc({ ...fixture, bookmarks: invalid })).toBe(false);
  }
});

test("item bookmarks can be renamed, survive reload and follow a moved item", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-a");
  await node.click();
  await page
    .getByRole("button", { name: "항목 북마크 추가", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "항목 북마크 해제", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const before = (await node.boundingBox())!;
  await page.mouse.move(before.x + 20, before.y + 20);
  await page.mouse.down();
  await page.mouse.move(before.x + 320, before.y + 220, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(
      async () => (await saved(page))?.nodes.find((item) => item.id === "a")?.x,
    )
    .toBe(430);
  await open(page);
  await panel(page)
    .getByRole("button", {
      name: "출시 아이디어 북마크 이름 변경",
      exact: true,
    })
    .click();
  await panel(page)
    .getByRole("textbox", { name: "북마크 이름", exact: true })
    .fill("다시 볼 아이디어");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await saved(page))?.bookmarks?.[0]?.title)
    .toBe("다시 볼 아이디어");
  await panel(page)
    .getByRole("button", {
      name: "다시 볼 아이디어 북마크 이름 변경",
      exact: true,
    })
    .click();
  await panel(page)
    .getByRole("textbox", { name: "북마크 이름", exact: true })
    .fill("취소할 이름");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeVisible();
  await expect(
    panel(page).getByRole("button", {
      name: "다시 볼 아이디어 북마크로 이동",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await open(page);
  await panel(page)
    .getByRole("button", { name: "북마크 닫기", exact: true })
    .click();
  await page.mouse.move(1100, 700);
  await page.mouse.wheel(3000, 2000);
  await expect(node).not.toBeInViewport();
  await open(page);
  await panel(page)
    .getByRole("button", {
      name: "다시 볼 아이디어 북마크로 이동",
      exact: true,
    })
    .click();
  await expect(panel(page)).toHaveCount(0);
  await expect(node).toBeInViewport();
  await expect(node).toHaveClass(/node-selected/);
  await page
    .getByRole("button", { name: "항목 북마크 해제", exact: true })
    .click();
  await expect.poll(async () => (await saved(page))?.bookmarks?.length).toBe(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await open(page);
  await panel(page)
    .getByRole("button", { name: "다시 볼 아이디어 북마크 삭제", exact: true })
    .click();
  await expect(panel(page).locator(".bookmark-row")).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await open(page);
  await expect(panel(page).locator(".bookmark-row")).toHaveCount(1);
});

test("selection targets are stable sets, stay independent of grouping and reject malformed IDs", () => {
  const target = { type: "selection" as const, itemIds: ["b", "a"] };
  const bookmark = { id: "selection", title: "선택한 항목", target };
  expect(validDoc({ ...fixture, bookmarks: [bookmark] })).toBe(true);
  expect(
    sameBookmarkTarget(target, { type: "selection", itemIds: ["a", "b"] }),
  ).toBe(true);
  expect(
    sameBookmarkTarget(target, { type: "selection", itemIds: ["a", "c"] }),
  ).toBe(false);
  expect(sameBookmarkTarget(target, { type: "group", id: "g" })).toBe(false);
  const doc = {
    ...fixture,
    nodes: [
      ...fixture.nodes.map((node) => ({
        ...node,
        groupId: "g",
        x: node.x + 5000,
      })),
      { ...fixture.nodes[0], id: "c", groupId: "g" },
    ],
  };
  expect(bookmarkItems(doc, target).map((item) => item.id)).toEqual(["a", "b"]);
  expect(bookmarkItems(doc, target)[0].x).toBe(5130);
  expect(
    bookmarkItems({ ...doc, nodes: doc.nodes.slice(1) }, target).map(
      (item) => item.id,
    ),
  ).toEqual(["b"]);
  for (const itemIds of [
    null,
    [],
    ["a"],
    ["a", "a"],
    ["a", ""],
    ["a", 123],
    Array.from({ length: 2001 }, (_, i) => String(i)),
  ]) {
    expect(
      validBookmarks([{ ...bookmark, target: { type: "selection", itemIds } }]),
    ).toBe(false);
  }
});

test("an ungrouped selection can be bookmarked, toggled and revisited after partial deletion", async ({
  page,
}) => {
  await seed(page);
  await page.locator("#node-a").click();
  await page.locator("#node-b").click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: "선택 북마크 추가", exact: true })
    .click();
  await expect
    .poll(async () => (await saved(page))?.bookmarks?.[0]?.target)
    .toEqual({ type: "selection", itemIds: ["a", "b"] });
  expect((await saved(page))?.nodes.every((item) => !item.groupId)).toBe(true);
  await page.keyboard.press("Escape");
  await page.locator("#node-b").click();
  await page.locator("#node-a").click({ modifiers: ["Shift"] });
  await page
    .getByRole("button", { name: "선택 북마크 해제", exact: true })
    .click();
  await expect.poll(async () => (await saved(page))?.bookmarks?.length).toBe(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect.poll(async () => (await saved(page))?.bookmarks?.length).toBe(1);
  await page.reload();
  await page.mouse.move(1100, 700);
  await page.mouse.wheel(3000, 2000);
  await open(page);
  const destination = panel(page).getByRole("button", {
    name: "선택 2개 · 출시 아이디어 북마크로 이동",
    exact: true,
  });
  await destination.click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
  await expect(page.locator("#node-a")).toBeInViewport();
  await expect(page.locator("#node-b")).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.locator("#node-a").click();
  await page.keyboard.press("Delete");
  await expect(page.locator("#node-a")).toHaveCount(0);
  await open(page);
  await expect(panel(page)).toContainText("선택 · 1/2개 항목");
  await expect(destination).toBeEnabled();
  await destination.click();
  await expect(page.locator("#node-b")).toHaveClass(/node-selected/);
  await page.keyboard.press("Delete");
  await open(page);
  await expect(panel(page)).toContainText("선택한 항목이 모두 삭제됐어요");
  await expect(destination).toBeDisabled();
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await open(page);
  await expect(destination).toBeEnabled();
});

test("group bookmarks navigate the entire group and recover after undoing ungroup", async ({
  page,
}) => {
  await seed(page);
  await page.locator("#node-a").click();
  await page.locator("#node-b").click({ modifiers: ["Shift"] });
  await page.getByRole("button", { name: "그룹화", exact: true }).click();
  await page
    .getByRole("button", { name: "그룹 북마크 추가", exact: true })
    .click();
  await expect
    .poll(async () => (await saved(page))?.bookmarks?.[0]?.target.type)
    .toBe("group");
  await page.keyboard.press("Escape");
  await page.mouse.move(1100, 700);
  await page.mouse.wheel(3000, 2000);
  await open(page);
  await panel(page)
    .getByRole("button", {
      name: "그룹 · 출시 아이디어 북마크로 이동",
      exact: true,
    })
    .click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
  await expect(page.locator("#node-a")).toBeInViewport();
  await expect(page.locator("#node-b")).toBeInViewport();
  await page.getByRole("button", { name: "그룹 해제", exact: true }).click();
  await open(page);
  await expect(panel(page)).toContainText("그룹이 해제되었거나 삭제됐어요");
  await expect(
    panel(page).getByRole("button", {
      name: "그룹 · 출시 아이디어 북마크로 이동",
      exact: true,
    }),
  ).toBeDisabled();
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await open(page);
  await expect(
    panel(page).getByRole("button", {
      name: "그룹 · 출시 아이디어 북마크로 이동",
      exact: true,
    }),
  ).toBeEnabled();
});

test("hidden and deleted targets stay distinguishable without affecting their layer settings", async ({
  page,
}) => {
  const doc: Doc = {
    ...fixture,
    layers: [
      { id: "default", name: "기본", visibility: "visible", locked: false },
      { id: "hidden", name: "보관", visibility: "hidden", locked: false },
    ],
    nodes: fixture.nodes.map((item) => ({ ...item, layerId: "hidden" })),
    bookmarks: [
      { id: "hidden", title: "보관된 그룹", target: { type: "item", id: "a" } },
      {
        id: "missing",
        title: "삭제된 항목",
        target: { type: "item", id: "missing" },
      },
    ],
  };
  await seed(page, doc);
  await open(page);
  await expect(panel(page)).toContainText("레이어가 숨겨져 있어요");
  await expect(panel(page)).toContainText("항목이 삭제됐어요");
  await expect(
    panel(page).getByRole("button", {
      name: "보관된 그룹 북마크로 이동",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    panel(page).getByRole("button", {
      name: "삭제된 항목 북마크로 이동",
      exact: true,
    }),
  ).toBeDisabled();
  await panel(page)
    .getByRole("button", { name: "삭제된 항목 북마크 삭제", exact: true })
    .click();
  await expect.poll(async () => (await saved(page))?.bookmarks?.length).toBe(1);
  expect((await saved(page))?.layers).toEqual(doc.layers);
});

for (const width of [320, 390, 768, 1440]) {
  test(`bookmark panel fits and supports selected targets at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await seed(page, {
      ...fixture,
      nodes: [{ ...fixture.nodes[0], x: 30, y: 210 }],
    });
    await page.locator("#node-a").click();
    await open(page);
    await panel(page)
      .getByRole("button", { name: "선택 항목 북마크", exact: true })
      .click();
    await expect(panel(page).locator(".bookmark-row")).toHaveCount(1);
    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    await page.screenshot({ path: `/tmp/whole-board-bookmarks-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "북마크", exact: true }),
    ).toBeFocused();
  });
}

test("bookmarks round-trip through JSON and share URLs and stay separate across boards", async ({
  page,
}) => {
  const bookmark: BoardBookmark = {
    id: "one",
    title: "자주 보는 항목",
    target: { type: "item", id: "a" },
  };
  const bookmarks: BoardBookmark[] = [
    bookmark,
    {
      id: "selection",
      title: "함께 볼 항목",
      target: { type: "selection", itemIds: ["a", "b"] },
    },
  ];
  await seed(page, { ...fixture, bookmarks });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /^JSON 파일/ }).click();
  const download = await pending;
  const fs = await import("node:fs/promises");
  const raw = await fs.readFile((await download.path())!, "utf8");
  expect(JSON.parse(raw).bookmarks).toEqual(bookmarks);
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (await readShareHash(
      new URL(await createShareUrl(doc)).hash,
    )) as Doc;
  });
  expect(shared.bookmarks).toEqual(bookmarks);
  expect(validDoc(shared)).toBe(true);
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .click();
  await page.getByRole("button", { name: "새 보드 시작", exact: true }).click();
  await open(page);
  await expect(panel(page).locator(".bookmark-row")).toHaveCount(0);
  await page.getByRole("textbox", { name: "보드 이름", exact: true }).click();
  await page.locator(".board-nav").filter({ hasText: fixture.title }).click();
  await open(page);
  await expect(panel(page).locator(".bookmark-row")).toHaveCount(2);
});

test("ordinary presentation allows read-only bookmark navigation and returns to editing", async ({
  page,
}) => {
  await seed(page, {
    ...fixture,
    bookmarks: [
      { id: "one", title: "아이디어", target: { type: "item", id: "a" } },
    ],
  });
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  await open(page);
  await expect(panel(page)).toBeVisible();
  await expect(
    panel(page).locator(".bookmark-action,.bookmark-selection,input"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator(".app.presentation")).toBeVisible();
  await open(page);
  await panel(page)
    .getByRole("button", { name: "아이디어 북마크로 이동" })
    .click();
  await expect(page.locator("#node-a")).toBeInViewport();
  await expect(page.locator(".node-selected")).toHaveCount(0);
  await expect.poll(async () => (await saved(page))?.bookmarks?.length).toBe(1);
  await page.keyboard.press("Escape");
  await open(page);
  await expect(
    panel(page).getByRole("button", { name: "아이디어 북마크 이름 변경" }),
  ).toBeVisible();
});

test("presentation shortcuts survive bookmark focus without creating shortcut-only focus rings", async ({
  page,
}) => {
  await seed(page, {
    ...fixture,
    bookmarks: [
      { id: "one", title: "아이디어", target: { type: "item", id: "a" } },
    ],
  });
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  const world = page.locator(".world");
  const initial = await world.getAttribute("style");
  await open(page);
  const close = panel(page).getByRole("button", {
    name: "북마크 닫기",
    exact: true,
  });
  await expect(close).toBeFocused();
  await page.keyboard.press("+");
  await expect(world).not.toHaveAttribute("style", initial!);
  await expect(close).toHaveCSS("outline-style", "none");
  await page.keyboard.press("0");
  await expect(world).toHaveAttribute("style", initial!);
  await expect(panel(page)).toBeVisible();
  await close.click();
  const trigger = page.getByRole("button", { name: "북마크", exact: true });
  await expect(trigger).toBeFocused();
  await page.keyboard.press("+");
  await expect(world).not.toHaveAttribute("style", initial!);
  await page.keyboard.press("0");
  await expect(world).toHaveAttribute("style", initial!);
  await expect(trigger).toHaveCSS("outline-style", "none");
  // Native keyboard activation remains available for focused controls.
  await trigger.press("Space");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await trigger.press("Enter");
  await expect(panel(page)).toBeVisible();
});

for (const presentation of [false, true]) {
  test(`1 toggles bookmarks without trapping shortcuts in ${presentation ? "presentation" : "editing"}`, async ({
    page,
  }) => {
    await seed(page);
    if (presentation)
      await page
        .getByRole("button", { name: "발표 모드", exact: true })
        .click();
    await page.keyboard.press("1");
    await expect(panel(page)).toBeVisible();
    await expect(
      panel(page).getByRole("button", { name: "북마크 닫기" }),
    ).toBeFocused();
    // Holding the shortcut must not repeatedly open and close the panel.
    await page.locator("body").dispatchEvent("keydown", {
      code: "Digit1",
      key: "1",
      repeat: true,
    });
    await expect(panel(page)).toBeVisible();
    // Physical digit keys also work when the input method reports Process.
    await page
      .locator("body")
      .dispatchEvent("keydown", { code: "Digit1", key: "Process" });
    await expect(panel(page)).toHaveCount(0);
    const trigger = page.getByRole("button", { name: "북마크", exact: true });
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS("outline-style", "none");
    await page.keyboard.press("0");
    await page.keyboard.press("1");
    await expect(panel(page)).toBeVisible();
    if (!presentation) {
      await page.keyboard.press("Escape");
      await page.locator("#node-a").click();
      await page.keyboard.press("b");
      await expect(page.locator(".canvas")).toHaveClass(/tool-path/);
      const title = page.getByRole("textbox", {
        name: "보드 이름",
        exact: true,
      });
      await title.focus();
      await title.press("1");
      await expect(panel(page)).toHaveCount(0);
    }
  });
}

for (const presentation of [false, true]) {
  test(`bookmark arrows select available destinations in ${presentation ? "presentation" : "editing"}`, async ({
    page,
  }) => {
    await seed(page, {
      ...fixture,
      bookmarks: [
        { id: "one", title: "아이디어", target: { type: "item", id: "a" } },
        {
          id: "missing",
          title: "삭제됨",
          target: { type: "item", id: "missing" },
        },
        { id: "two", title: "계획", target: { type: "item", id: "b" } },
      ],
    });
    if (presentation)
      await page
        .getByRole("button", { name: "발표 모드", exact: true })
        .click();
    await page.keyboard.press("1");
    const first = panel(page).getByRole("button", {
      name: "아이디어 북마크로 이동",
    });
    const last = panel(page).getByRole("button", {
      name: "계획 북마크로 이동",
    });
    await page.keyboard.press("ArrowDown");
    await expect(first).toBeFocused();
    await expect(first).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("ArrowDown");
    await expect(last).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(first).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(last).toBeFocused();
    await page.keyboard.press("Home");
    await expect(first).toBeFocused();
    await page.keyboard.press("End");
    await expect(last).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator("#node-b")).toBeInViewport();
    if (presentation)
      await expect(page.locator(".app")).toHaveClass(/presentation/);
    else {
      await page.keyboard.press("1");
      await panel(page)
        .getByRole("button", { name: "아이디어 북마크 이름 변경" })
        .click();
      const editor = panel(page).getByRole("textbox", {
        name: "북마크 이름",
        exact: true,
      });
      await editor.press("ArrowDown");
      await expect(editor).toBeFocused();
    }
  });
}
