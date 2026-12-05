import { CANDLE_EXAMPLE } from "../src/lib/chart-examples";
import { promises as fs } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";
import {
  boxSummary,
  chartError,
  chartNumber,
  CHART_TYPES,
  DEFAULT_CHART,
  histogram,
  parseChartSheet,
  readChart,
  sheetText,
} from "../src/lib/chart";
import { validDoc } from "../src/lib/board-document";

test("spreadsheet parser preserves quoted TSV/CSV cells, newlines, empty cells and thousands separators", () => {
  const rows = [
    ["항목", "실적", "메모"],
    ["A, B", "1,200", '두 줄\n"인용"'],
    ["탭\t이름", "-23.5", ""],
  ];
  expect(parseChartSheet(sheetText(rows) + "\r\n")).toEqual(rows);
  expect(parseChartSheet('\uFEFF항목,실적\r\n"A, B","1,200"\r\nC,-2')).toEqual([
    ["항목", "실적"],
    ["A, B", "1,200"],
    ["C", "-2"],
  ]);
  expect(parseChartSheet("a\tb\nc\t")).toEqual([
    ["a", "b"],
    ["c", ""],
  ]);
  expect(() => parseChartSheet('a,b\n"unfinished,2')).toThrow("따옴표");
  expect(() =>
    parseChartSheet(Array.from({ length: 31 }, () => "a").join("\t")),
  ).toThrow("30열");
  for (const [cell, expected] of [
    ["1,234.5", 1234.5],
    [" -2e3 ", -2000],
    ["", null],
    ["12,34", null],
    ["Infinity", null],
    ["0x10", null],
  ] as const)
    expect(chartNumber(cell)).toBe(expected);
});

test("statistical summaries use interpolated quartiles, Tukey whiskers, and inclusive final histogram bins", () => {
  expect(boxSummary([1, 2, 3, 4, 100])).toEqual({
    q1: 2,
    median: 3,
    q3: 4,
    low: 1,
    high: 4,
    outliers: [100],
  });
  expect(boxSummary([8])).toEqual({
    q1: 8,
    median: 8,
    q3: 8,
    low: 8,
    high: 8,
    outliers: [],
  });
  const bins = histogram([0, 1, 2, 3]);
  expect(bins.map((b) => b.count)).toEqual([2, 2]);
  expect(histogram([5, 5]).map((b) => b.count)).toEqual([2]);
  expect(
    chartError({
      ...DEFAULT_CHART,
      data: [
        ["X", "Y"],
        ["A", ""],
      ],
      series: [1],
    }),
  ).toContain("2행");
  expect(
    chartError({
      ...DEFAULT_CHART,
      type: "pie",
      data: [
        ["X", "Y"],
        ["A", "0"],
      ],
      series: [1],
    }),
  ).toContain("0보다 큰");
  expect(() => readChart('{"version":1,"type":"constructor"}')).toThrow();
});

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

test("sheet paste creates a persistent chart, editing applies once, cancellation and undo preserve it", async ({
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
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("bar");
  await paste(
    dialog.getByRole("textbox", { name: "1행 1열", exact: true }),
    "분기\t매출\t목표\nQ1\t1,200\t1000\nQ2\t1800\t1500\n",
  );
  await dialog
    .getByRole("textbox", { name: "시트 제목", exact: true })
    .fill("분기 실적");
  await expect(dialog.locator("svg.data-chart")).toHaveAttribute(
    "aria-label",
    "분기 실적 · 막대 차트",
  );
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  await expect(node).toHaveCount(1);
  await expect(node.locator("svg")).toHaveAttribute(
    "aria-label",
    "분기 실적 · 막대 차트",
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes.some(
          (n: { type: string }) => n.type === "chart",
        ),
      ),
    )
    .toBe(true);
  const doc = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
  expect(validDoc(doc)).toBe(true);
  await node.dblclick();
  await dialog
    .getByRole("textbox", { name: "2행 2열", exact: true })
    .fill("999");
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await node.dblclick();
  await expect(
    dialog.getByRole("textbox", { name: "2행 2열", exact: true }),
  ).toHaveValue("1,200");
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("line");
  await dialog.getByRole("button", { name: "시트 적용", exact: true }).click();
  await expect(node.locator("svg")).toHaveAttribute(
    "aria-label",
    "분기 실적 · 선 차트",
  );
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator("svg")).toHaveAttribute(
    "aria-label",
    "분기 실적 · 막대 차트",
  );
  await page.reload();
  await expect(node.locator("svg")).toHaveAttribute(
    "aria-label",
    "분기 실적 · 막대 차트",
  );
});

