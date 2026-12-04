import { expect, test } from "@playwright/test";

for (const type of ["text", "rect", "sticky", "ellipse", "diamond", "frame"]) {
  test(`fit ${type} uses compact insets without clipping content`, async ({
    page,
  }) => {
    await page.addInitScript((type) => {
      if (window !== window.top) return;
      localStorage.setItem(
        "thoughtspace-board",
        JSON.stringify({
          title: "안쪽 여백",
          nodes: [
            {
              id: "fit",
              type,
              x: 300,
              y: 220,
              w: 320,
              h: 200,
              rotation: 0,
              text: "메모",
              color: "#e1ebdd",
              fontSize: 16,
              lineHeight: 1.4,
            },
          ],
          edges: [],
        }),
      );
    }, type);
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const node = page.locator("#node-fit");
    await node.click();
    await page
      .getByRole("button", { name: "가로·높이 맞춤", exact: true })
      .click();
    const metrics = await node.evaluate((el) => {
      const box = el.getBoundingClientRect(),
        style = getComputedStyle(el);
      const blocks = Array.from(el.querySelectorAll(".markdown-body")).map(
        (block) => ({ client: block.clientHeight, scroll: block.scrollHeight }),
      );
      const title = el.querySelector(".frame-title")?.getBoundingClientRect(),
        footer = el.querySelector(".frame-foot")?.getBoundingClientRect();
      return {
        w: box.width,
        h: box.height,
        padding: [
          style.paddingTop,
          style.paddingRight,
          style.paddingBottom,
          style.paddingLeft,
        ],
        blocks,
        footerInside: footer
          ? footer.bottom <= box.bottom &&
            footer.top >= (title?.bottom || 0) + 4
          : true,
      };
    });
    if (type !== "frame") {
      expect(metrics.padding).toEqual(["8px", "8px", "8px", "8px"]);
      expect(metrics.w).toBeLessThan(105);
      expect(metrics.h).toBeLessThan(90);
    } else expect(metrics.footerInside).toBe(true);
    metrics.blocks.forEach((block) =>
      expect(block.scroll).toBeLessThanOrEqual(block.client + 1),
    );
    const before = (await node.boundingBox())!;
    await page
      .getByRole("button", { name: "가로·높이 맞춤", exact: true })
      .click();
    const after = (await node.boundingBox())!;
    expect(after.width).toBeCloseTo(before.width);
    expect(after.height).toBeCloseTo(before.height);
  });
}

test("horizontal and vertical alignment share symmetric padding with content fitting", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify({
        title: "정렬 여백",
        nodes: [
          {
            id: "note",
            type: "rect",
            x: 260,
            y: 200,
            w: 300,
            h: 200,
            text: "같은 여백",
            color: "#ffffff",
            fontSize: 16,
            lineHeight: 1.4,
          },
        ],
        edges: [],
      }),
    ),
  );
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const node = page.locator("#node-note");
  await node.click();
  for (const horizontal of ["왼쪽 정렬", "가운데 정렬", "오른쪽 정렬"])
    for (const vertical of ["위쪽 정렬", "상하 가운데 정렬", "아래쪽 정렬"]) {
      await page.getByRole("button", { name: horizontal, exact: true }).click();
      await page.getByRole("button", { name: vertical, exact: true }).click();
      const geometry = await node.evaluate((el) => {
        const box = el.getBoundingClientRect(),
          body = el.querySelector(".markdown-body")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el.querySelector(".markdown-body p")!);
        const text = range.getBoundingClientRect();
        return {
          left: text.left - box.left,
          right: box.right - text.right,
          top: body.top - box.top,
          bottom: box.bottom - body.bottom,
          centerX: (text.left + text.right - box.left - box.right) / 2,
          centerY: (body.top + body.bottom - box.top - box.bottom) / 2,
        };
      });
      if (horizontal === "왼쪽 정렬") expect(geometry.left).toBeCloseTo(9, 0);
      if (horizontal === "오른쪽 정렬")
        expect(geometry.right).toBeCloseTo(9, 0);
      if (horizontal === "가운데 정렬")
        expect(geometry.centerX).toBeCloseTo(0, 0);
      if (vertical === "위쪽 정렬") expect(geometry.top).toBeCloseTo(9, 0);
      if (vertical === "아래쪽 정렬") expect(geometry.bottom).toBeCloseTo(9, 0);
      if (vertical === "상하 가운데 정렬")
        expect(geometry.centerY).toBeCloseTo(0, 0);
    }
});
