import { expect, test } from "@playwright/test";
import {
  backgroundStyle,
  boardInk,
  DEFAULT_BACKGROUND,
  validBackground,
} from "../src/lib/board-background";
test("background styles keep the world origin while providing contrasting text", () => {
  const b = {
    ...DEFAULT_BACKGROUND,
    color: "#202b36",
    pattern: "grid" as const,
    spacing: 32,
  };
  expect(validBackground(b)).toBe(true);
  expect(validBackground({ ...b, color: "url(x)" })).toBe(false);
  expect(boardInk(b.color)).toBe("#edf3e7");
  const style = backgroundStyle(b, { x: 40, y: -10, zoom: 2 });
  expect(style.backgroundSize).toBe("64px 64px");
  expect(style.backgroundPosition).toBe("40px -10px");
  expect(style.backgroundImage).toContain("linear-gradient");
});
test("board backgrounds persist, undo and share with SVG patterns", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .click();
  await page
    .getByRole("button", { name: "짙은 회색 배경", exact: true })
    .click();
  await page.getByRole("button", { name: "격자 패턴", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: "배경 패턴 간격", exact: true })
    .fill("32");
  await page
    .getByRole("spinbutton", { name: "배경 패턴 간격", exact: true })
    .press("Tab");
  await expect(page.locator(".canvas")).toHaveCSS(
    "background-color",
    "rgb(32, 43, 54)",
  );
  await expect(page.locator("#node-label")).toHaveCSS(
    "color",
    "rgb(237, 243, 231)",
  );
  await expect(page.locator(".canvas")).toHaveCSS(
    "background-size",
    "32px 32px, 32px 32px",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.background?.pattern,
      ),
    )
    .toBe("grid");
  await page.reload();
  await expect(page.locator(".canvas")).toHaveCSS(
    "background-color",
    "rgb(32, 43, 54)",
  );
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (
      (await readShareHash(
        new URL(await createShareUrl(doc)).hash,
      )) as typeof doc
    ).background;
  });
  expect(shared.pattern).toBe("grid");
  expect(shared.spacing).toBe(32);
  await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .click();
  await page.getByRole("button", { name: "없음 패턴", exact: true }).click();
  await expect(page.locator(".canvas")).toHaveCSS("background-image", "none");
  await page.mouse.click(1300, 850);
  await expect(page.locator(".background-menu")).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator(".canvas")).not.toHaveCSS(
    "background-image",
    "none",
  );
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const file = await pending,
    path = await file.path(),
    fs = await import("node:fs/promises"),
    svg = await fs.readFile(path!, "utf8");
  expect(svg).toContain('id="board-background"');
  expect(svg).toContain('fill="#202b36"');
  await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .click();
  await page
    .getByRole("button", { name: "기본 배경으로 복원", exact: true })
    .click();
  await expect(page.locator(".canvas")).toHaveCSS(
    "background-color",
    "rgb(248, 249, 245)",
  );
});
test("background settings fit a narrow screen without changing AI button order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .click();
  const b = (await page.locator(".background-menu").boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".background-menu")).toHaveCount(0);
});

test("text fills apply color and transparency, including explicit white, and persist", async ({
  page,
}) => {
  await page.goto("/");
  const text = page.locator("#node-label");
  await text.click();
  await expect(text).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page
    .locator(".inspector .color-palette")
    .getByTitle("#243e35", { exact: true })
    .click();
  await expect(text).toHaveCSS("background-color", "rgb(36, 62, 53)");
  await expect(text).toHaveCSS("color", "rgb(237, 243, 231)");
  await page.getByRole("slider", { name: "색상 불투명도" }).fill("40");
  await expect(text).toHaveCSS("background-color", "rgba(36, 62, 53, 0.4)");
  await expect(text).toHaveCSS("color", "rgb(38, 58, 43)");
  await page
    .locator(".inspector .color-palette")
    .getByTitle("#ffffff", { exact: true })
    .click();
  await page.getByRole("slider", { name: "색상 불투명도" }).fill("100");
  await expect(text).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const node = JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.nodes.find((node: { id: string }) => node.id === "label");
        return {
          textBackground: node?.textBackground,
          color: node?.color,
          opacity: node?.opacity,
        };
      }),
    )
    .toEqual({ textBackground: true, color: "#ffffff", opacity: 1 });
  await page.reload();
  await expect(text).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await text.click();
  await page.getByRole("slider", { name: "색상 불투명도" }).fill("0");
  await expect(text).toHaveCSS("background-color", "rgba(255, 255, 255, 0)");
});
