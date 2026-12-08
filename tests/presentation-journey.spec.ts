import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { captureViewport, sceneView } from "../src/lib/presentation";
import { validDoc } from "../src/lib/board-document";

async function camera(page: Page) {
  return page.locator(".world").evaluate((el) => {
    const m = new DOMMatrixReadOnly((el as HTMLElement).style.transform);
    return {
      x: Number(m.m41.toFixed(3)),
      y: Number(m.m42.toFixed(3)),
      zoom: Number(m.m11.toFixed(3)),
    };
  });
}
const round = (v: { x: number; y: number; zoom: number }) => ({
  x: Number(v.x.toFixed(3)),
  y: Number(v.y.toFixed(3)),
  zoom: Number(v.zoom.toFixed(3)),
});

test("capturing a viewport restores its camera and fits alternate aspect ratios", () => {
  const view = { x: -310, y: 80, zoom: 1.6 },
    size = { w: 1200, h: 800 },
    scene = { id: "a", title: "first", ...captureViewport(view, size) };
  expect(sceneView(scene, size)).toEqual(view);
  const resized = sceneView(scene, { w: 400, h: 800 });
  expect(resized.x + scene.x * resized.zoom).toBeCloseTo(0);
  expect(scene.w * resized.zoom).toBeCloseTo(400);
  expect(scene.h * resized.zoom).toBeLessThanOrEqual(800);
  expect(validDoc({ title: "a", nodes: [], edges: [], scenes: [scene] })).toBe(
    true,
  );
  expect(
    validDoc({
      title: "a",
      nodes: [],
      edges: [],
      scenes: [{ ...scene, w: 0 }],
    }),
  ).toBe(false);
});

test("journey scenes can be captured, named, reordered, deleted and restored", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "1번 장면 이름", exact: true })
    .fill("도입");
  const first = await camera(page);
  await page.mouse.move(1300, 800);
  await page.mouse.wheel(200, 130);
  await expect.poll(() => camera(page)).not.toEqual(first);
  await page
    .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "2번 장면 이름", exact: true })
    .fill("다음 생각");
  const before = await camera(page);
  await page
    .getByRole("button", { name: "2번 장면 순서 이동", exact: true })
    .dragTo(page.locator(".journey-scene").first());
  await expect(
    page.getByRole("textbox", { name: "1번 장면 이름", exact: true }),
  ).toHaveValue("다음 생각");
  await page
    .getByRole("button", { name: "2번 장면 미리보기", exact: true })
    .click();
  await expect.poll(() => camera(page)).toEqual(first);
  await page
    .getByRole("button", { name: "1번 장면 미리보기", exact: true })
    .click();
  await expect.poll(() => camera(page)).toEqual(before);
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.scenes?.map((s: { title: string }) => s.title),
      ),
    )
    .toEqual(["다음 생각", "도입"]);
  await page.reload();
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "2번 장면 이름", exact: true }),
  ).toHaveValue("도입");
  await page
    .getByRole("button", { name: "2번 장면 삭제", exact: true })
    .click();
  await expect(page.locator(".journey-scene")).toHaveCount(1);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator(".journey-scene")).toHaveCount(2);
});

