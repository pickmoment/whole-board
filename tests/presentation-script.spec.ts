import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { validDoc } from "../src/lib/board-document";
import type { Doc } from "../src/lib/board-types";

const doc: Doc = {
  title: "발표 스크립트",
  scenes: [
    { id: "intro", title: "도입", x: 0, y: 0, w: 800, h: 600 },
    {
      id: "end",
      title: "마무리",
      x: 900,
      y: 0,
      w: 800,
      h: 600,
      script: "두 번째 장면의 대본",
    },
  ],
  nodes: [
    {
      id: "content",
      type: "text",
      x: 100,
      y: 100,
      w: 400,
      h: 100,
      text: "청중에게 보이는 내용",
      color: "#ffffff",
    },
  ],
  edges: [],
};

test("optional scene scripts validate without changing older boards", () => {
  expect(validDoc(doc)).toBe(true);
  for (const script of ["", "대본\n강조할 말", "a".repeat(20_000)])
    expect(validDoc({ ...doc, scenes: [{ ...doc.scenes![0], script }] })).toBe(
      true,
    );
  for (const script of [null, 12, {}, "a".repeat(20_001)])
    expect(validDoc({ ...doc, scenes: [{ ...doc.scenes![0], script }] })).toBe(
      false,
    );
});

test("scene scripts persist, undo and share as source while a separate presenter window follows the audience", async ({
  page,
}, testInfo) => {
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem("scripts-seeded")) return;
    sessionStorage.setItem("scripts-seeded", "yes");
    localStorage.setItem("thoughtspace-board", JSON.stringify(seed));
  }, doc);
  await page.goto("/");
  const open = () =>
    page.getByRole("button", { name: "발표 여정 설계", exact: true }).click();
  await open();
  const toggle = page.getByRole("button", {
    name: "1번 장면 스크립트",
    exact: true,
  });
  await toggle.click();
  const editor = page.getByRole("textbox", {
    name: "1번 장면 발표 스크립트",
    exact: true,
  });
  const text =
    "발표자만 보는 대본\n강조할 말 </script><script>window.injected=true</script>";
  await editor.fill(text);
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-has-script", "true");
  await page
    .getByRole("button", { name: "실행 취소 (⌘Z)", exact: true })
    .click();
  await expect(toggle).toHaveAttribute("data-has-script", "false");
  await page
    .getByRole("button", { name: "다시 실행 (⌘⇧Z)", exact: true })
    .click();
  await expect(toggle).toHaveAttribute("data-has-script", "true");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).scenes[0]
            .script,
      ),
    )
    .toBe(text);
  const shared = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const original = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return readShareHash(new URL(await createShareUrl(original)).hash);
  });
  expect(shared).toMatchObject({
    scenes: [{ script: text }, { script: "두 번째 장면의 대본" }],
  });
  await page.reload();
  await open();
  await toggle.click();
  await expect(editor).toHaveValue(text);
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "발표 여정을 공유용 HTML로 저장",
      exact: true,
    })
    .click();
  await page
    .getByRole("menuitem", { name: "배포용 HTML", exact: true })
    .click();
  const download = await downloaded;
  const filename = testInfo.outputPath("public.html");
  await download.saveAs(filename);
  const html = await readFile(filename, "utf8");
  expect(html).not.toContain("발표자만 보는 대본");
  expect(html).not.toContain("두 번째 장면의 대본");
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  const popupEvent = page.waitForEvent("popup");
  await page
    .getByRole("menuitem", { name: "스크립트 창과 함께 시작", exact: true })
    .click();
  const presenter = await popupEvent;
  await expect(
    page.getByText("발표자만 보는 대본", { exact: false }),
  ).toHaveCount(0);
  await presenter.waitForLoadState();
  await expect(
    presenter.getByRole("main", { name: "현재 장면 발표 스크립트" }),
  ).toHaveText(text);
  expect(
    await presenter.evaluate(
      () => (window as Window & { injected?: boolean }).injected,
    ),
  ).toBeUndefined();
  await expect(
    page.getByRole("button", { name: "발표자 창 열기", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "도입",
  );
  await page.evaluate(() =>
    window.postMessage(
      {
        type: "whole-board-presenter-navigate",
        token: "wrong-token",
        index: 1,
      },
      location.origin,
    ),
  );
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await presenter
    .getByRole("button", { name: "다음 장면", exact: true })
    .click();
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await expect(presenter.locator("#script")).toHaveText("두 번째 장면의 대본");
  await page.getByRole("button", { name: "이전 장면", exact: true }).click();
  await expect(presenter.locator("#script")).toHaveText(text);
  await presenter.setViewportSize({ width: 390, height: 600 });
  await presenter.screenshot({ path: testInfo.outputPath("presenter.png") });
  await page.screenshot({ path: testInfo.outputPath("audience.png") });
  await page.keyboard.press("Escape");
  await expect.poll(() => presenter.isClosed()).toBe(true);
  await expect(page.locator(".app")).not.toHaveClass(/presentation/);
});

