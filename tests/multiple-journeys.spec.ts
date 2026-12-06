import { expect, test } from "@playwright/test";
import { validDoc } from "../src/lib/board-document";
import {
  activeJourney,
  boardJourneys,
  journeyScenes,
  updateJourneyScenes,
  withJourneys,
} from "../src/lib/presentation";
import type { Doc } from "../src/lib/board-types";

const scene = { id: "legacy", title: "기존 도입", x: 0, y: 0, w: 700, h: 500 };
const legacy: Doc = {
  title: "여러 발표",
  nodes: [],
  edges: [],
  scenes: [scene],
};

test("journey migration preserves legacy scenes and validates independent collections", () => {
  const original = boardJourneys(legacy)[0];
  const doc = withJourneys(
    legacy,
    [original, { id: "new", title: "새 발표", scenes: [] }],
    "new",
  );
  const updated = updateJourneyScenes(doc, [{ ...scene, id: "new-scene" }]);
  expect(validDoc(updated)).toBe(true);
  expect(updated.scenes).toBeUndefined();
  expect(journeyScenes(updated)[0].id).toBe("new-scene");
  expect(updated.journeys![0].scenes).toEqual([scene]);
  expect(legacy.scenes).toEqual([scene]);
  expect(activeJourney({ ...doc, activeJourneyId: undefined })?.id).toBe(
    original.id,
  );
  expect(validDoc(withJourneys(doc, []))).toBe(true);
  expect(boardJourneys(withJourneys(doc, []))).toEqual([]);
  expect(journeyScenes(withJourneys(doc, []))).toEqual([]);
  for (const invalid of [
    { ...doc, activeJourneyId: "missing" },
    { ...doc, journeys: [original, original] },
    { ...doc, journeys: [{ ...original, scenes: [{ ...scene, w: 0 }] }] },
    { ...doc, journeys: [null] },
    {
      ...doc,
      journeys: Array.from({ length: 101 }, (_, i) => ({
        ...original,
        id: String(i),
      })),
    },
  ])
    expect(validDoc(invalid)).toBe(false);
});

test("multiple journeys migrate, edit independently, duplicate, present, share and restore", async ({
  page,
}) => {
  await page.addInitScript((doc) => {
    if (sessionStorage.getItem("multi-seeded")) return;
    sessionStorage.setItem("multi-seeded", "yes");
    localStorage.setItem("thoughtspace-board", JSON.stringify(doc));
  }, legacy);
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  const select = page.getByRole("combobox", {
    name: "발표 여정 선택",
    exact: true,
  });
  const name = page.getByRole("textbox", {
    name: "발표 여정 이름",
    exact: true,
  });
  const sceneName = page.getByRole("textbox", {
    name: "1번 장면 이름",
    exact: true,
  });
  await expect(sceneName).toHaveValue("기존 도입");
  await expect(
    page.getByRole("button", { name: "현재 발표 여정 삭제", exact: true }),
  ).toBeEnabled();
  await name.fill("전체 발표");
  await page
    .getByRole("button", { name: "새 발표 여정 추가", exact: true })
    .click();
  await expect(page.locator(".journey-scene")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "0개 장면으로 발표 시작", exact: true }),
  ).toBeDisabled();
  await name.fill("요약 발표");
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await sceneName.fill("요약 도입");
  await page
    .getByRole("button", { name: "현재 발표 여정 복제", exact: true })
    .click();
  await expect(name).toHaveValue("요약 발표 복사본");
  await sceneName.fill("복제 도입");
  await select.selectOption({ label: "요약 발표 · 1장면" });
  await expect(sceneName).toHaveValue("요약 도입");
  await select.selectOption({ label: "전체 발표 · 1장면" });
  await expect(sceneName).toHaveValue("기존 도입");
  await select.selectOption({ label: "요약 발표 복사본 · 1장면" });
  await page
    .getByRole("button", { name: "영역을 지정해 장면 추가", exact: true })
    .click();
  await select.selectOption({ label: "요약 발표 · 1장면" });
  await expect(
    page.getByRole("button", { name: "영역을 지정해 장면 추가", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "2번 장면 이름", exact: true })
    .fill("요약 끝");
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "요약 도입",
  );
  await page.keyboard.press("End");
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "요약 끝",
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "현재 발표 여정 삭제", exact: true })
    .click();
  await expect(name).toHaveValue("전체 발표");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(name).toHaveValue("요약 발표");
  await expect(page.locator(".journey-scene")).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).journeys
            ?.length,
      ),
    )
    .toBe(3);
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return {
      doc,
      shared: await readShareHash(new URL(await createShareUrl(doc)).hash),
    };
  });
  expect(shared.shared).toEqual(shared.doc);
  await page.reload();
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await expect(name).toHaveValue("요약 발표");
  await expect(page.locator(".journey-scene")).toHaveCount(2);
  await select.selectOption({ label: "요약 발표 복사본 · 1장면" });
  await expect(sceneName).toHaveValue("복제 도입");
  await page.setViewportSize({ width: 390, height: 844 });
  const manager = page.locator(".journey-manager");
  await expect(manager).toBeVisible();
  const bounds = (await manager.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  for (const control of await manager.locator("select,input,button").all()) {
    const box = (await control.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(bounds.x);
    expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
  }
  await page.screenshot({ path: "/tmp/whole-board-journeys-mobile.png" });
});

test("the last journey can be deleted, undone, kept empty after reload and recreated", async ({
  page,
}) => {
  await page.addInitScript((doc) => {
    if (sessionStorage.getItem("last-journey-seeded")) return;
    sessionStorage.setItem("last-journey-seeded", "yes");
    localStorage.setItem("thoughtspace-board", JSON.stringify(doc));
  }, legacy);
  await page.goto("/");
  const open = () =>
    page.getByRole("button", { name: "발표 여정 설계", exact: true }).click();
  const remove = () =>
    page
      .getByRole("button", { name: "현재 발표 여정 삭제", exact: true })
      .click();
  await open();
  await remove();
  await expect(page.getByText("저장된 발표 여정이 없습니다.")).toBeVisible();
  await expect(page.locator(".journey-scene")).toHaveCount(0);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(
    page.getByRole("textbox", { name: "1번 장면 이름", exact: true }),
  ).toHaveValue("기존 도입");
  await remove();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("thoughtspace-board")!).journeys,
      ),
    )
    .toEqual([]);
  const restored = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return readShareHash(new URL(await createShareUrl(doc)).hash);
  });
  expect(restored).toMatchObject({ journeys: [] });
  await page.reload();
  await open();
  await expect(page.getByText("저장된 발표 여정이 없습니다.")).toBeVisible();
  await page
    .getByRole("button", { name: "새 발표 여정 추가", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "발표 여정 이름", exact: true }),
  ).toHaveValue("발표 여정 1");
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await expect(page.locator(".journey-scene")).toHaveCount(1);
  await remove();
  await expect(page.getByText("저장된 발표 여정이 없습니다.")).toBeVisible();
});
