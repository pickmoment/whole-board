import { promises as fs } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";
import {
  DEFAULT_CHART,
  candleIndicators,
  chartError,
  movingAverage,
  readChart,
  type ChartSpec,
} from "../src/lib/chart";

const prices = [
  ["날짜", "시가", "고가", "저가", "종가"],
  ["12/01", "100", "115", "95", "110"],
  ["12/02", "110", "118", "102", "105"],
  ["12/03", "105", "125", "103", "120"],
  ["12/04", "120", "128", "112", "116"],
  ["12/05", "116", "135", "114", "130"],
];
const data = prices.map((row, i) => [
  ...row,
  i === 0 ? "기준선" : i === 2 ? "" : String(190 + i * 10),
  i === 0 ? "거래량" : String(i * 1000),
]);
const candle: ChartSpec = {
  ...DEFAULT_CHART,
  type: "candlestick",
  data,
  series: [1],
};

test("SMA and SMA-seeded EMA use full windows and only past closing prices", () => {
  const values = [1, 2, 3, 4, 10];
  const sma = movingAverage(values, 3, "sma");
  expect(sma.slice(0, 4)).toEqual([null, null, 2, 3]);
  expect(sma[4]).toBeCloseTo(17 / 3);
  expect(movingAverage(values, 3, "ema")).toEqual([null, null, 2, 3, 6.5]);
  expect(movingAverage(values, 1, "ema")).toEqual(values);
  expect(movingAverage(values, 6, "sma")).toEqual([
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(movingAverage(values.slice(0, 4), 3, "ema")).toEqual(
    movingAverage(values, 3, "ema").slice(0, 4),
  );
  expect(() => movingAverage(values, 0, "sma")).toThrow();
});

test("saved charts stay compatible and validate indicator columns, periods, colors and volume", () => {
  expect(readChart(JSON.stringify(candle)).indicators).toBeUndefined();
  const spec: ChartSpec = {
    ...candle,
    volume: 6,
    indicators: [
      { type: "sma", period: 3, color: "#d69a4d" },
      { type: "column", column: 5, color: "#775caa" },
    ],
  };
  expect(chartError(readChart(JSON.stringify(spec)))).toBeNull();
  expect(candleIndicators(spec)[1].values).toEqual([200, null, 220, 230, 240]);
  expect(candleIndicators({ ...spec, type: "bar" })).toEqual([]);
  expect(chartError({ ...spec, volume: 4 })).toContain("다른 열");
  expect(
    chartError({
      ...spec,
      indicators: [{ type: "column", column: 7, color: "#775caa" }],
    }),
  ).toContain("다시 선택");
  for (const invalid of [
    { type: "ema", period: 0, color: "#775caa" },
    { type: "sma", period: 1.5, color: "#775caa" },
    { type: "sma", period: 5, color: "url(https://invalid)" },
    { type: "column", column: -1, color: "#775caa" },
  ])
    expect(() =>
      readChart(JSON.stringify({ ...spec, indicators: [invalid] })),
    ).toThrow();
  const bad = structuredClone(spec);
  bad.data[1][6] = "-1";
  expect(chartError(bad)).toContain("0 이상의");
  bad.data[1][6] = "";
  expect(chartError(bad)).toBeNull();
  bad.data[1][5] = "bad";
  expect(chartError(bad)).toContain("지표 값");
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

for (const width of [1440, 390])
  test(`candlestick overlays and volume share dates and persist (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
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
      .selectOption("candlestick");
    await paste(
      dialog.getByRole("textbox", { name: "1행 1열", exact: true }),
      data.map((row) => row.join("\t")).join("\n"),
    );
    await dialog
      .getByRole("combobox", { name: "거래량 열", exact: true })
      .selectOption("6");
    await expect(dialog.locator(".chart-legend")).toHaveCount(0);
    await dialog
      .getByRole("button", { name: "지표 추가", exact: true })
      .click();
    await dialog
      .getByRole("spinbutton", { name: "지표 1 기간", exact: true })
      .fill("2");
    await dialog
      .getByRole("button", { name: "지표 추가", exact: true })
      .click();
    await expect(dialog.getByRole("status")).toContainText("20개 봉부터");
    await dialog
      .getByRole("combobox", { name: "지표 2 종류", exact: true })
      .selectOption("ema");
    await dialog
      .getByRole("spinbutton", { name: "지표 2 기간", exact: true })
      .fill("3");
    await dialog
      .getByRole("button", { name: "지표 추가", exact: true })
      .click();
    await dialog
      .getByRole("combobox", { name: "지표 3 종류", exact: true })
      .selectOption("column");
    await dialog
      .getByRole("combobox", { name: "지표 3 데이터 열", exact: true })
      .selectOption("5");
    await dialog.getByLabel("지표 3 색상", { exact: true }).fill("#123abc");
    const chart = dialog.locator("svg.data-chart");
    await expect(chart.locator(".chart-indicator circle")).toHaveCount(0);
    expect(
      (await chart
        .locator('.chart-indicator[data-label="SMA 2"] path')
        .getAttribute("d"))!.match(/C/g),
    ).toHaveLength(3);
    expect(
      (await chart
        .locator('.chart-indicator[data-label="EMA 3"] path')
        .getAttribute("d"))!.match(/C/g),
    ).toHaveLength(2);
    expect(
      await chart.locator(".chart-legend text > title").allTextContents(),
    ).toEqual(["SMA 2", "EMA 3", "기준선"]);
    expect(
      await chart
        .locator(".chart-legend rect")
        .evaluateAll((rects) => rects.map((rect) => rect.getAttribute("fill"))),
    ).toEqual(["#d69a4d", "#775caa", "#123abc"]);
    const custom = chart.locator('.chart-indicator[data-label="기준선"]');
    expect(
      (await custom.locator("path").getAttribute("d"))!.match(/M/g),
    ).toHaveLength(2);
    await expect(custom.locator("path")).toHaveAttribute("stroke", "#123abc");
    await expect(chart.locator(".chart-volume")).toHaveCount(5);
    const bounds = await custom.locator("path").evaluate((el) => {
      const box = (el as SVGPathElement).getBBox();
      return { top: box.y, bottom: box.y + box.height };
    });
    const top = Number(await chart.getAttribute("data-plot-top"));
    const bottom = Number(await chart.getAttribute("data-plot-bottom"));
    expect(bounds.top).toBeGreaterThanOrEqual(top - 0.001);
    expect(bounds.bottom).toBeLessThanOrEqual(bottom + 0.001);
    const firstCandle = chart.locator(".chart-candle").first().locator("line");
    const volume = chart.locator(".chart-volume").first();
    expect(await firstCandle.getAttribute("x1")).toBe(
      String(
        Number(await volume.getAttribute("x")) +
          Number(await volume.getAttribute("width")) / 2,
      ),
    );
    await expect(chart.locator(".chart-volume").nth(1)).toHaveAttribute(
      "fill",
      "#527fb4",
    );
    await chart.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/tmp/whole-board-indicators-${width}.png` });
    await dialog
      .getByRole("button", { name: "시트 추가", exact: true })
      .click();
    const node = page.locator(".canvas .node-chart");
    await expect(node.locator(".chart-indicator")).toHaveCount(3);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const node = JSON.parse(
            localStorage.getItem("thoughtspace-board")!,
          ).nodes.find((n: { type: string }) => n.type === "chart");
          return node ? JSON.parse(node.text).volume : null;
        }),
      )
      .toBe(6);
    await page.reload();
    await expect(node.locator(".chart-indicator")).toHaveCount(3);
    await expect(node.locator(".chart-volume")).toHaveCount(5);
    if (width === 1440) {
      await page.getByRole("button", { name: "내보내기", exact: true }).click();
      const downloaded = page.waitForEvent("download");
      await page.getByRole("button", { name: /SVG 이미지/ }).click();
      const download = await downloaded,
        svg = await fs.readFile((await download.path())!, "utf8");
      expect(svg).toContain('class="chart-indicator"');
      expect(svg).toContain('class="chart-volume"');
      expect(svg).toContain("#123abc");
      await node.dblclick();
      await expect(
        dialog.getByRole("spinbutton", { name: "지표 1 기간", exact: true }),
      ).toHaveValue("2");
      await dialog
        .getByRole("button", { name: "지표 1 삭제", exact: true })
        .click();
      await dialog
        .getByRole("combobox", { name: "거래량 열", exact: true })
        .selectOption("");
      await dialog
        .getByRole("button", { name: "시트 적용", exact: true })
        .click();
      await expect(node.locator(".chart-indicator")).toHaveCount(2);
      await expect(node.locator(".chart-volume-panel")).toHaveCount(0);
      await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
      await expect(node.locator(".chart-indicator")).toHaveCount(3);
      await expect(node.locator(".chart-volume")).toHaveCount(5);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
