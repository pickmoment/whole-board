import { promises as fs } from "node:fs";
import { expect, test } from "@playwright/test";
for (const type of ["table", "bar", "donut"])
  test(`${type} uses the selected background and opacity with readable dark text and SVG export`, async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "데이터 시트 추가", exact: true })
      .click();
    await page
      .getByRole("combobox", { name: "표시 유형", exact: true })
      .selectOption(type);
    await page.getByRole("button", { name: "시트 추가", exact: true }).click();
    const node = page.locator(".canvas .node-chart");
    const swatch = (color: string) =>
      page.locator(`.inspector .color-palette button[title="${color}"]`);
    await swatch("#f5e7a4").click();
    await expect(node).toHaveCSS("background-color", "rgb(245, 231, 164)");
    if (type === "table")
      await expect(node.locator(".data-sheet-view")).toHaveCSS(
        "background-color",
        "rgba(0, 0, 0, 0)",
      );
    else
      await expect(node.locator(".chart-background")).toHaveAttribute(
        "fill",
        "transparent",
      );
    await swatch("#243e35").click();
    await expect(node).toHaveCSS("background-color", "rgb(36, 62, 53)");
    if (type === "table")
      await expect(node.locator(".data-sheet-view")).toHaveCSS(
        "color",
        "rgb(237, 243, 231)",
      );
    else
      await expect(
        node.locator("svg.data-chart > text").first(),
      ).toHaveAttribute("fill", "#edf3e7");
    if (type === "donut") {
      await expect(node.locator("mask circle")).toHaveCount(1);
      await expect(node.locator("circle[fill=white]")).toHaveCount(0);
    }
    await page
      .getByRole("slider", { name: "색상 불투명도", exact: true })
      .fill("40");
    await expect(node).toHaveCSS("background-color", "rgba(36, 62, 53, 0.4)");
    await page.screenshot({
      path: `/tmp/whole-board-chart-background-${type}.png`,
    });
    await page
      .getByRole("button", { name: "데이터 시트 편집", exact: true })
      .click();
    await expect(page.locator(".chart-live-preview")).toHaveCSS(
      "background-color",
      "rgba(36, 62, 53, 0.4)",
    );
    await page.getByRole("button", { name: "취소", exact: true }).click();
    await page.getByRole("button", { name: "내보내기", exact: true }).click();
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: /SVG 이미지/ }).click();
    const download = await downloaded,
      svg = await fs.readFile((await download.path())!, "utf8");
    expect(svg).toContain("rgba(36, 62, 53, 0.4)");
  });
