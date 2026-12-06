import { changeSheetStructure } from "../src/lib/sheet-structure";
import { promises as fs } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";
import { chartError, DEFAULT_CHART, readChart } from "../src/lib/chart";

async function paste(target: Locator, text: string) {
  await target.evaluate((el, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
  }, text);
}

test("sheets accept raw text, blanks and unused graph mappings", () => {
  const sheet = {
    ...DEFAULT_CHART,
    type: "table",
    data: [
      ["이름", "값"],
      ["팀 A", "진행 중"],
      ["팀 B", ""],
    ],
    series: [],
  };
  expect(chartError(readChart(JSON.stringify(sheet)))).toBeNull();
  expect(chartError({ ...sheet, type: "bar", series: [1] })).toContain("숫자");
});

test("new sheets support inline edits, cancel, undo, range paste, reload and safe SVG export", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  const type = dialog.getByRole("combobox", { name: "표시 유형", exact: true });
  await expect(type).toHaveValue("table");
  await expect(
    dialog.getByRole("checkbox", { name: "범례 표시", exact: true }),
  ).toHaveCount(0);
  await paste(
    dialog.getByRole("textbox", { name: "1행 1열", exact: true }),
    "이름\t진행 상태\t예산\n팀 A\t검토 중\t1,200\n팀 B\t\t0007",
  );
  await dialog
    .getByRole("textbox", { name: "시트 제목", exact: true })
    .fill("프로젝트 현황");
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  const cell = node.getByRole("textbox", { name: "2행 2열", exact: true });
  await expect(node.locator("svg.data-chart")).toHaveCount(0);
  await expect(
    node.getByRole("textbox", { name: "3행 3열", exact: true }),
  ).toHaveValue("0007");
  await cell.fill("완료 <확정>");
  await cell.press("Enter");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(cell).toHaveValue("검토 중");
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect(cell).toHaveValue("완료 <확정>");
  await cell.fill("취소할 변경");
  await cell.press("Escape");
  await expect(cell).toHaveValue("완료 <확정>");
  const header = node.getByRole("textbox", { name: "1행 2열", exact: true });
  await header.fill("상태");
  await header.press("Tab");
  await expect(
    node.getByRole("textbox", { name: "1행 3열", exact: true }),
  ).toBeFocused();
  await paste(
    node.getByRole("textbox", { name: "3행 2열", exact: true }),
    "대기\t900\n보류\t500",
  );
  await expect(
    node.getByRole("textbox", { name: "4행 2열", exact: true }),
  ).toHaveValue("보류");
  await node.locator("h3").dblclick();
  await type.selectOption("bar");
  await expect(
    dialog.getByRole("button", { name: "시트 적용", exact: true }),
  ).toBeDisabled();
  await type.selectOption("table");
  await expect(
    dialog.getByRole("button", { name: "시트 적용", exact: true }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const n = JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.nodes.find((n: { type: string }) => n.type === "chart");
        return n ? JSON.parse(n.text).data[3]?.[1] : null;
      }),
    )
    .toBe("보류");
  await page.reload();
  await expect(cell).toHaveValue("완료 <확정>");
  await expect(header).toHaveValue("상태");
  await page.screenshot({ path: "/tmp/whole-board-data-sheet.png" });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded,
    svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).toContain("완료 &lt;확정&gt;");
  expect(svg).not.toContain("<textarea");
  expect(
    await page.evaluate(
      (svg) =>
        !new DOMParser()
          .parseFromString(svg, "image/svg+xml")
          .querySelector("parsererror"),
      svg,
    ),
  ).toBe(true);
});

