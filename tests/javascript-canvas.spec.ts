import { expect, test } from "@playwright/test";
test("JavaScript Canvas draws, edits code, contains errors, resizes and survives reload", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "JavaScript Canvas 추가", exact: true })
    .click();
  await expect(page.locator(".node-canvas")).toHaveCount(1);
  const frame = page.frameLocator(".node-canvas iframe");
  await expect(frame.locator("canvas")).toBeVisible();
  await page.locator(".node-canvas").dblclick({ position: { x: 80, y: 80 } });
  const editor = page.getByRole("textbox", {
    name: "JavaScript Canvas 코드",
    exact: true,
  });
  await editor.fill(
    `draw((ctx,w,h)=>{ctx.fillStyle='#ff0000';ctx.fillRect(0,0,w,h);});`,
  );
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect
    .poll(() =>
      frame
        .locator("canvas")
        .evaluate(
          (el) =>
            (el as HTMLCanvasElement).getContext("2d")!.getImageData(1, 1, 1, 1)
              .data[0],
        ),
    )
    .toBe(255);
  await page.locator(".node-canvas").click({ position: { x: 80, y: 80 } });
  await page.getByRole("spinbutton", { name: "너비", exact: true }).fill("520");
  await expect
    .poll(() =>
      frame.locator("canvas").evaluate((el) => (el as HTMLCanvasElement).width),
    )
    .toBeGreaterThanOrEqual(518);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { type: string }) => n.type === "canvas")?.text,
      ),
    )
    .toContain("#ff0000");
  await page.reload();
  await expect
    .poll(() =>
      page
        .frameLocator(".node-canvas iframe")
        .locator("canvas")
        .evaluate(
          (el) =>
            (el as HTMLCanvasElement).getContext("2d")!.getImageData(1, 1, 1, 1)
              .data[0],
        ),
    )
    .toBe(255);
  await page.locator(".node-canvas").dblclick({ position: { x: 80, y: 80 } });
  await page
    .getByRole("textbox", { name: "JavaScript Canvas 코드", exact: true })
    .fill(`throw new Error('예제 오류');`);
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator(".node-canvas .canvas-code-error")).toHaveText(
    "예제 오류",
  );
});
test("Canvas code cannot access board storage or make external network requests", async ({
  page,
}) => {
  let network = 0;
  await page.route("https://canvas.example.invalid/**", (route) => {
    network++;
    return route.abort();
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "JavaScript Canvas 추가", exact: true })
    .click();
  await page.locator(".node-canvas").dblclick({ position: { x: 80, y: 80 } });
  await page
    .getByRole("textbox", { name: "JavaScript Canvas 코드", exact: true })
    .fill(
      `try { parent.localStorage.getItem('whole-board-workspace'); document.body.dataset.isolated='no'; } catch(e) { document.body.dataset.isolated='yes'; } fetch('https://canvas.example.invalid/blocked').catch(()=>document.body.dataset.blocked='yes'); draw((ctx,w,h)=>ctx.fillRect(0,0,w,h));`,
    );
  await page.getByRole("button", { name: "적용", exact: true }).click();
  const body = page.frameLocator(".node-canvas iframe").locator("body");
  await expect(body).toHaveAttribute("data-isolated", "yes");
  await expect(body).toHaveAttribute("data-blocked", "yes");
  expect(network).toBe(0);
  await expect(page.locator(".node-canvas iframe")).toHaveAttribute(
    "sandbox",
    "allow-scripts",
  );
});

