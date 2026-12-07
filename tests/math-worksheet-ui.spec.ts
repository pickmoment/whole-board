import { expect, test, type Page } from "@playwright/test";
import { promises as fs } from "node:fs";

async function openWorksheet(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("whole-board-workspace")) return;
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "worksheet",
        boards: [
          {
            id: "worksheet",
            doc: { title: "풀이 카드", font: "d2coding", nodes: [], edges: [] },
          },
        ],
      }),
    );
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "수식과 그래프", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "수식과 그래프 추가",
    exact: true,
  });
  await dialog.getByRole("tab", { name: "문제 풀이", exact: true }).click();
  await expect(
    dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    }),
  ).toBeEnabled();
  return dialog;
}

for (const width of [1440, 390]) {
  test(`worksheet variables recalculate steps and checks before saving a readable board card at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const dialog = await openWorksheet(page);
    const preview = dialog.getByRole("region", {
      name: "풀이 미리보기",
      exact: true,
    });
    await expect(preview.getByLabel("최종 답", { exact: true })).toContainText(
      "60 m",
    );
    await dialog
      .getByRole("textbox", { name: "변수 1 값", exact: true })
      .fill("10");
    await expect(preview.getByLabel("최종 답", { exact: true })).toContainText(
      "30 m",
    );
    await expect(preview.locator('[data-check-status="pass"]')).toHaveCount(1);
    await preview.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `/tmp/whole-board-worksheet-editor-${width}.png`,
      animations: "disabled",
    });
    const add = dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    });
    await expect(add).toBeInViewport();
    await add.click();
    const node = page.locator(".node-math");
    await expect(node.locator(".math-worksheet-card")).toBeVisible();
    await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
      "30 m",
    );
    await expect(node).toHaveAttribute("data-auto-fit", "both");
    await expect
      .poll(() =>
        node.evaluate((el) => parseFloat((el as HTMLElement).style.width)),
      )
      .toBeGreaterThan(420);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("whole-board-workspace")!).boards[0]
              .doc.nodes[0]?.text ?? "",
        ),
      )
      .toContain('"math-worksheet"');
    await page.reload();
    await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
      "30 m",
    );
    await page.keyboard.press("0");
    await node.click();
    await page.getByRole("button", { name: "내용 편집", exact: true }).click();
    const editor = page.getByRole("dialog", {
      name: "수식과 그래프 편집",
      exact: true,
    });
    await expect(
      editor.getByRole("tab", { name: "문제 풀이", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      editor.getByRole("textbox", { name: "변수 1 값", exact: true }),
    ).toHaveValue("10");
    await editor
      .getByRole("textbox", { name: "변수 1 값", exact: true })
      .fill("15");
    await editor.getByRole("button", { name: "취소", exact: true }).click();
    await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
      "30 m",
    );
  });
}

test("invalid inputs clear dependent results and disable saving while numerical check failures remain explicit", async ({
  page,
}) => {
  const dialog = await openWorksheet(page);
  const preview = dialog.getByRole("region", {
    name: "풀이 미리보기",
    exact: true,
  });
  const save = dialog.getByRole("button", {
    name: "풀이 카드를 보드에 추가",
    exact: true,
  });
  await dialog
    .getByRole("textbox", { name: "변수 1 값", exact: true })
    .fill("");
  await expect(save).toBeDisabled();
  await expect(
    preview.getByLabel("최종 답", { exact: true }),
  ).not.toContainText("60 m");
  await dialog
    .getByRole("textbox", { name: "변수 1 값", exact: true })
    .fill("20");
  await expect(save).toBeEnabled();
  await dialog
    .getByRole("textbox", { name: "검산 1 오른쪽 식", exact: true })
    .fill("v * 2");
  await expect(preview.locator('[data-check-status="fail"]')).toHaveCount(1);
  await expect(save).toBeEnabled();
  await dialog
    .getByRole("textbox", { name: "검산 1 오른쪽 식", exact: true })
    .fill("1 kg");
  await expect(preview.locator('[data-check-status="error"]')).toHaveCount(1);
  await expect(save).toBeDisabled();
});

test("steps can be added and referenced and the card exports as a styled SVG document", async ({
  page,
}) => {
  const dialog = await openWorksheet(page);
  await dialog.getByRole("button", { name: "단계 추가", exact: true }).click();
  await dialog
    .getByRole("textbox", { name: "3단계 결과 이름", exact: true })
    .fill("double_distance");
  await dialog
    .getByRole("combobox", { name: "3단계 계산식", exact: true })
    .fill("travel * 2");
  await dialog
    .getByRole("textbox", { name: "최종 답 계산식", exact: true })
    .fill("double_distance");
  await expect(dialog.getByLabel("최종 답", { exact: true })).toContainText(
    "120 m",
  );
  await dialog
    .getByRole("button", { name: "풀이 카드를 보드에 추가", exact: true })
    .click();
  const node = page.locator(".node-math");
  await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
    "120 m",
  );
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "수식과 그래프 편집",
    exact: true,
  });
  await editor
    .getByRole("textbox", { name: "변수 1 값", exact: true })
    .fill("10");
  await editor.getByRole("button", { name: "적용", exact: true }).click();
  await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
    "60 m",
  );
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.getByLabel("최종 답", { exact: true })).toContainText(
    "120 m",
  );
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const download = await downloaded;
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).toContain("120 m");
  expect(svg).toContain("math-worksheet-card");
  expect(svg).not.toContain("&quot;kind&quot;");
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

test("the equation example checks a candidate solution by substitution", async ({
  page,
}) => {
  const dialog = await openWorksheet(page);
  await dialog
    .getByRole("button", { name: "방정식 검산 예제", exact: true })
    .click();
  const preview = dialog.getByRole("region", {
    name: "풀이 미리보기",
    exact: true,
  });
  await expect(preview.locator('[data-check-status="pass"]')).toHaveCount(1);
  await dialog
    .getByRole("textbox", { name: "변수 1 값", exact: true })
    .fill("5");
  await expect(preview.locator('[data-check-status="fail"]')).toHaveCount(1);
  await expect(preview.getByLabel("최종 답", { exact: true })).toContainText(
    "5",
  );
  await expect(
    dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    }),
  ).toBeEnabled();
});