test("mobile sheets scroll inside the card without moving the board and remain editable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (sheet) =>
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "sheet",
          boards: [
            {
              id: "sheet",
              doc: {
                title: "데이터 시트",
                nodes: [
                  {
                    id: "sheet",
                    type: "chart",
                    x: 20,
                    y: 160,
                    w: 330,
                    h: 260,
                    text: JSON.stringify(sheet),
                    color: "#ffffff",
                  },
                ],
                edges: [],
              },
              view: { x: 0, y: 0, zoom: 1 },
            },
          ],
        }),
      ),
    {
      ...DEFAULT_CHART,
      type: "table",
      data: [
        ["이름", "값", "비고", "담당"],
        ...Array.from({ length: 30 }, (_, i) => [
          `항목 ${i + 1}`,
          String(i),
          "확인",
          "팀 A",
        ]),
      ],
    },
  );
  await page.goto("/");
  const node = page.locator("#node-sheet"),
    scroll = node.locator(".data-sheet-scroll");
  const first = node.getByRole("textbox", { name: "2행 1열", exact: true });
  await first.fill("모바일 수정");
  await first.press("Enter");
  await expect(first).toHaveValue("모바일 수정");
  const before = await page.locator(".world").getAttribute("style"),
    box = (await scroll.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 50);
  await page.mouse.wheel(0, 200);
  await expect
    .poll(() => scroll.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.locator(".world").getAttribute("style")).toBe(before);
  await page.mouse.wheel(180, 0);
  await expect
    .poll(() => scroll.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await page.screenshot({ path: "/tmp/whole-board-data-sheet-mobile.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("sheet structure controls and content fitting follow added rows and columns", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  const action = async (name: string) => {
    const target = name.includes("열")
      ? node.locator("thead textarea").last()
      : node.locator("tbody tr").last().locator("textarea").first();
    await target.click({ button: "right" });
    await page
      .getByRole("menu", { name: "데이터 시트 메뉴", exact: true })
      .getByRole("menuitem", { name, exact: true })
      .click();
  };
  await node.locator("h3").click();
  await expect(node.locator(".data-sheet-view button")).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "내용 자동 맞춤", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "가로·높이 맞춤", exact: true })
    .click();
  const geometry = () =>
    node.evaluate((el) => ({
      w: (el as HTMLElement).offsetWidth,
      h: (el as HTMLElement).offsetHeight,
    }));
  await expect(node).toHaveAttribute("data-auto-fit", "both");
  const fitted = await geometry();
  const scroll = node.locator(".data-sheet-scroll");
  await expect
    .poll(() =>
      scroll.evaluate((el) =>
        Math.max(
          el.scrollHeight - el.clientHeight,
          el.scrollWidth - el.clientWidth,
        ),
      ),
    )
    .toBeLessThanOrEqual(3);
  await action("아래에 행 추가");
  const added = node.getByRole("textbox", { name: "6행 1열", exact: true });
  await expect(added).toBeFocused();
  await expect
    .poll(async () => (await geometry()).h)
    .toBeGreaterThan(fitted.h + 25);
  await page.keyboard.type("새 행");
  await page.keyboard.press("Enter");
  await expect(added).toHaveValue("새 행");
  await action("오른쪽에 열 추가");
  const header = node.getByRole("textbox", { name: "1행 4열", exact: true });
  await expect(header).toBeFocused();
  await expect
    .poll(async () => (await geometry()).w)
    .toBeGreaterThan(fitted.w + 70);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("비고");
  await page.keyboard.press("Enter");
  await action("현재 열 삭제");
  await expect(header).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(header).toHaveValue("비고");
  await action("현재 행 삭제");
  await expect(added).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(added).toHaveValue("새 행");
  await node.locator("h3").click();
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect(node).toHaveAttribute("data-auto-fit", "width");
  const widthOnly = await geometry();
  await action("아래에 행 추가");
  await expect(
    node.getByRole("textbox", { name: "7행 1열", exact: true }),
  ).toBeFocused();
  expect((await geometry()).h).toBe(widthOnly.h);
  await node.locator("h3").click();
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await geometry()).h)
    .toBeGreaterThan(widthOnly.h);
  await page.screenshot({ path: "/tmp/whole-board-sheet-structure.png" });
});

test("inspector view buttons preserve data and the last chart type, with inline guidance for invalid charts", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  const inspector = page.locator(".sheet-inspector");
  await page.getByRole("button", { name: "차트로 전환", exact: true }).click();
  await expect(node.locator("svg.data-chart")).toHaveAttribute(
    "aria-label",
    /막대 차트/,
  );
  await page
    .getByRole("button", { name: "데이터 시트 편집", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("line");
  await dialog.getByRole("button", { name: "시트 적용", exact: true }).click();
  await page.getByRole("button", { name: "시트로 전환", exact: true }).click();
  await expect(
    node.getByRole("textbox", { name: "2행 2열", exact: true }),
  ).toHaveValue("120");
  await page.getByRole("button", { name: "차트로 전환", exact: true }).click();
  await expect(node.locator("svg.data-chart")).toHaveAttribute(
    "aria-label",
    /선 차트/,
  );
  await page.getByRole("button", { name: "시트로 전환", exact: true }).click();
  const cell = node.getByRole("textbox", { name: "2행 2열", exact: true });
  await cell.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("확인 중");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "차트로 전환", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("숫자");
  await expect(cell).toHaveValue("확인 중");
  await expect(
    page.getByRole("button", { name: "차트로 전환", exact: true }),
  ).toBeVisible();
});

test("row numbers are configurable in the inspector, persist and export without changing data columns", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart"),
    inspector = page.locator(".sheet-inspector");
  await expect(node.locator(".data-sheet-view button")).toHaveCount(0);
  await expect(node.locator("tbody th[scope=row]")).toHaveCount(4);
  await inspector
    .getByRole("checkbox", { name: "줄번호 표시", exact: true })
    .uncheck();
  await expect(node.locator("tbody th[scope=row]")).toHaveCount(0);
  await expect(node.locator("thead th")).toHaveCount(3);
  await expect(
    node.getByRole("textbox", { name: "2행 2열", exact: true }),
  ).toHaveValue("120");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator("tbody th[scope=row]")).toHaveCount(4);
  await node.locator("h3").click();
  await inspector
    .getByRole("checkbox", { name: "줄번호 표시", exact: true })
    .uncheck();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const node = JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.nodes.find((node: { type: string }) => node.type === "chart");
        return node ? JSON.parse(node.text).showRowNumbers : null;
      }),
    )
    .toBe(false);
  await page.reload();
  await expect(node.locator("tbody th[scope=row]")).toHaveCount(0);
  await node.locator("h3").click();
  await expect(
    inspector.getByRole("checkbox", { name: "줄번호 표시", exact: true }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "데이터 시트 편집", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  await expect(
    dialog.getByRole("checkbox", { name: "줄번호 표시", exact: true }),
  ).not.toBeChecked();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await page.screenshot({ path: "/tmp/whole-board-sheet-inspector.png" });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded,
    svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).not.toContain('scope="row"');
  expect(svg).toContain("120");
});

