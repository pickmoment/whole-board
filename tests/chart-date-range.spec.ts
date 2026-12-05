import { promises as fs } from "node:fs";
import { expect, test } from "@playwright/test";
import { CANDLE_EXAMPLE } from "../src/lib/chart-examples";
import {
  candleDateRangeError,
  candleVisibleIndices,
  chartDate,
} from "../src/lib/chart-date-range";
import { candleIndicators, chartError, readChart } from "../src/lib/chart";

test("date parsing validates calendar days and keeps the written date across timezones", () => {
  for (const value of [
    "2026-12-05",
    "2026/12/5",
    "2026. 12. 5.",
    "20261205",
    "2026-12-05T23:59:59-08:00",
    "2026-12-05 14:06:07",
  ])
    expect(chartDate(value)).toBe("2026-12-05");
  expect(chartDate("2024-02-29")).toBe("2024-02-29");
  for (const value of [
    "2026-02-29",
    "2026-04-31",
    "2026-00-01",
    "2026-13-01",
    "12/05",
    "",
    "2026-12-05T99:00",
  ])
    expect(chartDate(value)).toBeNull();
});

test("inclusive and open-ended ranges preserve source rows and indicator warmup history", () => {
  const from = CANDLE_EXAMPLE.data[61][0],
    to = CANDLE_EXAMPLE.data[75][0];
  const spec = { ...CANDLE_EXAMPLE, dateRange: { from, to } };
  const indices = candleVisibleIndices(spec);
  expect(indices).toEqual(Array.from({ length: 15 }, (_, i) => i + 60));
  const sma = candleIndicators(spec).find((line) => line.label === "SMA 60")!;
  expect(indices.every((i) => sma.values[i] !== null)).toBe(true);
  expect(candleVisibleIndices({ ...spec, dateRange: { from } })).toHaveLength(
    30,
  );
  expect(candleVisibleIndices({ ...spec, dateRange: { to } })).toHaveLength(75);
  expect(chartError(readChart(JSON.stringify(spec)))).toBeNull();
  expect(spec.data).toHaveLength(91);
  expect(
    candleDateRangeError({ ...spec, dateRange: { from: to, to: from } }),
  ).toContain("시작일");
  expect(chartError({ ...spec, dateRange: { from: "2030-01-01" } })).toContain(
    "데이터가 없어요",
  );
  expect(() => readChart(JSON.stringify({ ...spec, dateRange: [] }))).toThrow();
  expect(() =>
    readChart(JSON.stringify({ ...spec, dateRange: { from: "2026-02-29" } })),
  ).toThrow();
});

test("candle date range applies in properties, persists, undoes, edits and exports the visible period", async ({
  page,
}) => {
  await page.addInitScript(
    (spec) => {
      if (localStorage.getItem("whole-board-workspace")) return;
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "range",
          boards: [
            {
              id: "range",
              doc: {
                title: "표시 구간",
                nodes: [
                  {
                    id: "candle",
                    type: "chart",
                    x: 180,
                    y: 140,
                    w: 620,
                    h: 400,
                    text: JSON.stringify(spec),
                    color: "#ffffff",
                  },
                ],
                edges: [],
              },
              view: { x: 0, y: 0, zoom: 1 },
            },
          ],
        }),
      );
    },
    CANDLE_EXAMPLE,
  );
  await page.goto("/");
  const node = page.locator("#node-candle");
  await node.click();
  const properties = page.getByRole("region", {
    name: "캔들스틱 표시 기간",
    exact: true,
  });
  const from = CANDLE_EXAMPLE.data[61][0],
    to = CANDLE_EXAMPLE.data[75][0];
  await properties.getByLabel("표시 시작일", { exact: true }).fill(from);
  await properties.getByLabel("표시 종료일", { exact: true }).fill(to);
  await expect(node.locator(".chart-candle")).toHaveCount(90);
  await properties
    .getByRole("button", { name: "기간 적용", exact: true })
    .click();
  await expect(node.locator(".chart-candle")).toHaveCount(15);
  await expect(node.locator(".chart-volume")).toHaveCount(15);
  expect(
    (await node
      .locator('.chart-indicator[data-label="SMA 60"] path')
      .getAttribute("d"))!.match(/C/g),
  ).toHaveLength(14);
  await expect(node.locator(".chart-candle").first()).toContainText(from);
  await expect(node.locator(".chart-candle").last()).toContainText(to);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator(".chart-candle")).toHaveCount(90);
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect(node.locator(".chart-candle")).toHaveCount(15);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const node = JSON.parse(localStorage.getItem("thoughtspace-board")!)
          .nodes[0];
        return JSON.parse(node.text).dateRange?.from;
      }),
    )
    .toBe(from);
  await page.reload();
  await expect(node.locator(".chart-candle")).toHaveCount(15);
  await node.click();
  await page
    .getByRole("button", { name: "데이터 시트 편집", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "데이터 시트 편집",
    exact: true,
  });
  await expect(dialog.getByLabel("표시 시작일", { exact: true })).toHaveValue(
    from,
  );
  await dialog
    .getByLabel("표시 종료일", { exact: true })
    .fill(CANDLE_EXAMPLE.data[80][0]);
  await expect(dialog.locator(".chart-candle")).toHaveCount(20);
  await dialog.getByRole("button", { name: "시트 적용", exact: true }).click();
  await expect(node.locator(".chart-candle")).toHaveCount(20);
  await page.screenshot({ path: "/tmp/whole-board-candle-date-range.png" });
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded,
    svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg.match(/class="chart-candle"/g)).toHaveLength(20);
  await node.click();
  await page
    .getByRole("region", { name: "캔들스틱 표시 기간", exact: true })
    .getByRole("button", { name: "전체 기간", exact: true })
    .click();
  await expect(node.locator(".chart-candle")).toHaveCount(90);
  await page.getByRole("button", { name: "시트로 전환", exact: true }).click();
  await expect(node.locator("tbody tr")).toHaveCount(90);
});
