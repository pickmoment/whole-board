import { expect, test, type Page } from "@playwright/test";
import { promises as fs } from "node:fs";
import {
  STUDY_KINDS,
  STUDY_LABELS,
  type StudyKind,
} from "../src/lib/math-study-types";

async function editor(page: Page, kind: StudyKind) {
  await page.addInitScript(() => {
    if (localStorage.getItem("whole-board-workspace")) return;
    localStorage.setItem(
      "whole-board-workspace",
      JSON.stringify({
        activeId: "study",
        boards: [
          { id: "study", doc: { title: "확장 수학", nodes: [], edges: [] } },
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
  await dialog
    .getByRole("combobox", { name: "추가할 수학 학습 영역", exact: true })
    .selectOption(kind);
  await dialog
    .getByRole("button", { name: "이 영역의 새 예제", exact: true })
    .click();
  return dialog;
}
for (const kind of STUDY_KINDS)
  test(`${kind} learning tools show usable results and save/reload on the board`, async ({
    page,
  }) => {
    const dialog = await editor(page, kind);
    const preview = dialog.getByRole("region", {
      name: "풀이 미리보기",
      exact: true,
    });
    const study = preview.getByLabel("1번 수학 도구 결과", { exact: true });
    await expect(study).toContainText(STUDY_LABELS[kind]);
    await expect(
      study.locator(".study-result-rows dd").first(),
    ).not.toBeEmpty();
    await expect(preview.getByLabel("최종 답", { exact: true })).toHaveCount(0);
    if (kind === "inequality")
      await expect(
        study.getByRole("img", { name: "부등식 해의 범위 수직선" }),
      ).toBeVisible();
    if (kind === "functions" || kind === "calculus")
      await expect(study.locator(".worksheet-graph-overlay")).toHaveCount(1);
    if (kind === "linear")
      expect(await study.locator("math mtable").count()).toBeGreaterThan(0);
    if (kind === "algebra")
      await expect(study.locator("math mfrac")).toHaveCount(3); // input's two fractions and exact result
    await dialog
      .getByRole("button", { name: "풀이 카드를 보드에 추가", exact: true })
      .click();
    const card = page.locator(".node-math");
    await expect(
      card.getByLabel("1번 수학 도구 결과", { exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem("whole-board-workspace")),
      )
      .toContain('\\"studies\\"');
    await page.reload();
    await expect(
      card.getByLabel("1번 수학 도구 결과", { exact: true }),
    ).toBeVisible();
    if (kind === "functions") {
      const probe = card.getByRole("slider", {
        name: "수학 도구 1 그래프 지점 이동",
        exact: true,
      });
      await probe.focus();
      await probe.press("Home");
      await expect(probe).toHaveAttribute("aria-valuenow", "-5");
      await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
      await expect(probe).toHaveAttribute("aria-valuenow", "1");
    }
  });

test("calculus area and structured results export with native math notation on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const dialog = await editor(page, "calculus");
  await dialog
    .getByRole("combobox", { name: "수학 도구 1 기능", exact: true })
    .selectOption("integral");
  await dialog
    .getByRole("button", { name: "예제 불러오기", exact: true })
    .click();
  const preview = dialog.getByRole("region", {
    name: "풀이 미리보기",
    exact: true,
  });
  await expect(preview).toContainText("2.66666666667");
  await expect(preview.locator(".worksheet-graph-area")).toHaveCount(1);
  await preview.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "/tmp/whole-board-math-study-integral-mobile.png",
    animations: "disabled",
  });
  expect(
    await dialog.evaluate((el) => el.scrollWidth > el.clientWidth + 2),
  ).toBe(false);
  await dialog
    .getByRole("button", { name: "풀이 카드를 보드에 추가", exact: true })
    .click();
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 이미지/ }).click();
  const svg = await fs.readFile((await (await downloaded).path())!, "utf8");
  expect(svg).toContain("worksheet-graph-area");
  expect(svg).toContain("부호 있는 정적분");
  expect(
    await page.evaluate(
      (text) =>
        !new DOMParser()
          .parseFromString(text, "image/svg+xml")
          .querySelector("parsererror"),
      svg,
    ),
  ).toBe(true);
});

test("invalid equations block saving and new study tools can be added and removed", async ({
  page,
}) => {
  const dialog = await editor(page, "equation");
  const field = dialog.getByRole("combobox", {
    name: "수학 도구 1 식",
    exact: true,
  });
  await field.fill("sin(x)=0");
  await expect(
    dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    }),
  ).toBeDisabled();
  await field.fill("x^2+1=0");
  await expect(
    dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    }),
  ).toBeEnabled();
  await dialog
    .getByRole("combobox", { name: "추가할 수학 학습 영역", exact: true })
    .selectOption("inequality");
  await dialog.getByRole("button", { name: "도구 추가", exact: true }).click();
  await expect(
    dialog.getByRole("combobox", { name: "수학 도구 2 식", exact: true }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: "수학 도구 2 삭제", exact: true })
    .click();
  await expect(
    dialog.getByRole("combobox", { name: "수학 도구 2 식", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "/tmp/whole-board-math-study-equation-desktop.png",
    animations: "disabled",
  });
});

test("algebra and probability operation selectors load usable examples", async ({
  page,
}) => {
  const dialog = await editor(page, "algebra");
  const preview = dialog.getByRole("region", {
    name: "풀이 미리보기",
    exact: true,
  });
  for (const [operation, expected] of [
    ["simplify", "정리한 식"],
    ["expand", "전개한 식"],
    ["factor", "인수분해"],
  ]) {
    await dialog
      .getByRole("combobox", { name: "수학 도구 1 기능", exact: true })
      .selectOption(operation);
    await dialog
      .getByRole("button", { name: "예제 불러오기", exact: true })
      .click();
    await expect(preview.locator(".study-result-rows")).toContainText(expected);
    await expect(
      dialog.getByRole("button", {
        name: "풀이 카드를 보드에 추가",
        exact: true,
      }),
    ).toBeEnabled();
  }
  await dialog
    .getByRole("combobox", { name: "추가할 수학 학습 영역", exact: true })
    .selectOption("statistics");
  await dialog
    .getByRole("button", { name: "이 영역의 새 예제", exact: true })
    .click();
  await dialog
    .getByRole("combobox", { name: "수학 도구 1 기능", exact: true })
    .selectOption("binomial");
  await dialog
    .getByRole("button", { name: "예제 불러오기", exact: true })
    .click();
  await expect(preview).toContainText("0.1171875");
  await expect(preview).toContainText("기댓값 np");
  await expect(
    dialog.getByRole("button", {
      name: "풀이 카드를 보드에 추가",
      exact: true,
    }),
  ).toBeEnabled();
});
