import { expect, test } from "@playwright/test";
import {
  expandGroupSelection,
  groupItems,
  ungroupItems,
} from "../src/lib/grouping";

test("groups expand atomically and can merge and ungroup without geometry changes", () => {
  const items = [
    { id: "a", groupId: "old", x: 1 },
    { id: "b", groupId: "old", x: 2 },
    { id: "c", x: 3 },
  ];
  expect(expandGroupSelection(items, ["b"])).toEqual(["a", "b"]);
  const grouped = groupItems(items, ["a", "c"], "new");
  expect(grouped.map((n) => n.groupId)).toEqual(["new", "new", "new"]);
  expect(ungroupItems(grouped, ["b"]).map((n) => n.groupId)).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
  expect(grouped.map((n) => n.x)).toEqual([1, 2, 3]);
});

test("grouping persists, click and Shift select units, drag moves every member", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page.getByRole("button", { name: "그룹화", exact: true }).click();
  await expect(page.locator(".group-label")).toHaveText("그룹");
  await page.keyboard.press("Escape");
  await page.locator("#node-step1").click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
  const one = await page.locator("#node-step1").boundingBox(),
    two = await page.locator("#node-step2").boundingBox();
  await page.mouse.move(one!.x + 20, one!.y + 20);
  await page.mouse.down();
  await page.mouse.move(one!.x + 65, one!.y + 50, { steps: 5 });
  await page.mouse.up();
  expect(
    (await page.locator("#node-step2").boundingBox())!.x - two!.x,
  ).toBeCloseTo(45);
  await page.locator("#node-step3").click({ modifiers: ["Shift"] });
  await expect(page.locator(".node-selected")).toHaveCount(3);
  await page.locator("#node-step1").click({ modifiers: ["Shift"] });
  await expect(page.locator(".node-selected")).toHaveCount(1);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("thoughtspace-board") || "null",
          )?.nodes.find((n: { id: string }) => n.id === "step1")?.groupId,
      ),
    )
    .toBeTruthy();
  await page.reload();
  await page.locator("#node-step2").click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
  await page.keyboard.press("Control+Shift+G");
  await page.keyboard.press("Escape");
  await page.locator("#node-step2").click();
  await expect(page.locator(".node-selected")).toHaveCount(1);
  await page.getByTitle("실행 취소 (⌘Z)").click();
  await page.locator("#node-step2").click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
});

test("copied groups stay independent and keep their internal connections", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-step1").click();
  await page.locator("#node-step2").click({ modifiers: ["Shift"] });
  await page.keyboard.press("Control+G");
  await page.getByRole("button", { name: "복제", exact: true }).click();
  await expect(page.locator(".board-node")).toHaveCount(12);
  await expect(page.locator(".edge-path")).toHaveCount(3);
  const copies = await page
    .locator(".node-selected")
    .evaluateAll((els) => els.map((el) => el.id));
  await page.keyboard.press("Escape");
  await page.locator("#node-step1").click({ position: { x: 8, y: 8 } });
  expect(
    await page
      .locator(".node-selected")
      .evaluateAll((els) => els.map((el) => el.id)),
  ).toEqual(["node-step1", "node-step2"]);
  await page.keyboard.press("Escape");
  await page.locator("#" + copies[0]).click();
  await expect(page.locator(".node-selected")).toHaveCount(2);
  expect(
    await page
      .locator(".node-selected")
      .evaluateAll((els) => els.map((el) => el.id)),
  ).toEqual(copies);
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(page.locator(".board-node")).toHaveCount(10);
  await expect(page.locator(".edge-path")).toHaveCount(2);
});