test("presentation follows ordered viewports by keys and buttons, stays read-only and restores editor view", async ({
  page,
}) => {
  const scenes = [
    { id: "s1", title: "처음", x: 0, y: 0, w: 700, h: 500 },
    { id: "s2", title: "자세히", x: 600, y: 300, w: 400, h: 300 },
    { id: "s3", title: "마무리", x: 100, y: 600, w: 900, h: 400 },
  ];
  await page.addInitScript((scenes) => {
    if (sessionStorage.getItem("seed-scenes")) return;
    sessionStorage.setItem("seed-scenes", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "발표 보드",
        nodes: [
          {
            id: "text",
            type: "text",
            x: 100,
            y: 100,
            w: 200,
            h: 80,
            text: "발표 내용",
            color: "#ffffff",
          },
        ],
        edges: [],
        scenes,
      }),
    );
  }, scenes);
  await page.goto("/");
  const original = await camera(page);
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "3개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".scene-counter")).toHaveText("1 / 3");
  await expect(
    page.getByRole("button", { name: "편집으로 돌아가기", exact: true }),
  ).toHaveCount(0);
  let canvas = (await page.locator(".canvas").boundingBox())!;
  const desktopNavigation = (await page
    .locator(".presentation-navigation")
    .boundingBox())!;
  expect(
    canvas.x + canvas.width - desktopNavigation.x - desktopNavigation.width,
  ).toBeCloseTo(12, 0);
  expect(
    canvas.y + canvas.height - desktopNavigation.y - desktopNavigation.height,
  ).toBeCloseTo(18, 0);
  await expect
    .poll(() => camera(page))
    .toEqual(
      round(sceneView(scenes[0], { w: canvas.width, h: canvas.height })),
    );
  await expect(
    page.getByRole("button", { name: "이전 장면", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".scene-counter")).toHaveText("2 / 3");
  await page.keyboard.press("Space");
  await expect(page.locator(".scene-counter")).toHaveText("3 / 3");
  await expect(
    page.getByRole("button", { name: "다음 장면", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Home");
  await expect(page.locator(".scene-counter")).toHaveText("1 / 3");
  await page.getByRole("button", { name: "다음 장면", exact: true }).click();
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "자세히",
  );
  await page.keyboard.press("Delete");
  await page.keyboard.press("Control+a");
  await expect(page.locator(".board-node")).toHaveCount(1);
  const fixed = await camera(page);
  await page.mouse.move(800, 600);
  await page.mouse.wheel(200, 200);
  await expect.poll(() => camera(page)).not.toEqual(fixed);
  await expect(page.locator(".zoom-controls")).toHaveCount(0);
  await page.keyboard.press("+");
  const enlarged = await camera(page);
  expect(enlarged.zoom).toBeGreaterThan(fixed.zoom);
  await page.mouse.move(800, 400);
  await page.mouse.down();
  await page.mouse.move(900, 460, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => camera(page)).not.toEqual(enlarged);
  await expect(page.locator(".scene-counter")).toHaveText("2 / 3");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".scene-counter")).toHaveText("3 / 3");
  await page.keyboard.press("ArrowLeft");
  const restoredScene = sceneView(scenes[1], {
    w: canvas.width,
    h: canvas.height,
  });
  await expect
    .poll(() => camera(page))
    .toEqual({
      x: expect.closeTo(restoredScene.x, 1),
      y: expect.closeTo(restoredScene.y, 1),
      zoom: expect.closeTo(restoredScene.zoom, 2),
    });
  await expect(page.locator(".board-node")).toHaveCount(1);
  await expect(
    page.locator(".node-selected,textarea.inline-editor"),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 900, height: 700 });
  canvas = (await page.locator(".canvas").boundingBox())!;
  await expect
    .poll(() => camera(page))
    .toEqual(
      round(sceneView(scenes[1], { w: canvas.width, h: canvas.height })),
    );
  await page.setViewportSize({ width: 390, height: 700 });
  const navigation = (await page
    .locator(".presentation-navigation")
    .boundingBox())!;
  expect(navigation.x).toBeGreaterThanOrEqual(12);
  expect(navigation.x + navigation.width).toBeCloseTo(378, 0);
  await expect(page.locator(".zoom-controls")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".app")).not.toHaveClass(/presentation/);
  await expect.poll(() => camera(page)).toEqual(original);
  const sharedScenes = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return (
      (await readShareHash(new URL(await createShareUrl(doc)).hash)) as {
        scenes: unknown[];
      }
    ).scenes;
  });
  expect(sharedScenes).toEqual(scenes);
});

test("journey remains open outside and captures a dragged region at the current zoom", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page.locator("#node-step3").click();
  await expect(page.locator(".panel-journey")).toBeVisible();
  await page.mouse.move(1250, 850);
  await page.mouse.wheel(100, 60);
  await page.getByTitle("축소", { exact: true }).click();
  await expect(page.locator(".panel-journey")).toBeVisible();
  const view = await camera(page),
    canvas = (await page.locator(".canvas").boundingBox())!;
  await page
    .getByRole("button", { name: "영역을 지정해 장면 추가", exact: true })
    .click();
  await page.mouse.move(1200, 850);
  await page.mouse.down();
  await page.mouse.move(800, 650, { steps: 6 });
  await expect(page.locator(".scene-region-selection")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".scene-region-selection")).toHaveCount(0);
  await expect(page.locator(".journey-scene")).toHaveCount(1);
  await expect(page.locator(".panel-journey")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.scenes?.length,
      ),
    )
    .toBe(1);
  const scene = await page.evaluate(
    () => JSON.parse(localStorage.getItem("thoughtspace-board")!).scenes[0],
  );
  expect(scene.x).toBeCloseTo((800 - canvas.x - view.x) / view.zoom, 0);
  expect(scene.y).toBeCloseTo((650 - canvas.y - view.y) / view.zoom, 0);
  expect(scene.w).toBeCloseTo(400 / view.zoom, 0);
  expect(scene.h).toBeCloseTo(200 / view.zoom, 0);
  await page
    .getByRole("button", { name: "영역을 지정해 장면 추가", exact: true })
    .click();
  await page.mouse.move(900, 700);
  await page.mouse.down();
  await page.mouse.move(1050, 800, { steps: 3 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".journey-scene")).toHaveCount(1);
  await expect(page.locator(".panel-journey")).toBeVisible();
  await page
    .locator(".panel-journey")
    .getByRole("button", { name: "닫기", exact: true })
    .click();
  await expect(page.locator(".panel-journey")).toHaveCount(0);
});

