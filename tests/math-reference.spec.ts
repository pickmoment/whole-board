import { expect, test } from "@playwright/test";
import { evaluateExpression } from "../src/lib/math-evaluation";
import {
  MATH_ENTRIES,
  getSuggestions,
  isGraphExpression,
} from "../src/lib/math-catalog";

test("every displayed function, constant and unit example is supported by the calculator", () => {
  const failures: string[] = [];
  for (const entry of MATH_ENTRIES) {
    try {
      evaluateExpression(entry.example);
    } catch (error) {
      failures.push(entry.key + ": " + entry.example + " → " + String(error));
    }
  }
  expect(failures).toEqual([]);
  expect(String(evaluateExpression("1 min to s"))).toBe("60 s");
  expect(String(evaluateExpression("1 sec to s"))).toBe("1 s");
  expect(evaluateExpression("min(3, 8, -2)")).toBe(-2);
  expect(evaluateExpression("sec(0)")).toBe(1);
});

test("completion replaces the current token and suggests only compatible conversion units", () => {
  const result = getSuggestions("2 inch to c", 11);
  expect(result.entries[0].key).toBe("cm");
  expect(
    result.entries.every((e) => e.kind === "unit" && e.category === "길이"),
  ).toBe(true);
  expect(result.start).toBe(10);
  expect(getSuggestions("1 bar to k", 10).entries.map((e) => e.key)).toContain(
    "kPa",
  );
  expect(isGraphExpression('derivative("x^2", "x")')).toBe(false);
  expect(isGraphExpression("sin(x)")).toBe(true);
});

test("keyboard completion, units and searchable reference work together", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "수식과 그래프", exact: true })
    .click();
  const input = page.locator("#math-input");
  await input.fill("2 inch to c");
  await expect(
    page.getByRole("listbox", { name: "수식 자동완성" }),
  ).toBeVisible();
  await input.press("Tab");
  await expect(input).toHaveValue("2 inch to cm");
  await expect(page.locator(".live-result")).toContainText("5.08 cm");
  await input.fill("sq");
  await input.press("Enter");
  await expect(input).toHaveValue("sqrt()");
  await page.keyboard.type("144");
  await expect(input).toHaveValue("sqrt(144)");
  await expect(page.locator(".live-result")).toHaveText("12");
  await input.blur();
  await page.getByRole("combobox", { name: "단위 종류" }).selectOption("온도");
  await expect(page.locator(".reference-list")).toContainText("섭씨");
  await page.getByRole("textbox", { name: "수식 참고서 검색" }).fill("섭씨");
  await expect(page.locator(".reference-list button")).toHaveCount(1);
  await page.locator(".reference-list button").click();
  await expect(input).toHaveValue("1 degC to K");
  await expect(page.locator(".live-result")).toContainText("274.15 K");
  await page.getByRole("tab", { name: "입력 문법", exact: true }).click();
  await page
    .locator(".syntax-reference button")
    .filter({ hasText: "0 degC to degF" })
    .click();
  await expect(page.locator(".live-result")).toContainText("32 degF");
});

test("an existing calculation also offers completion in its editor", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#node-graph").dblclick({ position: { x: 90, y: 65 } });
  const input = page.locator(".math-create-dialog input[role=combobox]");
  await input.fill("co");
  await expect(
    page.locator(".math-create-dialog [role=option]").first(),
  ).toContainText("cos");
  await input.press("Enter");
  await page.keyboard.type("x");
  await expect(input).toHaveValue("cos(x)");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator("#node-graph")).toContainText("cos(x)");
});