test("all chart types render and invalid OHLC values block apply", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  await paste(
    dialog.getByRole("textbox", { name: "1행 1열", exact: true }),
    "X\tY\tZ\n1\t2\t3\n2\t3\t4\n3\t4\t5",
  );
  for (const [type, label] of Object.entries(CHART_TYPES).filter(
    ([type]) => type !== "candlestick",
  )) {
    await dialog
      .getByRole("combobox", { name: "표시 유형", exact: true })
      .selectOption(type);
    if (type === "table") {
      await expect(dialog.locator(".chart-live-preview table")).toBeVisible();
      continue;
    }
    await expect(dialog.locator(".chart-live-preview svg")).toHaveAttribute(
      "aria-label",
      new RegExp(label),
    );
    await expect(
      dialog.getByRole("button", { name: "시트 추가", exact: true }),
    ).toBeEnabled();
    expect(await dialog.locator("svg.data-chart").innerHTML()).not.toMatch(
      /NaN|Infinity/,
    );
  }
  await dialog
    .getByRole("button", { name: "캔들스틱 예제", exact: true })
    .click();
  await expect(dialog.locator(".chart-candle")).toHaveCount(90);
  await expect(dialog.locator(".chart-volume")).toHaveCount(90);
  await expect(dialog.locator(".chart-indicator")).toHaveCount(6);
  await expect(dialog.locator(".chart-indicator circle")).toHaveCount(0);
  expect(
    (await dialog
      .locator('.chart-indicator[data-label="SMA 60"] path')
      .getAttribute("d"))!.match(/C/g),
  ).toHaveLength(30);
  expect(
    await dialog.locator(".chart-legend text > title").allTextContents(),
  ).not.toEqual(expect.arrayContaining(["상승", "하락"]));
  await dialog
    .getByRole("textbox", { name: "2행 3열", exact: true })
    .fill("90");
  await expect(
    dialog.getByRole("button", { name: "시트 추가", exact: true }),
  ).toBeDisabled();
  await expect(dialog.locator(".chart-validation")).toContainText("고가는");
  await dialog
    .getByRole("textbox", { name: "2행 3열", exact: true })
    .fill(CANDLE_EXAMPLE.data[1][2]);
  await page.screenshot({ path: "/tmp/whole-board-chart-desktop.png" });
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  await expect(page.locator(".canvas .node-chart .chart-candle")).toHaveCount(
    90,
  );
  expect(errors).toEqual([]);
});