test("journey closes only with X, moves by its header and keeps compact capture controls", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  const popup = page.locator(".panel-journey");
  await page.mouse.click(1300, 850);
  await page.keyboard.press("Escape");
  await expect(popup).toBeVisible();
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await expect(popup).toBeVisible();
  const a = (await popup.boundingBox())!,
    header = (await popup.locator(".panel-header").boundingBox())!;
  await page.mouse.move(header.x + 70, header.y + 12);
  await page.mouse.down();
  await page.mouse.move(header.x + 320, header.y + 105, { steps: 6 });
  await page.mouse.up();
  const b = (await popup.boundingBox())!;
  expect(b.x - a.x).toBeCloseTo(250, 0);
  expect(b.y - a.y).toBeCloseTo(93, 0);
  const capture = (await page
      .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
      .boundingBox())!,
    region = (await page
      .getByRole("button", { name: "영역을 지정해 장면 추가", exact: true })
      .boundingBox())!;
  expect(capture.y).toBeCloseTo(region.y);
  expect(capture.height).toBeLessThanOrEqual(32);
  await popup.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(popup).toHaveCount(0);
});
test("scene previews render the board itself, drag order persists and presentation returns to journey", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "보드 배경 설정", exact: true })
    .click();
  await page.getByRole("button", { name: "크림 배경", exact: true }).click();
  await page.mouse.click(1300, 850);
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  for (let i = 1; i <= 3; i++) {
    await page
      .getByRole("button", { name: "현재 화면을 장면으로 저장", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: `${i}번 장면 이름`, exact: true })
      .fill(`장면 ${i}`);
  }
  const first = page.locator(".journey-scene").first();
  await expect(first.locator(".journey-scene-surface")).toBeVisible();
  await expect(first.locator(".frame-title")).toHaveText(
    await page.locator(".world .frame-title").first().innerText(),
  );
  await expect(first.locator(".journey-scene-surface")).toHaveCSS(
    "background-color",
    "rgb(255, 248, 232)",
  );
  await expect(first.locator("svg.graph-svg")).toBeVisible();
  await expect(page.getByRole("button", { name: /화면 갱신/ })).toHaveCount(0);
  await page
    .getByRole("button", { name: "3번 장면 순서 이동", exact: true })
    .dragTo(page.locator(".journey-scene").first());
  await expect(
    page.getByRole("textbox", { name: "1번 장면 이름", exact: true }),
  ).toHaveValue("장면 3");
  await expect(
    page.getByRole("textbox", { name: "2번 장면 이름", exact: true }),
  ).toHaveValue("장면 1");
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("thoughtspace-board") || "null",
        )?.scenes?.map((s: { title: string }) => s.title),
      ),
    )
    .toEqual(["장면 3", "장면 1", "장면 2"]);
  await page
    .getByRole("button", { name: "3개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".panel-journey")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel-journey")).toBeVisible();
});

test("presentation without a journey supports drag, trackpad zoom and view shortcuts without editing", async ({
  page,
}) => {
  await page.goto("/");
  const nodes = await page.locator(".board-node").count();
  const original = await camera(page);
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  await expect(page.locator(".app")).toHaveClass(/presentation/);
  await expect(page.locator(".zoom-controls")).toBeVisible();
  await page.getByTitle("100%로 보기", { exact: true }).click();
  await expect.poll(() => camera(page)).toMatchObject({ zoom: 1 });
  const before = await camera(page);
  await page.mouse.move(900, 450);
  await page.mouse.down();
  await page.mouse.move(980, 510, { steps: 4 });
  await page.mouse.up();
  const moved = await camera(page);
  expect(moved.x).toBeCloseTo(before.x + 80, 1);
  expect(moved.y).toBeCloseTo(before.y + 60, 1);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -30);
  await page.keyboard.up("Control");
  await expect.poll(async () => (await camera(page)).zoom).toBeGreaterThan(1);
  await page.keyboard.press("-");
  await page.keyboard.press("0");
  await page.locator(".canvas").dblclick({ position: { x: 900, y: 500 } });
  await page.keyboard.press("Delete");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".board-node")).toHaveCount(nodes);
  await expect(
    page.locator(".node-selected,textarea.inline-editor"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect.poll(() => camera(page)).toEqual(original);
});

test("the main presentation button ignores saved scenes while journey playback follows them", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "발표 진입 분리",
        edges: [],
        nodes: [
          {
            id: "content",
            type: "text",
            x: 100,
            y: 100,
            w: 300,
            h: 100,
            text: "전체 보드",
            color: "#ffffff",
          },
        ],
        scenes: [
          { id: "a", title: "첫 장면", x: 1000, y: 1000, w: 500, h: 400 },
          { id: "b", title: "둘째 장면", x: 2000, y: 1000, w: 500, h: 400 },
        ],
      }),
    );
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  await expect(page.locator(".app")).toHaveClass(/presentation/);
  await expect(page.locator(".presentation-navigation")).toHaveCount(0);
  await page.getByTitle("화면에 맞추기 (0)", { exact: true }).click();
  const free = await camera(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect.poll(() => camera(page)).toEqual(free);
  await expect(page.locator(".presentation-navigation")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel-journey")).toBeVisible();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".scene-counter")).toHaveText("2 / 2");
  await expect(page.locator(".presentation-navigation strong")).toHaveText(
    "둘째 장면",
  );
});