test("runtime tools stay outside Canvas content while interaction and restart remain available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "Canvas 도구 위치",
        edges: [],
        nodes: [
          {
            id: "calculator",
            type: "canvas",
            x: 230,
            y: 160,
            w: 500,
            h: 300,
            color: "#ffffff",
            text: `document.body.dataset.clicked='0'; addEventListener('keydown',e=>{document.body.dataset.key=e.key;}); draw((ctx,w,h)=>{ctx.fillStyle='#203b2e';ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffffff';ctx.font='28px sans-serif';ctx.textAlign='right';ctx.fillText('615',w-8,32);}); canvas.addEventListener('pointerdown',()=>{document.body.dataset.clicked=String(Number(document.body.dataset.clicked)+1);});`,
          },
        ],
      }),
    );
  });
  await page.goto("/");
  const node = page.locator("#node-calculator");
  await node.click({ position: { x: 40, y: 40 } });
  const controls = node.getByRole("group", { name: "Canvas 실행 도구" });
  await expect(controls).toBeVisible();
  await expect(controls.locator("button").last()).toHaveAttribute(
    "aria-label",
    "Canvas 조작 모드",
  );
  const content = (await node.locator("iframe").boundingBox())!;
  const tools = (await controls.boundingBox())!;
  expect(tools.y + tools.height).toBeLessThan(content.y);
  expect(tools.x).toBeGreaterThanOrEqual(content.x);
  expect(tools.x + tools.width).toBeLessThanOrEqual(
    content.x + content.width + 1,
  );
  await node
    .getByRole("button", { name: "Canvas 조작 모드", exact: true })
    .click();
  const frame = page.frameLocator("#node-calculator iframe");
  const canvas = frame.locator("canvas");
  const size = await canvas.boundingBox();
  await canvas.click({ position: { x: size!.width - 10, y: 10 } });
  await expect(frame.locator("body")).toHaveAttribute("data-clicked", "1");
  await page.keyboard.press("Escape");
  await expect(frame.locator("body")).toHaveAttribute("data-key", "Escape");
  await expect(node.locator(".javascript-canvas-content")).toHaveClass(
    /is-interactive/,
  );
  await expect(
    node.getByRole("button", { name: "Canvas 선택 모드", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("7");
  await page.keyboard.press("Enter");
  await expect(frame.locator("body")).toHaveAttribute("data-key", "Enter");
  await canvas.click({ position: { x: size!.width - 10, y: 10 } });
  await expect(frame.locator("body")).toHaveAttribute("data-clicked", "2");
  await node
    .getByRole("button", { name: "Canvas 다시 실행", exact: true })
    .click();
  await expect(frame.locator("body")).toHaveAttribute("data-clicked", "0");
  await node
    .getByRole("button", { name: "Canvas 선택 모드", exact: true })
    .click();
  await expect(
    node.getByRole("button", { name: "Canvas 조작 모드", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".edit-code-modal")).toHaveCount(0);
});

test("only the Canvas receiving keyboard focus is highlighted when several are interactive", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const code = `draw((ctx,w,h)=>{ctx.fillStyle='#e1ebdd';ctx.fillRect(0,0,w,h);}); addEventListener('keydown',e=>{document.body.dataset.key=e.key;});`;
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "Canvas 포커스",
        edges: [],
        nodes: [
          {
            id: "first",
            type: "canvas",
            x: 120,
            y: 160,
            w: 320,
            h: 200,
            color: "#ffffff",
            text: code,
          },
          {
            id: "second",
            type: "canvas",
            x: 610,
            y: 160,
            w: 320,
            h: 200,
            color: "#ffffff",
            text: code,
          },
        ],
      }),
    );
  });
  await page.goto("/");
  const first = page.locator("#node-first"),
    second = page.locator("#node-second");
  for (const node of [first, second]) {
    await node.click({ position: { x: 40, y: 40 } });
    await node
      .getByRole("button", { name: "Canvas 조작 모드", exact: true })
      .click();
  }
  await expect(
    page.locator(".javascript-canvas-content.is-interactive"),
  ).toHaveCount(2);
  await expect(page.locator(".canvas-keyboard-status")).toHaveCount(0);
  const a = page.frameLocator("#node-first iframe"),
    b = page.frameLocator("#node-second iframe");
  await a.locator("canvas").click({ position: { x: 40, y: 40 } });
  await expect(first.locator(".has-keyboard-focus")).toHaveCount(1);
  await expect(page.locator(".canvas-keyboard-status")).toHaveCount(1);
  await expect(first.getByRole("status")).toHaveAccessibleName(
    "키보드 제어 중",
  );
  await expect(first.getByRole("status")).toHaveText("키보드 제어 중");
  await expect(second.getByRole("status")).toHaveText("제어 중");
  await page.screenshot({ path: "/tmp/whole-board-js-control.png" });

  await page.keyboard.press("a");
  await expect(a.locator("body")).toHaveAttribute("data-key", "a");
  await expect(b.locator("body")).not.toHaveAttribute("data-key");
  await b.locator("canvas").click({ position: { x: 40, y: 40 } });
  await expect(second.locator(".has-keyboard-focus")).toHaveCount(1);
  await expect(first.locator(".has-keyboard-focus")).toHaveCount(0);
  await expect(page.locator(".canvas-keyboard-status")).toHaveCount(1);
  await page.keyboard.press("b");
  await expect(b.locator("body")).toHaveAttribute("data-key", "b");
  await expect(a.locator("body")).toHaveAttribute("data-key", "a");
  await page.keyboard.press("Escape");
  await expect(b.locator("body")).toHaveAttribute("data-key", "Escape");
  await expect(second.locator(".has-keyboard-focus")).toHaveCount(1);
  await page.getByRole("textbox", { name: "보드 이름", exact: true }).click();
  await expect(
    page.locator(".has-keyboard-focus,.canvas-keyboard-status"),
  ).toHaveCount(0);
  await expect(
    page.locator(".javascript-canvas-content.is-interactive"),
  ).toHaveCount(2);
});