test("CSV entry, cell-range paste and validation do not overwrite board data before apply", async ({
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
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("bar");
  await dialog
    .getByRole("tab", { name: "텍스트 붙여넣기", exact: true })
    .click();
  await dialog
    .getByRole("textbox", { name: "시트 데이터 붙여넣기", exact: true })
    .fill('항목,값\n"A, B","1,200"\nC,-200');
  await expect(
    dialog.getByRole("button", { name: "시트 추가", exact: true }),
  ).toBeDisabled();
  await dialog
    .getByRole("button", { name: "시트에 반영", exact: true })
    .click();
  await dialog.getByRole("tab", { name: "데이터 시트", exact: true }).click();
  await expect(
    dialog.getByRole("textbox", { name: "2행 1열", exact: true }),
  ).toHaveValue("A, B");
  await paste(
    dialog.getByRole("textbox", { name: "2행 2열", exact: true }),
    "50\n60",
  );
  await expect(
    dialog.getByRole("textbox", { name: "3행 2열", exact: true }),
  ).toHaveValue("60");
  await dialog.getByRole("textbox", { name: "2행 2열", exact: true }).fill("");
  await expect(
    dialog.getByRole("button", { name: "시트 추가", exact: true }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(page.locator(".canvas .node-chart")).toHaveCount(0);
});

test("chart editor remains within the mobile viewport and applies data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "데이터 시트 추가", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  const bounds = await dialog.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
  await expect(
    dialog.getByRole("button", { name: "시트 추가", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/whole-board-chart-mobile.png" });
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  await expect(page.locator(".canvas .node-chart table")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("single-column statistics preserve a paste draft across tabs and export as SVG", async ({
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
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("histogram");
  await dialog
    .getByRole("tab", { name: "텍스트 붙여넣기", exact: true })
    .click();
  const input = dialog.getByRole("textbox", {
    name: "시트 데이터 붙여넣기",
    exact: true,
  });
  await input.fill("점수\n10\n20\n20\n30");
  await dialog.getByRole("tab", { name: "데이터 시트", exact: true }).click();
  await dialog
    .getByRole("tab", { name: "텍스트 붙여넣기", exact: true })
    .click();
  await expect(input).toHaveValue("점수\n10\n20\n20\n30");
  await dialog
    .getByRole("button", { name: "시트에 반영", exact: true })
    .click();
  await expect(dialog.locator("svg.data-chart")).toHaveAttribute(
    "aria-label",
    /히스토그램/,
  );
  await dialog
    .getByRole("textbox", { name: "시트 제목", exact: true })
    .fill("점수 <분포> & 빈도");
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded;
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).toContain("점수 &lt;분포&gt; &amp; 빈도");
  expect(svg).toContain('font-family="sans-serif"');
  expect(svg).not.toContain('preserveAspectRatio="none"');
  expect(svg).not.toContain('"version":1');
  expect(
    await page.evaluate(
      (svg) =>
        new DOMParser()
          .parseFromString(svg, "image/svg+xml")
          .querySelector("parsererror") === null,
      svg,
    ),
  ).toBe(true);
});

test("legend visibility expands the plot and survives apply, cancel, reload, undo and SVG export", async ({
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
  await dialog
    .getByRole("combobox", { name: "표시 유형", exact: true })
    .selectOption("bar");
  const toggle = dialog.getByRole("checkbox", {
    name: "범례 표시",
    exact: true,
  });
  const preview = dialog.locator("svg.data-chart");
  await expect(toggle).toBeChecked();
  await expect(preview.locator(".chart-legend")).toHaveCount(1);
  const before = Number(await preview.getAttribute("data-plot-bottom"));
  await toggle.uncheck();
  await expect(preview.locator(".chart-legend")).toHaveCount(0);
  expect(
    Number(await preview.getAttribute("data-plot-bottom")),
  ).toBeGreaterThan(before);
  await dialog.getByRole("button", { name: "시트 추가", exact: true }).click();
  const node = page.locator(".canvas .node-chart");
  await expect(node.locator(".chart-legend")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const n = JSON.parse(
          localStorage.getItem("thoughtspace-board")!,
        ).nodes.find((n: { type: string }) => n.type === "chart");
        return n ? JSON.parse(n.text).showLegend : null;
      }),
    )
    .toBe(false);
  await page.reload();
  await node.dblclick();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect(preview.locator(".chart-legend")).toHaveCount(1);
  await dialog.getByRole("button", { name: "취소", exact: true }).click();
  await expect(node.locator(".chart-legend")).toHaveCount(0);
  await node.dblclick();
  await toggle.check();
  await dialog.getByRole("button", { name: "시트 적용", exact: true }).click();
  await expect(node.locator(".chart-legend")).toHaveCount(1);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator(".chart-legend")).toHaveCount(0);
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded;
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).not.toContain('class="chart-legend"');
});