test("column changes keep chart references attached to their data and mark deleted axes missing", () => {
  const sheet = { ...DEFAULT_CHART, type: "table" as const };
  const inserted = changeSheetStructure(sheet, "column-left", 1, 1).sheet;
  expect(inserted.data[0]).toEqual(["월", "열 4", "매출", "목표"]);
  expect(inserted.series).toEqual([2, 3]);
  expect(inserted.data[1][inserted.series[0]]).toBe("120");
  expect(
    chartError(readChart(JSON.stringify({ ...inserted, type: "bar" }))),
  ).toBeNull();
  const deleted = changeSheetStructure(inserted, "delete-column", 1, 2).sheet;
  expect(deleted.series).toEqual([2]);
  expect(deleted.data[1][deleted.series[0]]).toBe("100");
  const noAxis = changeSheetStructure(sheet, "delete-column", 1, 0).sheet;
  expect(
    chartError(readChart(JSON.stringify({ ...noAxis, type: "bar" }))),
  ).toContain("가로축");
  expect(() => changeSheetStructure(sheet, "delete-row", 0, 0)).toThrow(
    "머리글",
  );
});

test("context menu inserts and deletes the clicked middle row and column with hidden row numbers", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  await page
    .locator(".sheet-inspector")
    .getByRole("checkbox", { name: "줄번호 표시", exact: true })
    .uncheck();
  const action = async (cell: string, name: string) => {
    await node
      .getByRole("textbox", { name: cell, exact: true })
      .click({ button: "right" });
    await page
      .getByRole("menu", { name: "데이터 시트 메뉴", exact: true })
      .getByRole("menuitem", { name, exact: true })
      .click();
  };
  await action("3행 1열", "위에 행 추가");
  const insertedRow = node.getByRole("textbox", {
    name: "3행 1열",
    exact: true,
  });
  await expect(insertedRow).toBeFocused();
  await insertedRow.fill("새 중간행");
  await insertedRow.press("Enter");
  await expect(
    node.getByRole("textbox", { name: "4행 1열", exact: true }),
  ).toHaveValue("2월");
  await expect(
    node.getByRole("textbox", { name: "6행 1열", exact: true }),
  ).toHaveValue("4월");
  await action("4행 1열", "현재 행 삭제");
  await expect(
    node.getByRole("textbox", { name: "4행 1열", exact: true }),
  ).toHaveValue("3월");
  await expect(
    node.getByRole("textbox", { name: "5행 1열", exact: true }),
  ).toHaveValue("4월");
  await expect(insertedRow).toHaveValue("새 중간행");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(
    node.getByRole("textbox", { name: "4행 1열", exact: true }),
  ).toHaveValue("2월");
  await action("1행 2열", "왼쪽에 열 추가");
  await expect(
    node.getByRole("textbox", { name: "1행 3열", exact: true }),
  ).toHaveValue("매출");
  await expect(
    node.getByRole("textbox", { name: "1행 4열", exact: true }),
  ).toHaveValue("목표");
  await expect(
    node.getByRole("textbox", { name: "2행 3열", exact: true }),
  ).toHaveValue("120");
  await action("1행 3열", "현재 열 삭제");
  await expect(
    node.getByRole("textbox", { name: "1행 3열", exact: true }),
  ).toHaveValue("목표");
  await expect(
    node.getByRole("textbox", { name: "2행 3열", exact: true }),
  ).toHaveValue("100");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(
    node.getByRole("textbox", { name: "1행 3열", exact: true }),
  ).toHaveValue("매출");
  await node
    .getByRole("textbox", { name: "1행 1열", exact: true })
    .click({ button: "right" });
  const menu = page.getByRole("menu", {
    name: "데이터 시트 메뉴",
    exact: true,
  });
  await expect(
    menu.getByRole("menuitem", { name: "현재 행 삭제", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await node
    .getByRole("textbox", { name: "3행 1열", exact: true })
    .click({ button: "right" });
  await page.screenshot({ path: "/tmp/whole-board-sheet-context-menu.png" });
  await node.locator("h3").click();
  await expect(menu).toHaveCount(0);
});

test("sheet arrow, Enter and Tab navigation commits values without moving the board", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  const cell = (row: number, column: number) =>
    node.getByRole("textbox", { name: `${row}행 ${column}열`, exact: true });
  const before = await page.locator(".world").getAttribute("style");
  await cell(2, 2).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("321");
  await page.keyboard.press("ArrowRight");
  await expect(cell(2, 3)).toBeFocused();
  await expect(cell(2, 2)).toHaveValue("321");
  await page.keyboard.type("654");
  await page.keyboard.press("Enter");
  await expect(cell(3, 3)).toBeFocused();
  await expect(cell(2, 3)).toHaveValue("654");
  await page.keyboard.type("987");
  await page.keyboard.press("ArrowLeft");
  await expect(cell(3, 2)).toBeFocused();
  await expect(cell(3, 3)).toHaveValue("987");
  await page.keyboard.press("Shift+Enter");
  await expect(cell(2, 2)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(cell(1, 2)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(cell(2, 2)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cell(2, 3)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cell(3, 1)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cell(2, 3)).toBeFocused();
  expect(await page.locator(".world").getAttribute("style")).toBe(before);
  await cell(2, 1).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("첫 줄");
  await page.keyboard.press("Alt+Enter");
  await page.keyboard.type("둘째 줄");
  await page.keyboard.press("Enter");
  await expect(cell(3, 1)).toBeFocused();
  await expect(cell(2, 1)).toHaveValue("첫 줄\n둘째 줄");
  await cell(2, 2).click();
  await page.keyboard.press("F2");
  await page.keyboard.press("ArrowLeft");
  await expect(cell(2, 2)).toBeFocused();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const node = JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.nodes.find((node: { type: string }) => node.type === "chart");
        return node ? JSON.parse(node.text).data[1][1] : null;
      }),
    )
    .toBe("321");
});

