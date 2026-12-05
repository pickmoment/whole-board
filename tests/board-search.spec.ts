import { expect, test, type Page } from "@playwright/test";
import type { Doc, Item } from "../src/lib/board-types";
import {
  matchesBoardSearch,
  searchExcerpt,
  searchType,
} from "../src/lib/board-search";

const node = (
  id: string,
  type: Item["type"],
  text: string,
  extra: Partial<Item> = {},
): Item => ({
  id,
  type,
  text,
  x: 150,
  y: 160,
  w: 280,
  h: 150,
  color: "#ffffff",
  ...extra,
});
const fixture: Doc = {
  title: "검색 테스트",
  layers: [
    {
      id: "default",
      name: "기본 레이어",
      visibility: "visible",
      locked: false,
    },
    { id: "hidden", name: "보관", visibility: "hidden", locked: false },
    { id: "locked", name: "참고", visibility: "visible", locked: true },
  ],
  nodes: [
    node("text", "text", "출시 일정 ALPHA"),
    node("tree", "text", "프로젝트\n  출시 계획\n    사용자 조사", {
      variant: "tree",
      x: 5000,
      y: 4000,
    }),
    node("sticky", "sticky", "출시 점검"),
    node("hidden", "text", "출시 비공개", { layerId: "hidden" }),
    node("locked", "text", "출시 참고", {
      layerId: "locked",
      x: -3000,
      y: -3000,
    }),
    node("shape", "rect", ""),
    node("column", "frame", "출시 컬럼", { variant: "column" }),
  ],
  edges: [],
};
async function seed(page: Page, doc = fixture) {
  await page.addInitScript((doc) => {
    if (sessionStorage.getItem("search-seeded")) return;
    sessionStorage.setItem("search-seeded", "1");
    localStorage.setItem("thoughtspace-board", JSON.stringify(doc));
  }, doc);
  await page.goto("/");
}
const panel = (page: Page) =>
  page.getByRole("region", { name: "보드 검색", exact: true });
const results = (page: Page) => panel(page).locator(".board-search-result");
const open = (page: Page) =>
  page.getByRole("button", { name: "보드 검색", exact: true }).click();

test("search normalizes text, combines keywords and distinguishes outline variants", () => {
  expect(matchesBoardSearch(fixture.nodes[0], " alpha   출시 ", ["text"])).toBe(
    true,
  );
  expect(matchesBoardSearch(fixture.nodes[0], "출시 없음", [])).toBe(false);
  expect(matchesBoardSearch(fixture.nodes[1], "사용자", ["tree"])).toBe(true);
  expect(matchesBoardSearch(fixture.nodes[1], "", ["text"])).toBe(false);
  expect(
    matchesBoardSearch(fixture.nodes[0], "출시".normalize("NFD"), []),
  ).toBe(true);
  expect(searchType(fixture.nodes[6])).toBe("column");
  expect(matchesBoardSearch(fixture.nodes[1], "출시", ["tree", "sticky"])).toBe(
    true,
  );
  expect(matchesBoardSearch(fixture.nodes[2], "출시", ["tree", "sticky"])).toBe(
    true,
  );
  expect(matchesBoardSearch(fixture.nodes[0], "출시", ["tree", "sticky"])).toBe(
    false,
  );
  expect(searchExcerpt("가".repeat(250) + "사용자 조사", "사용자")).toContain(
    "사용자 조사",
  );
});

