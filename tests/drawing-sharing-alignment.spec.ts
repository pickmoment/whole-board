import { expect, test } from "@playwright/test";

test("drawing presets apply to pen and path and custom settings survive reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "펜", exact: true }).click();
  await page.getByRole("button", { name: "마커", exact: true }).click();
  await page.mouse.move(1000, 800);
  await page.mouse.down();
  await page.mouse.move(1200, 840, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".node-pen polyline")).toHaveAttribute(
    "stroke-width",
    "16",
  );
  await expect(page.locator(".node-pen polyline")).toHaveAttribute(
    "stroke",
    "rgba(233, 186, 54, 0.3)",
  );
  await page.getByRole("button", { name: "그리기 스타일 설정" }).click();
  await page.getByRole("spinbutton", { name: "그리기 선 두께" }).fill("9");
  await page.getByRole("textbox", { name: "프리셋 이름" }).fill("설계용");
  await page.getByRole("button", { name: "프리셋 저장", exact: true }).click();
  await page.getByRole("button", { name: "그리기 설정 닫기" }).click();
  await page.getByRole("button", { name: "패스", exact: true }).click();
  await page.mouse.click(1000, 650);
  await page.mouse.click(1150, 700);
  await expect(page.locator(".path-draft-svg path")).toHaveAttribute(
    "stroke-width",
    "9",
  );
  await page.keyboard.press("Enter");
  await expect(page.locator(".node-path svg path")).toHaveAttribute(
    "stroke-width",
    "9",
  );
  await page.getByRole("button", { name: "선택", exact: true }).click();
  await page.locator(".node-path").click({ position: { x: 50, y: 15 } });
  await page.getByRole("spinbutton", { name: "선택한 선 두께" }).fill("5");
  await page.getByRole("spinbutton", { name: "선택한 선 두께" }).press("Tab");
  await expect(page.locator(".node-path svg path")).toHaveAttribute(
    "stroke-width",
    "5",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { type: string }) => n.type === "path")
            ?.strokeWidth,
      ),
    )
    .toBe(5);
  await page.reload();
  await expect(page.locator(".node-path svg path")).toHaveAttribute(
    "stroke-width",
    "5",
  );
  await page.getByRole("button", { name: "펜", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "설계용", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "기본 펜", exact: true }).click();
  await page.getByRole("button", { name: "설계용", exact: true }).click();
  await expect(page.locator(".drawing-width-value")).toHaveText("9px");
  await page.getByRole("button", { name: "그리기 스타일 설정" }).click();
  await page.mouse.click(1300, 900);
  await expect(page.locator(".drawing-style-menu")).toHaveCount(0);
});

test("text alignment affects Markdown, supports undo, save and shape conversion", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-label").click();
  const text = page.locator("#node-label .markdown-body");
  await page.getByRole("button", { name: "오른쪽 정렬", exact: true }).click();
  await expect(text).toHaveCSS("text-align", "right");
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(text).toHaveCSS("text-align", "left");
  await page.locator("#node-label").click();
  await page.getByRole("button", { name: "가운데 정렬", exact: true }).click();
  await page.getByRole("combobox", { name: "요소 종류" }).selectOption("rect");
  await expect(text).toHaveCSS("text-align", "center");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "label")?.textAlign,
      ),
    )
    .toBe("center");
  await page.reload();
  await expect(text).toHaveCSS("text-align", "center");
});

test("share URL round trips editable Unicode board without overwriting existing boards", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "보드 이름", exact: true })
    .fill("공유할 생각 🧠");
  await page.locator("#node-label").click();
  await page.getByRole("button", { name: "오른쪽 정렬", exact: true }).click();
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  await page.getByRole("button", { name: /URL로 내보내기/ }).click();
  const input = page.getByRole("textbox", { name: "보드 공유 URL" });
  await expect(input).toHaveValue(/#board=b1\./);
  const link = await input.inputValue();
  expect(link.length).toBeLessThan(8000);
  await page.getByRole("button", { name: "공유 창 닫기" }).click();
  await page
    .getByRole("textbox", { name: "보드 이름", exact: true })
    .fill("기존 보드 보존");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.title,
      ),
    )
    .toBe("기존 보드 보존");
  const receiver = await context.newPage();
  await receiver.goto(link);
  await expect(
    receiver.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue("공유할 생각 🧠");
  await expect(receiver.locator(".board-list .board-nav")).toHaveCount(2);
  await expect(receiver.locator("#node-label .markdown-body")).toHaveCSS(
    "text-align",
    "right",
  );
  expect(await receiver.evaluate(() => location.hash)).toBe("");
  await receiver.reload();
  await expect(receiver.locator(".board-list .board-nav")).toHaveCount(2);
  await receiver
    .locator(".board-list .board-nav")
    .filter({ hasText: "기존 보드 보존" })
    .click();
  await expect(receiver.locator(".board-node")).toHaveCount(10);
});

test("invalid shared data leave local content intact", async ({ page }) => {
  await page.goto("/#board=b1.broken");
  await expect(page.locator(".toast")).toContainText("공유 링크가 올바르지");
  await expect(page.locator(".board-node")).toHaveCount(10);
  const hash = await page.evaluate(async () => {
    const { createShareUrl } = await import("/src/lib/share-url.ts");
    return new URL(
      await createShareUrl({
        title: "invalid",
        nodes: [{ type: "evil" }],
        edges: [],
      }),
    ).hash;
  });
  await page.goto("/" + hash);
  await expect(page.locator(".toast")).toContainText("공유 링크가 올바르지");
  await expect(page.locator(".board-node")).toHaveCount(10);
});

for (const width of [1440, 1920]) {
  test(`collapsed sidebar keeps board and header at full width at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await page.getByTitle("사이드바 접기", { exact: true }).click();
    const bounds = await page.locator(".canvas").boundingBox();
    expect(bounds!.x).toBe(0);
    expect(bounds!.width).toBe(width);
    const header = await page.locator(".board-header").boundingBox();
    expect(header!.width).toBe(width);
    await page.getByTitle("사이드바 펼치기", { exact: true }).click();
    expect((await page.locator(".canvas").boundingBox())!.width).toBeLessThan(
      width,
    );
  });
}

test("Brotli sharing shrinks repeated Korean board geometry and restores it exactly", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = {
      title: "100개의 생각",
      font: "pretendard",
      fontSize: 18,
      lineHeight: 1.6,
      nodes: Array.from({ length: 100 }, (_, i) => ({
        id: `note-${i}`,
        type: "sticky",
        x: (i % 10) * 250,
        y: Math.floor(i / 10) * 180,
        w: 220,
        h: 150,
        text: `아이디어 ${i}\n\n새로운 생각을 펼치고 연결해 보세요. 팀의 다음 행동과 해결할 문제를 기록합니다.`,
        color: "#f5e7a4",
      })),
      edges: [],
    };
    const bytes = new TextEncoder().encode(JSON.stringify(doc));
    const deflate = await new Response(
      new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate")),
    ).arrayBuffer();
    const url = await createShareUrl(doc),
      restored = await readShareHash(new URL(url).hash);
    return {
      hash: new URL(url).hash.length,
      baseline: Math.ceil((deflate.byteLength * 4) / 3),
      equal: JSON.stringify(restored) === JSON.stringify(doc),
    };
  });
  expect(result.equal).toBe(true);
  expect(result.hash).toBeLessThan(result.baseline * 0.8);
});
