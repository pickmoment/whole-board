import { expect, test, type Page } from "@playwright/test";

const original = {
  canvas: "ctx.fillStyle='#2255bb';ctx.fillRect(0,0,width,height);",
  mermaid: "flowchart LR\n  A[시작] --> B[이전 내용]",
};
const changed = {
  canvas:
    "ctx.fillStyle='#cc3344';ctx.fillRect(0,0,width,height);document.body.dataset.run=String(Math.random());",
  mermaid: "flowchart LR\n  A[시작] --> B[바뀐 내용]",
};
async function open(page: Page, kind: "canvas" | "mermaid") {
  await page.addInitScript(
    ({ kind, code }) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "코드 편집",
          edges: [],
          nodes: [
            {
              id: "code",
              type: kind,
              text: code,
              x: 250,
              y: 180,
              w: 460,
              h: 300,
              color: "#ffffff",
            },
          ],
        }),
      );
    },
    { kind, code: original[kind] },
  );
  await page.goto("/");
  await page.locator("#node-code").click({ position: { x: 2, y: 2 } });
  await page
    .getByRole("button", {
      name: kind === "canvas" ? "JavaScript 코드 편집" : "내용 편집",
      exact: true,
    })
    .click();
  return page.getByRole("dialog", {
    name: kind === "canvas" ? "JavaScript Canvas 편집" : "Mermaid 편집",
    exact: true,
  });
}
const pixel = (page: Page, selector: string) =>
  page
    .frameLocator(selector)
    .locator("canvas")
    .evaluate((el: HTMLCanvasElement) =>
      Array.from(el.getContext("2d")!.getImageData(1, 1, 1, 1).data),
    );

for (const kind of ["canvas", "mermaid"] as const) {
  test(`${kind} drafts preview without changing board, cancel discards and apply is one undo`, async ({
    page,
  }) => {
    const modal = await open(page, kind);
    const editor = modal.getByRole("textbox");
    await editor.fill(changed[kind]);
    if (kind === "canvas") {
      await expect
        .poll(() => pixel(page, ".code-item-rendered iframe"))
        .toEqual([204, 51, 68, 255]);
      await expect
        .poll(() => pixel(page, "#node-code iframe"))
        .toEqual([34, 85, 187, 255]);
    } else {
      await expect(modal.locator(".mermaid-content svg")).toContainText(
        "바뀐 내용",
      );
      await expect(page.locator("#node-code svg")).toContainText("이전 내용");
    }
    const source = await modal.locator(".code-item-source").boundingBox();
    const preview = await modal.locator(".code-item-preview").boundingBox();
    expect(preview!.x).toBeGreaterThan(source!.x + source!.width);
    await modal.getByRole("button", { name: "취소", exact: true }).click();
    await page
      .getByRole("button", {
        name: kind === "canvas" ? "JavaScript 코드 편집" : "내용 편집",
        exact: true,
      })
      .click();
    await expect(editor).toHaveValue(original[kind]);
    await editor.fill(changed[kind]);
    await editor.press("Control+Shift+Enter");
    await expect(modal).toHaveCount(0);
    if (kind === "canvas")
      await expect
        .poll(() => pixel(page, "#node-code iframe"))
        .toEqual([204, 51, 68, 255]);
    else
      await expect(page.locator("#node-code svg")).toContainText("바뀐 내용");
    await page.keyboard.press("Control+z");
    if (kind === "canvas")
      await expect
        .poll(() => pixel(page, "#node-code iframe"))
        .toEqual([34, 85, 187, 255]);
    else
      await expect(page.locator("#node-code svg")).toContainText("이전 내용");
    await page.locator("#node-code").click({ position: { x: 2, y: 2 } });
    await page
      .getByRole("button", {
        name: kind === "canvas" ? "JavaScript 코드 편집" : "내용 편집",
        exact: true,
      })
      .click();
    await expect(editor).toHaveValue(original[kind]);
    if (kind === "mermaid")
      await expect(modal.locator(".mermaid-content svg")).toBeVisible();
    await page.screenshot({
      path: `/tmp/whole-board-${kind}-editor-desktop.png`,
      animations: "disabled",
    });
  });
}

test("Canvas manual run and restart work while automatic preview is paused", async ({
  page,
}) => {
  const modal = await open(page, "canvas");
  await modal.getByRole("checkbox", { name: "자동 미리보기" }).uncheck();
  const editor = modal.getByRole("textbox");
  await editor.fill(changed.canvas);
  await expect(modal.getByRole("status")).toContainText("변경사항 대기 중");
  await editor.press("Control+Enter");
  const body = page.frameLocator(".code-item-rendered iframe").locator("body");
  await expect
    .poll(() => pixel(page, ".code-item-rendered iframe"))
    .toEqual([204, 51, 68, 255]);
  const run = await body.getAttribute("data-run");
  await modal.getByRole("button", { name: "실행", exact: true }).click();
  await expect(body).not.toHaveAttribute("data-run", run!);
  await expect
    .poll(() => pixel(page, "#node-code iframe"))
    .toEqual([34, 85, 187, 255]);
  await editor.fill("throw new Error('실행 오류 확인');");
  await editor.press("Control+Enter");
  await expect(modal.locator(".canvas-code-error")).toHaveText(
    "실행 오류 확인",
  );
  await expect(editor).toHaveValue("throw new Error('실행 오류 확인');");
});

test("indentation supports multiple lines and keyboard shortcuts remain inside the editor", async ({
  page,
}) => {
  const modal = await open(page, "canvas");
  const editor = modal.getByRole("textbox");
  await editor.fill("first\nsecond");
  await editor.selectText();
  await editor.press("Tab");
  await expect(editor).toHaveValue("  first\n  second");
  await editor.press("Shift+Tab");
  await expect(editor).toHaveValue("first\nsecond");
  await modal.getByRole("button", { name: "닫기", exact: true }).focus();
  await page.keyboard.press("Delete");
  await expect(page.locator("#node-code")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
});

for (const kind of ["canvas", "mermaid"] as const) {
  test(`${kind} mobile tabs and visible viewport keep actions above keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const modal = await open(page, kind);
    await expect(modal.locator(".code-item-source")).toBeVisible();
    await expect(modal.locator(".code-item-preview")).toBeHidden();
    await modal.getByRole("tab", { name: "미리보기", exact: true }).click();
    await expect(modal.locator(".code-item-preview")).toBeVisible();
    await expect(modal.locator(".code-item-source")).toBeHidden();
    await modal.getByRole("tab", { name: "코드", exact: true }).click();
    await expect(modal.getByRole("textbox")).toBeFocused();
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        get: () => 380,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect
      .poll(async () => {
        const box = await modal
          .getByRole("button", { name: "적용", exact: true })
          .boundingBox();
        return box!.y + box!.height;
      })
      .toBeLessThanOrEqual(380);
    await page.screenshot({
      path: `/tmp/whole-board-${kind}-editor-mobile.png`,
    });
  });
}