for (const mobile of [false, true]) {
  test(`search combines content and type filters and locates results (${mobile ? "mobile" : "desktop"})`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await seed(page);
    await open(page);
    const query = panel(page).getByRole("searchbox", {
      name: "보드 내용 검색",
    });
    await expect(query).toBeFocused();
    await expect(results(page)).toHaveCount(7);
    const types = panel(page).getByRole("group", { name: "검색 유형" });
    await expect(types.getByRole("button")).toHaveCount(6);
    await expect(
      types.getByRole("button", { name: "마인드맵", exact: false }),
    ).toHaveCount(0);
    await query.fill("출시");
    await expect(results(page)).toHaveCount(6);
    await types
      .getByRole("button", { name: "트리 메모 1", exact: true })
      .click();
    await types
      .getByRole("button", { name: "스티키 노트 1", exact: true })
      .click();
    await expect(results(page)).toHaveCount(2);
    await expect(types.getByRole("button", { pressed: true })).toHaveCount(2);
    await types
      .getByRole("button", { name: "트리 메모 1", exact: true })
      .click();
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("출시 점검");
    await types
      .getByRole("button", { name: "스티키 노트 1", exact: true })
      .click();
    await expect(results(page)).toHaveCount(6);
    await expect(
      types.getByRole("button", { name: "전체 7", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await panel(page)
      .getByRole("group", { name: "검색 유형" })
      .getByRole("button", { name: "트리 메모 1", exact: true })
      .click();
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("사용자 조사");
    await query.fill("없는 검색어");
    await expect(types.getByRole("button")).toHaveCount(6);
    await expect(results(page)).toHaveCount(0);
    await expect(panel(page).getByRole("status")).toHaveText("0개의 검색 결과");
    await expect(panel(page)).toContainText("일치하는 항목이 없습니다");
    await panel(page)
      .getByRole("button", { name: "초기화", exact: true })
      .click();
    await expect(query).toHaveValue("");
    await expect(results(page)).toHaveCount(7);
    await panel(page)
      .getByRole("group", { name: "검색 유형" })
      .getByRole("button", { name: "트리 메모 1", exact: true })
      .click();
    await query.fill("사용자");
    const bounds = (await panel(page).boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.screenshot({
      path: `/tmp/whole-board-search-${mobile ? "mobile" : "desktop"}.png`,
    });
    await results(page).click();
    await expect(panel(page)).toHaveCount(0);
    const item = page.locator("#node-tree");
    await expect(item).toHaveClass(/selected/);
    await expect(item).toBeInViewport();
    await expect(page.locator(".canvas")).toBeFocused();
    await expect(
      page.getByRole("button", { name: "보드 검색", exact: true }),
    ).not.toBeFocused();
    await open(page);
    await expect(panel(page).getByRole("searchbox")).toHaveValue("사용자");
    await expect(
      panel(page)
        .getByRole("group", { name: "검색 유형" })
        .getByRole("button", { name: "트리 메모 1", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await panel(page).getByRole("searchbox").press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator(".canvas")).toBeFocused();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes
              .length,
        ),
      )
      .toBe(7);
  });
}

test("search respects layer locks and visibility, and keyboard shortcuts do not edit results", async ({
  page,
}) => {
  await seed(page);
  await page.keyboard.press("Control+f");
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("searchbox").fill("출시");
  await expect(results(page).filter({ hasText: "출시 비공개" })).toBeDisabled();
  await expect(results(page).filter({ hasText: "출시 비공개" })).toContainText(
    "숨김",
  );
  const locked = results(page).filter({ hasText: "출시 참고" });
  await expect(locked).toContainText("잠김");
  await locked.focus();
  await locked.press("Control+f");
  await expect(panel(page).getByRole("searchbox")).toBeFocused();
  await expect(panel(page).getByRole("searchbox")).toHaveValue("출시");
  await locked.focus();
  await locked.press("Delete");
  await expect(results(page)).toHaveCount(6);
  await locked.press("Enter");
  await expect(page.locator("#node-locked")).toBeInViewport();
  await expect(page.locator("#node-locked")).not.toHaveClass(/selected/);
  await open(page);
  await page.getByRole("button", { name: "레이어", exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "레이어 관리" })).toBeVisible();
  await open(page);
  await expect(page.getByRole("region", { name: "레이어 관리" })).toHaveCount(
    0,
  );
});

test("empty boards have an empty search state", async ({ page }) => {
  await seed(page, { title: "빈 보드", nodes: [], edges: [] });
  await open(page);
  await expect(panel(page).getByRole("status")).toHaveText("0개의 검색 결과");
  await expect(panel(page)).toContainText("일치하는 항목이 없습니다");
  await expect(
    panel(page).getByRole("group", { name: "검색 유형" }).getByRole("button"),
  ).toHaveCount(1);
});

test("arrow keys navigate visible search results and Enter selects without leaving the search field", async ({
  page,
}) => {
  await seed(page);
  await open(page);
  const query = panel(page).getByRole("searchbox");
  const active = () => panel(page).getByRole("option", { selected: true });
  await query.fill("출시");
  await query.press("ArrowDown");
  await expect(active()).toContainText("출시 일정 ALPHA");
  await expect(query).toBeFocused();
  await expect(query).toHaveAttribute(
    "aria-activedescendant",
    (await active().getAttribute("id"))!,
  );
  await query.press("ArrowUp");
  await expect(active()).toContainText("출시 일정 ALPHA");
  await query.press("ArrowDown");
  await expect(active()).toContainText("사용자 조사");
  await query.press("ArrowDown");
  await expect(active()).toContainText("출시 점검");
  await query.press("ArrowDown");
  await expect(active()).toContainText("출시 참고");
  await query.press("ArrowDown");
  await query.press("ArrowDown");
  await expect(active()).toContainText("출시 컬럼");
  await query.press("ArrowUp");
  await expect(active()).toContainText("출시 참고");
  await query.press("ArrowUp");
  await expect(active()).toContainText("출시 점검");
  await query.press("Enter");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator("#node-sticky")).toHaveClass(/selected/);
  await expect(page.locator("#node-sticky")).toBeInViewport();
  await expect(page.locator(".canvas")).toBeFocused();
});

test("search and type changes reset keyboard selection and empty or hidden-only results cannot be selected", async ({
  page,
}) => {
  await seed(page);
  await open(page);
  const query = panel(page).getByRole("searchbox");
  const active = () => panel(page).getByRole("option", { selected: true });
  await query.fill("출시");
  await query.press("ArrowUp");
  await expect(active()).toContainText("출시 컬럼");
  await query.fill("사용자");
  await expect(active()).toHaveCount(0);
  await query.press("ArrowDown");
  await expect(active()).toContainText("사용자 조사");
  await panel(page)
    .getByRole("group", { name: "검색 유형" })
    .getByRole("button", { name: "스티키 노트 1", exact: true })
    .click();
  await expect(active()).toHaveCount(0);
  await query.focus();
  await query.press("ArrowDown");
  await query.press("Enter");
  await expect(panel(page)).toBeVisible();
  await panel(page)
    .getByRole("button", { name: "초기화", exact: true })
    .click();
  await query.fill("비공개");
  await query.press("ArrowDown");
  await query.press("ArrowUp");
  await query.press("Enter");
  await expect(active()).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await query.fill("사용자");
  await query.press("Enter");
  await expect(page.locator("#node-tree")).toHaveClass(/selected/);
});

test("keyboard navigation scrolls long result lists and also works from a focused result", async ({
  page,
}) => {
  await seed(page, {
    title: "긴 검색 목록",
    nodes: Array.from({ length: 35 }, (_, i) =>
      node(`result-${i}`, "text", `검색 항목 ${i + 1}`),
    ),
    edges: [],
  });
  await open(page);
  const query = panel(page).getByRole("searchbox");
  await query.fill("검색");
  await results(page).first().focus();
  await results(page).first().press("ArrowDown");
  await expect(query).toBeFocused();
  await expect(
    panel(page).getByRole("option", { selected: true }),
  ).toContainText("검색 항목 2");
  for (let i = 0; i < 33; i++) await query.press("ArrowDown");
  const last = results(page).last();
  await expect(last).toHaveAttribute("aria-selected", "true");
  expect(
    await panel(page)
      .locator(".board-search-results")
      .evaluate((element) => element.scrollTop),
  ).toBeGreaterThan(0);
  await expect
    .poll(() =>
      last.evaluate((row) => {
        const item = row.getBoundingClientRect();
        const list = row.closest('[role="listbox"]')!.getBoundingClientRect();
        return item.bottom <= list.bottom + 1;
      }),
    )
    .toBe(true);
  await page.screenshot({ path: "/tmp/whole-board-search-keyboard.png" });
  await query.press("Enter");
  await expect(page.locator("#node-result-34")).toHaveClass(/selected/);
});

test("the active search result stays visible when rows or the viewport resize", async ({
  page,
}) => {
  await seed(page, {
    title: "검색 목록 크기 변경",
    nodes: Array.from({ length: 35 }, (_, index) =>
      node(`resize-${index}`, "text", `검색 항목 ${index + 1}`),
    ),
    edges: [],
  });
  await open(page);
  await panel(page).getByRole("searchbox").fill("검색");
  const last = results(page).last();
  await last.focus();
  await expect(last).toHaveAttribute("aria-selected", "true");
  await panel(page).getByRole("searchbox").focus();
  // Model a font/layout change while focus remains in the query input.
  await page.addStyleTag({
    content:
      ".board-search-results{overflow-anchor:none}.board-search .board-search-result{padding-top:30px;padding-bottom:30px}",
  });
  const visible = () =>
    last.evaluate((row) => {
      const item = row.getBoundingClientRect();
      const list = row.closest('[role="listbox"]')!.getBoundingClientRect();
      return item.top >= list.top - 1 && item.bottom <= list.bottom + 1;
    });
  await expect.poll(visible).toBe(true);
  await page.setViewportSize({ width: 1000, height: 600 });
  await expect.poll(visible).toBe(true);
});
