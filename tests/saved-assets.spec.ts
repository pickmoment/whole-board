import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window !== window.top || sessionStorage.getItem("assets-seed")) return;
    sessionStorage.setItem("assets-seed", "1");
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "원본 보드",
        fontSize: 22,
        lineHeight: 1.4,
        nodes: [
          {
            id: "a",
            type: "rect",
            x: 230,
            y: 180,
            w: 180,
            h: 100,
            color: "#ffffff",
            text: "시작",
          },
          {
            id: "b",
            type: "rect",
            x: 600,
            y: 180,
            w: 180,
            h: 100,
            color: "#ffffff",
            text: "완료",
          },
        ],
        edges: [
          {
            id: "edge",
            from: "a",
            to: "b",
            color: "#355344",
            startArrow: "circle",
            endArrow: "diamond",
            strokeWidth: 5,
          },
        ],
      }),
    );
  });
  await page.goto("/");
});

test("saved selections work across boards with new IDs, internal edges, typography, rename and deletion", async ({
  page,
}) => {
  await page.locator("#node-a").click();
  await page.locator("#node-b").click({ modifiers: ["Shift"] });
  await page.keyboard.press("Control+g");
  const box = page.getByRole("region", { name: "내 보관함" });
  await box
    .getByRole("button", { name: "선택 항목을 내 보관함에 저장", exact: true })
    .click();
  await expect(page.locator(".sidebar-asset")).toHaveCount(1);
  await page.locator(".sidebar-asset").click();
  await expect(page.locator(".canvas .board-node")).toHaveCount(4);
  await expect(page.locator(".canvas .node-selected")).toHaveCount(2);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await expect(page.locator(".canvas .board-node")).toHaveCount(2);
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .click();
  await page.locator(".new-board-modal input").fill("재사용 보드");
  await page.getByRole("button", { name: "새 보드 시작", exact: true }).click();
  await expect(page.locator(".canvas .board-node")).toHaveCount(0);
  await page.locator(".sidebar-asset").click();
  await expect(page.locator(".canvas .board-node")).toHaveCount(2);
  await expect(page.locator(".canvas .node-selected")).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board") || "null")
            ?.nodes.length,
      ),
    )
    .toBe(2);
  const doc = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!),
  );
  expect(doc.nodes.map((n: any) => n.id)).not.toContain("a");
  expect(doc.nodes[0].fontSize).toBe(22);
  expect(doc.nodes[0].lineHeight).toBe(1.4);
  expect(doc.nodes[0].groupId).toBe(doc.nodes[1].groupId);
  expect(doc.edges).toHaveLength(1);
  expect(doc.edges[0]).toMatchObject({
    from: doc.nodes[0].id,
    to: doc.nodes[1].id,
    strokeWidth: 5,
    startArrow: "circle",
    endArrow: "diamond",
  });
  await page.reload();
  await expect(page.locator(".sidebar-asset")).toHaveCount(1);
  await expect(
    page.locator('.sidebar-asset svg[aria-label="여러 항목 묶음"]'),
  ).toHaveCount(1);
  await page.getByRole("button", { name: /항목 이름 수정$/ }).click();
  await expect(page.locator(".panel-saved-assets h2")).toHaveText("내 보관함");
  await expect(page.locator(".saved-asset-caption input")).toBeFocused();
  await page.locator(".saved-asset-caption input").fill("자주 쓰는 흐름");
  await expect(page.locator(".sidebar-asset")).toContainText("자주 쓰는 흐름");
  await page
    .locator(".sidebar-assets")
    .getByRole("button", { name: "자주 쓰는 흐름 보관함에서 삭제", exact: true })
    .click();
  await expect(page.locator(".sidebar-asset")).toHaveCount(0);
  await expect(page.locator(".canvas .board-node")).toHaveCount(2);
});

test("dragging a selection onto the left collection saves a copy and restores its board position", async ({
  page,
}) => {
  const node = page.locator("#node-a");
  await node.click();
  const before = (await node.boundingBox())!;
  const target = (await page.locator(".sidebar-assets").boundingBox())!;
  await page.mouse.move(before.x + 40, before.y + 40);
  await page.mouse.down();
  await page.mouse.move(
    target.x + target.width / 2,
    target.y + target.height / 2,
    { steps: 12 },
  );
  await expect(page.locator(".sidebar-assets")).toHaveClass(
    /asset-drop-active/,
  );
  await page.mouse.up();
  await expect(page.locator(".sidebar-asset")).toHaveCount(1);
  const after = (await node.boundingBox())!;
  expect(after.x).toBeCloseTo(before.x, 1);
  expect(after.y).toBeCloseTo(before.y, 1);
  await expect(page.locator(".canvas .board-node")).toHaveCount(2);
  await page.locator(".sidebar-asset").click();
  await expect(page.locator(".canvas .board-node")).toHaveCount(3);
  await expect(page.locator(".canvas .edge-path")).toHaveCount(1);
});