test("a blocked presenter popup keeps the audience presentation running", async ({
  page,
}) => {
  await page.addInitScript(
    (seed) => localStorage.setItem("thoughtspace-board", JSON.stringify(seed)),
    doc,
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await page.evaluate(() => {
    window.open = () => null;
  });
  await page
    .getByRole("menuitem", { name: "스크립트 창과 함께 시작", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("팝업을 허용");
  await expect(page.locator(".app")).toHaveClass(/presentation/);
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
});

test("journey uses available height, full-width name and grouped actions, and can start without scripts", async ({
  page,
  context,
}) => {
  const many = {
    ...doc,
    scenes: Array.from({ length: 12 }, (_, i) => ({
      ...doc.scenes![i % 2],
      id: String(i),
      title: `장면 ${i + 1}`,
    })),
  };
  await page.addInitScript(
    (seed) => localStorage.setItem("thoughtspace-board", JSON.stringify(seed)),
    many,
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const panel = page.locator(".panel-journey");
    const title = page.getByRole("textbox", {
      name: "발표 여정 이름",
      exact: true,
    });
    const row = page.locator(".journey-action-row");
    const titleBox = (await title.boundingBox())!;
    const rowBox = (await row.boundingBox())!;
    const panelBox = (await panel.boundingBox())!;
    const canvasBox = (await page.locator(".canvas").boundingBox())!;
    expect(titleBox.width).toBeCloseTo(rowBox.width, 0);
    expect(rowBox.y).toBeGreaterThan(titleBox.y + titleBox.height);
    expect(panelBox.height).toBeGreaterThan(canvasBox.height * 0.8);
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(
      canvasBox.y + canvasBox.height,
    );
    await expect(row.getByRole("group")).toHaveCount(2);
    for (const button of await row.locator("button").all()) {
      const box = (await button.boundingBox())!;
      expect(box.y).toBeCloseTo(rowBox.y, 0);
    }
    expect(
      await page
        .locator(".journey-scenes")
        .evaluate((el) => el.scrollHeight > el.clientHeight),
    ).toBe(true);
  }
  await page.screenshot({ path: "/tmp/whole-board-journey-tall.png" });
  await page
    .getByRole("button", { name: "12개 장면으로 발표 시작", exact: true })
    .click();
  await page
    .getByRole("menuitem", { name: "발표만 시작", exact: true })
    .click();
  await expect(page.locator(".app")).toHaveClass(/presentation/);
  await expect(
    page.getByRole("button", { name: "발표자 창 열기", exact: true }),
  ).toHaveCount(0);
  expect(context.pages()).toHaveLength(1);
});

test("starting a scripted journey from fullscreen opens normal-sized notes", async ({
  page,
}) => {
  await page.addInitScript((seed) => {
    localStorage.setItem("thoughtspace-board", JSON.stringify(seed));
  }, doc);
  await page.goto("/");
  await page
    .getByRole("button", { name: "전체 화면 보기", exact: true })
    .click();
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  const popupEvent = page.waitForEvent("popup");
  await page
    .getByRole("menuitem", { name: "스크립트 창과 함께 시작", exact: true })
    .click();
  const notes = await popupEvent;
  await notes.waitForLoadState();
  expect(await notes.evaluate(() => !!document.fullscreenElement)).toBe(false);
  const geometry = await notes.evaluate(() => ({
    w: innerWidth,
    h: innerHeight,
    aw: screen.availWidth,
    ah: screen.availHeight,
  }));
  expect(geometry.w).toBeLessThanOrEqual(620);
  expect(geometry.h).toBeLessThanOrEqual(760);
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect(page.locator(".presentation-navigation")).toBeVisible();
  await notes.getByRole("button", { name: "다음 장면", exact: true }).click();
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "마무리",
  );
  await notes.close();
});
