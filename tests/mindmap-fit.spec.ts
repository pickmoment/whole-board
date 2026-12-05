import { expect, test, type Page } from "@playwright/test";
import { layoutMindMap, parseMindMap } from "../src/lib/mindmap";

const text =
  "중심 주제\n  첫 가지\n    상세 내용\n  두 번째 가지\n    실행 계획";

async function seed(page: Page, scale = 1) {
  await page.addInitScript(
    ({ text, scale }) => {
      if (localStorage.getItem("whole-board-workspace")) return;
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({
          activeId: "fit",
          boards: [
            {
              id: "fit",
              view: { x: 250, y: 0, zoom: 0.6 },
              doc: {
                title: "마인드맵 맞춤",
                edges: [],
                nodes: [
                  {
                    id: "map",
                    type: "mindmap",
                    x: 300,
                    y: 300,
                    w: 500,
                    h: 400,
                    text,
                    scale,
                    color: "#e1ebdd",
                  },
                ],
              },
            },
          ],
        }),
      );
    },
    { text, scale },
  );
  await page.goto("/");
  await page.locator("#node-map").click({ position: { x: 2, y: 2 } });
}

const size = (page: Page) =>
  page.locator("#node-map").evaluate((el) => {
    const node = el as HTMLElement;
    return {
      w: parseFloat(node.style.width),
      h: parseFloat(node.style.height),
    };
  });
const natural = (source: string) => {
  const [, , w, h] = layoutMindMap(parseMindMap(source))
    .viewBox.split(" ")
    .map(Number);
  return { w: w + 14, h: h + 14 };
};

test("mindmap both fit follows content at natural size and preserves scale on reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seed(page, 1.5);
  await page
    .getByRole("button", { name: "가로·높이 맞춤", exact: true })
    .click();
  await expect.poll(() => size(page)).toEqual(natural(text));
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
  const expanded = text + "\n  추가한 가지\n    하위 가지\n      더 깊은 내용";
  await editor.fill(expanded);
  await expect.poll(() => size(page)).toEqual(natural(expanded));
  await editor.fill("제목만");
  await expect.poll(() => size(page)).toEqual(natural("제목만"));
  await editor.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const workspace = JSON.parse(
          localStorage.getItem("whole-board-workspace") || "{}",
        );
        return workspace.boards?.[0]?.doc.nodes[0]?.text;
      }),
    )
    .toBe("제목만");
  await page.reload();
  await expect.poll(() => size(page)).toEqual(natural("제목만"));
  expect(errors).toEqual([]);
});

test("single-axis mindmap fitting keeps the opposite dimension and removes SVG letterboxing", async ({
  page,
}) => {
  await seed(page);
  const before = await size(page);
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  const bounds = natural(text);
  await expect
    .poll(async () => (await size(page)).h)
    .toBe(
      Math.ceil(((before.w - 14) * (bounds.h - 14)) / (bounds.w - 14) + 14),
    );
  expect((await size(page)).w).toBe(before.w);
  await page.getByRole("button", { name: "높이 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "높이", exact: true }).fill("240");
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await expect
    .poll(async () => (await size(page)).w)
    .toBe(Math.ceil(((240 - 14) * (bounds.w - 14)) / (bounds.h - 14) + 14));
  expect((await size(page)).h).toBe(240);
  await page.getByRole("button", { name: "가로 맞춤", exact: true }).click();
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("450");
  expect((await size(page)).w).toBe(450);
  await expect(page.locator("#node-map")).not.toHaveAttribute("data-auto-fit");
});