test("sheet font size follows board defaults and supports overrides, undo, preview and export", async ({
  page,
}) => {
  await page.addInitScript((sheet) => {
    if (sessionStorage.getItem("sheet-font-seeded")) return;
    sessionStorage.setItem("sheet-font-seeded", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "시트 글자 크기",
        nodes: [
          {
            id: "sheet",
            type: "chart",
            x: 180,
            y: 160,
            w: 650,
            h: 360,
            text: JSON.stringify({ ...sheet, type: "table" }),
            color: "#ffffff",
          },
        ],
        edges: [],
      }),
    );
  }, DEFAULT_CHART);
  await page.goto("/");
  const node = page.locator("#node-sheet");
  const cell = node.getByRole("textbox", { name: "2행 1열", exact: true });
  const header = node.getByRole("textbox", { name: "1행 1열", exact: true });
  await node.locator("h3").click();
  const size = page
    .locator(".inspector")
    .getByRole("spinbutton", { name: "글자", exact: true });
  await expect(size).toHaveValue("12");
  await expect(cell).toHaveCSS("font-size", "12px");
  await size.fill("24");
  await size.press("Enter");
  await expect(cell).toHaveCSS("font-size", "24px");
  await expect(header).toHaveCSS("font-size", "24px");
  await expect(node.locator("h3")).toHaveCSS("font-size", "31.2px");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(cell).toHaveCSS("font-size", "12px");
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect(cell).toHaveCSS("font-size", "24px");
  await node.locator("h3").click();
  await page
    .getByRole("button", { name: "데이터 시트 편집", exact: true })
    .click();
  await expect(page.locator(".chart-live-preview .data-sheet-view")).toHaveCSS(
    "font-size",
    "24px",
  );
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0]
            .fontSize,
      ),
    )
    .toBe(24);
  await page.reload();
  await expect(cell).toHaveCSS("font-size", "24px");
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded;
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(
    await page.evaluate(
      (svg) =>
        new DOMParser()
          .parseFromString(svg, "image/svg+xml")
          .querySelector<HTMLElement>(".data-sheet-view")!.style.fontSize,
      svg,
    ),
  ).toBe("24px");
  await node.locator("h3").click();
  await page
    .getByRole("button", { name: "보드 기본값 사용", exact: true })
    .click();
  await expect(cell).toHaveCSS("font-size", "12px");
});
