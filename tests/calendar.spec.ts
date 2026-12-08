import { expect, test, type Page, type Locator } from "@playwright/test";
import { emojiName } from "../src/lib/emoji-catalog";
import {
  calendarStickerFromAsset,
  isCalendarSticker,
} from "../src/lib/calendar-sticker";
import {
  createCalendar,
  calendarMonthDays,
  calendarMonthlyNotes,
  calendarStickerPalette,
  isCalendarData,
  readCalendar,
  shiftCalendarMonth,
  updateCalendarEntry,
  validCalendarDate,
  writeCalendar,
} from "../src/lib/calendar";
import {
  koreanHolidayNames,
  hasKoreanHolidayData,
} from "../src/lib/korean-holidays";
import { validDoc } from "../src/lib/board-document";
import {
  copyBoardSelection,
  pasteBoardSelection,
} from "../src/lib/board-clipboard";
import { createSavedAsset, insertSavedAsset } from "../src/lib/saved-assets";
import { matchesBoardSearch } from "../src/lib/board-search";
import { validateAITool } from "../src/lib/ai-tools";
import type { Doc } from "../src/lib/board-types";

test.use({ timezoneId: "Asia/Seoul" });
const data = updateCalendarEntry(
  {
    ...createCalendar("2026-12"),
    stickerPalette: ["📚", "😊", "💪", "⭐", "😴"],
    monthlyNotes: { "2026-12": ["책 두 권 읽기", "주 3회 운동"] },
  },
  "2026-12-08",
  { stickers: ["📚", "😊"], diary: "독서하고 산책한 하루", keyword: "휴식" },
);
const fixture: Doc = {
  title: "캘린더 테스트",
  edges: [],
  nodes: [
    {
      id: "journal",
      type: "calendar",
      x: 260,
      y: 150,
      w: 480,
      h: 660,
      color: "#ffffff",
      text: writeCalendar(data),
    },
  ],
};
const board = (page: Page) => page.locator(".canvas .node-calendar");
const settingsDialog = (page: Page) =>
  page.getByRole("dialog", { name: "캘린더 스티커 설정", exact: true });
async function seed(page: Page, doc = fixture) {
  await page.clock.setFixedTime(new Date("2026-12-08T03:00:00Z"));
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("calendar-seeded")) return;
    sessionStorage.setItem("calendar-seeded", "1");
    localStorage.setItem("thoughtspace-board", JSON.stringify(value));
  }, doc);
  await page.goto("/");
}
async function saved(page: Page) {
  return readCalendar(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("thoughtspace-board") || "{}")
          .nodes?.[0]?.text || "",
    ),
  );
}
async function closeRecord(page: Page) {
  const popup = page.locator(".calendar-record-dialog");
  if (await popup.count())
    await popup
      .getByRole("button", { name: "날짜 기록 닫기", exact: true })
      .click();
}
async function openDay(page: Page, date: string, owner = board(page)) {
  await closeRecord(page);
  await owner
    .getByRole("button", { name: new RegExp(`^${date}( 기록 있음)?$`) })
    .click();
  const popup = page.getByRole("dialog", {
    name: `${date} 하루 기록`,
    exact: true,
  });
  await expect(popup).toBeVisible();
  return popup;
}
async function openSettings(page: Page, owner = board(page)) {
  await owner
    .getByRole("button", { name: "캘린더 스티커 설정", exact: true })
    .click();
  return settingsDialog(page);
}
async function chooseEmoji(page: Page, emoji: string) {
  const settings = settingsDialog(page);
  await settings.getByRole("tab", { name: "이모지", exact: true }).click();
  await settings
    .getByRole("textbox", { name: "아이콘·이모지 검색", exact: true })
    .fill(emoji);
  await settings
    .getByRole("button", {
      name: `${emojiName(emoji)} 이모지 추가`,
      exact: true,
    })
    .click();
}
async function openGoals(page: Page, month = "2026-12", owner = board(page)) {
  await owner
    .getByRole("button", { name: "월간 목표 관리", exact: true })
    .click();
  return page.getByRole("dialog", {
    name: `${month} 월간 목표 관리`,
    exact: true,
  });
}
async function changeMonth(page: Page, month: string) {
  await board(page).locator('input[type="month"]').fill(month);
}
async function exportSvg(page: Page) {
  return page.evaluate(async () => {
    // @ts-expect-error Vite serves this module in the browser.
    const { createBoardSvg } = await import("/src/lib/board-svg.ts");
    return createBoardSvg(
      JSON.parse(localStorage.getItem("thoughtspace-board")!),
    );
  });
}

test("calendar data handles week counts, old notes, stickers, transfer and Korean holidays", () => {
  expect(validCalendarDate("2024-02-29")).toBe(true);
  expect(validCalendarDate("2026-02-29")).toBe(false);
  expect(calendarMonthDays("2026-02")).toHaveLength(28);
  expect(calendarMonthDays("2024-02")).toHaveLength(35);
  expect(calendarMonthDays("2026-08")).toHaveLength(42);
  expect(calendarMonthDays("2024-02").indexOf("2024-02-01")).toBe(4);
  expect(shiftCalendarMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftCalendarMonth("1000-01", -1)).toBeNull();
  expect(shiftCalendarMonth("9999-12", 1)).toBeNull();
  expect(readCalendar(writeCalendar(data))).toEqual(data);
  expect(
    calendarMonthlyNotes(
      { ...data, monthlyNotes: { "2026-12": "기존 문구" } },
      "2026-12",
    ),
  ).toEqual(["기존 문구"]);
  expect(
    calendarStickerPalette({ ...data, stickerPalette: undefined }),
  ).toEqual(["📚", "😊"]);
  expect(calendarStickerPalette({ ...data, stickerPalette: [] })).toEqual([]);
  expect(isCalendarData({ ...data, stickerPalette: ["📚", "📚"] })).toBe(false);
  expect(
    isCalendarData({ ...data, monthlyNotes: { "2026-13": ["목표"] } }),
  ).toBe(false);
  expect(
    isCalendarData({
      ...data,
      monthlyNotes: { "2026-12": ["x".repeat(2001)] },
    }),
  ).toBe(false);
  const vector = calendarStickerFromAsset({
    icon: "Server",
    color: "#2563eb",
  })!;
  expect(isCalendarSticker(vector)).toBe(true);
  expect(isCalendarSticker("vector:Missing:#2563eb")).toBe(false);
  expect(isCalendarSticker("vector:Server:red")).toBe(false);
  expect(validDoc(fixture)).toBe(true);
  expect(() => validateAITool(fixture.nodes[0])).not.toThrow();
  const pasted = pasteBoardSelection(
    copyBoardSelection(fixture, ["journal"]),
    fixture,
    24,
  )!;
  expect(readCalendar(pasted.doc.nodes.at(-1)!.text)).toEqual(data);
  const asset = createSavedAsset(fixture, ["journal"]);
  expect(
    readCalendar(
      insertSavedAsset(asset, fixture, { x: 900, y: 300 }).doc.nodes.at(-1)!
        .text,
    ),
  ).toEqual(data);
  expect(matchesBoardSearch(fixture.nodes[0], "책 두 권", ["calendar"])).toBe(
    true,
  );
  expect(matchesBoardSearch(fixture.nodes[0], "entries", [])).toBe(false);
  expect(koreanHolidayNames("2026-02-17")).toContain("설날");
  expect(koreanHolidayNames("2026-03-02").join()).toContain("대체공휴일");
  expect(koreanHolidayNames("2025-01-27")).toContain("임시공휴일");
  expect(hasKoreanHolidayData("2030-01")).toBe(false);
});

test("sticker settings are separate from records, support vectors and preserve attached stickers", async ({
  page,
}) => {
  await seed(page);
  const calendar = board(page);
  let settings = await openSettings(page);
  await chooseEmoji(page, "🚀");
  await settings.getByRole("button", { name: "취소", exact: true }).click();
  expect((await saved(page)).stickerPalette).not.toContain("🚀");
  settings = await openSettings(page);
  await chooseEmoji(page, "🚀");
  await settings.getByRole("tab", { name: "아이콘", exact: true }).click();
  await settings
    .getByRole("textbox", { name: "아이콘·이모지 검색", exact: true })
    .fill("Server");
  await settings
    .getByRole("button", { name: "아이콘 색상 #2563eb", exact: true })
    .click();
  await settings.getByRole("button", { name: "서버", exact: true }).click();
  await settings.getByRole("button", { name: "적용", exact: true }).click();
  await expect
    .poll(async () => (await saved(page)).stickerPalette)
    .toContain("vector:Server:#2563eb");
  expect((await saved(page)).entries["2026-12-09"]).toBeUndefined();
  let record = await openDay(page, "2026-12-09");
  await record
    .getByRole("button", { name: "서버 스티커 붙이기", exact: true })
    .click();
  await record
    .getByRole("button", { name: "로켓 스티커 붙이기", exact: true })
    .click();
  await expect(
    record.locator('[data-calendar-sticker="vector:Server:#2563eb"]'),
  ).toHaveCSS("color", "rgb(37, 99, 235)");
  await closeRecord(page);
  record = await openDay(page, "2026-12-10");
  await expect(
    record.getByRole("button", { name: "로켓 스티커 붙이기", exact: true }),
  ).toBeVisible();
  await closeRecord(page);
  settings = await openSettings(page);
  await settings
    .getByRole("button", { name: "서버 설정에서 제외", exact: true })
    .click();
  await settings.getByRole("button", { name: "적용", exact: true }).click();
  record = await openDay(page, "2026-12-09");
  await expect(
    record.getByRole("button", { name: "서버 스티커 제거", exact: true }),
  ).toBeVisible();
  await closeRecord(page);
  record = await openDay(page, "2026-12-10");
  await expect(
    record.getByRole("button", { name: "서버 스티커 붙이기", exact: true }),
  ).toHaveCount(0);
  await closeRecord(page);
  await expect
    .poll(async () => (await saved(page)).entries["2026-12-09"]?.stickers)
    .toEqual(["vector:Server:#2563eb", "🚀"]);
  await expect
    .poll(async () =>
      (await saved(page)).stickerPalette?.includes("vector:Server:#2563eb"),
    )
    .toBe(false);
  await page.reload();
  record = await openDay(page, "2026-12-09");
  await expect(
    record.getByRole("button", { name: "서버 스티커 제거", exact: true }),
  ).toBeVisible();
});

test("daily records open in a popup, keep keyword and stickers on one line and preserve diary through undo", async ({
  page,
}) => {
  await seed(page);
  const calendar = board(page);
  await expect(calendar.locator(".calendar-day-editor")).toHaveCount(0);
  let record = await openDay(page, "2026-12-08");
  await record
    .getByRole("button", {
      name: `${emojiName("💪")} 스티커 붙이기`,
      exact: true,
    })
    .click();
  await record
    .getByRole("button", {
      name: `${emojiName("⭐")} 스티커 붙이기`,
      exact: true,
    })
    .click();
  await expect(
    record.getByRole("button", {
      name: `${emojiName("😴")} 스티커 붙이기`,
      exact: true,
    }),
  ).toBeDisabled();
  const keyword = record.getByRole("textbox", {
    name: "2026-12-08 키워드",
    exact: true,
  });
  await keyword.fill("성취");
  const inputBox = (await keyword.boundingBox())!;
  const stickersBox = (await record
    .locator(".calendar-sticker-picker")
    .boundingBox())!;
  expect(
    Math.abs(
      inputBox.y + inputBox.height / 2 - stickersBox.y - stickersBox.height / 2,
    ),
  ).toBeLessThan(3);
  const diary = record.getByRole("textbox", {
    name: "2026-12-08 일기",
    exact: true,
  });
  await diary.fill("운동하고 책을 읽었다.\n뿌듯한 하루!");
  await diary.pressSequentially(" Great!");
  await closeRecord(page);
  const day = calendar.getByRole("button", {
    name: "2026-12-08 기록 있음",
    exact: true,
  });
  await expect(day.locator(".calendar-day-keyword")).toHaveText("성취");
  await expect(
    day.getByRole("img", { name: "일기 작성됨", exact: true }),
  ).toBeVisible();
  await expect(day).not.toContainText("뿌듯한 하루");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  record = await openDay(page, "2026-12-08");
  await expect(
    record.getByRole("textbox", { name: "2026-12-08 일기", exact: true }),
  ).toHaveValue(data.entries["2026-12-08"].diary);
  await closeRecord(page);
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect
    .poll(async () => (await saved(page)).entries["2026-12-08"]?.diary)
    .toContain("Great!");
  await page.reload();
  record = await openDay(page, "2026-12-08");
  await expect(
    record.getByRole("textbox", { name: "2026-12-08 일기", exact: true }),
  ).toHaveValue("운동하고 책을 읽었다.\n뿌듯한 하루! Great!");
  await record
    .getByRole("button", { name: "이 날짜 기록 지우기", exact: true })
    .click();
  await expect(
    record.getByRole("textbox", { name: "2026-12-08 키워드", exact: true }),
  ).toHaveValue("");
  await closeRecord(page);
  await expect(
    calendar.getByRole("button", { name: "2026-12-08", exact: true }),
  ).toBeVisible();
});

test("monthly goals are edited in a separate popup and displayed as a single row of blocks", async ({
  page,
}) => {
  await seed(page);
  const calendar = board(page);
  await expect(calendar.locator(".calendar-goal-block")).toHaveText([
    "책 두 권 읽기",
    "주 3회 운동",
  ]);
  const controls = (await calendar
    .locator(".calendar-month-controls")
    .boundingBox())!;
  const goalRow = (await calendar
    .locator(".calendar-monthly-goals")
    .boundingBox())!;
  expect(controls.width).toBeLessThan(210);
  expect(goalRow.x).toBeGreaterThanOrEqual(controls.x + controls.width);
  expect(
    Math.abs(goalRow.y + goalRow.height / 2 - controls.y - controls.height / 2),
  ).toBeLessThan(3);

  await expect(
    calendar.locator(
      ".calendar-monthly-goals input,.calendar-monthly-goals textarea,.calendar-monthly-goals h3",
    ),
  ).toHaveCount(0);
  expect(
    await calendar
      .locator(".calendar-monthly-goals")
      .evaluate((element) => getComputedStyle(element).borderTopWidth),
  ).toBe("0px");
  let goals = await openGoals(page);
  await goals
    .getByRole("textbox", { name: "1번째 월간 목표", exact: true })
    .fill("취소할 목표");
  await goals.getByRole("button", { name: "취소", exact: true }).click();
  await expect(calendar.locator(".calendar-goal-block").first()).toHaveText(
    "책 두 권 읽기",
  );
  goals = await openGoals(page);
  await goals
    .getByRole("button", { name: "월간 목표 추가", exact: true })
    .click();
  const message = "오래 기억하고 싶은 월간 목표와 다짐을 꾸준히 실천하기 "
    .repeat(5)
    .trim();
  await goals
    .getByRole("textbox", { name: "3번째 월간 목표", exact: true })
    .fill(message);
  await goals.getByRole("button", { name: "적용", exact: true }).click();
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(3);
  const positions = await calendar
    .locator(".calendar-goal-block")
    .evaluateAll((blocks) =>
      blocks.map((block) => block.getBoundingClientRect().y),
    );
  expect(new Set(positions).size).toBe(1);
  expect(
    await calendar
      .locator(".calendar-goal-blocks")
      .evaluate((element) => element.scrollWidth > element.clientWidth),
  ).toBe(true);
  await expect
    .poll(async () => calendarMonthlyNotes(await saved(page), "2026-12"))
    .toHaveLength(3);
  const svg = await exportSvg(page);
  expect(svg).toContain("책 두 권 읽기");
  expect(svg).toContain(message);
  expect(svg).not.toContain("독서하고 산책한 하루");
  await changeMonth(page, "2027-01");
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(0);
  goals = await openGoals(page, "2027-01");
  await goals
    .getByRole("button", { name: "월간 목표 추가", exact: true })
    .click();
  await goals
    .getByRole("textbox", { name: "1번째 월간 목표", exact: true })
    .fill("새해에는 건강하게");
  await goals.getByRole("button", { name: "적용", exact: true }).click();
  await changeMonth(page, "2026-12");
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(3);
  goals = await openGoals(page);
  await goals
    .getByRole("button", { name: "2번째 월간 목표 삭제", exact: true })
    .click();
  await goals.getByRole("button", { name: "적용", exact: true }).click();
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(2);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(3);
  await expect
    .poll(async () => (await saved(page)).monthlyNotes?.["2027-01"])
    .toEqual(["새해에는 건강하게"]);
  await expect
    .poll(async () => calendarMonthlyNotes(await saved(page), "2026-12"))
    .toHaveLength(3);
  await page.reload();
  await expect(calendar.locator(".calendar-goal-block")).toHaveCount(3);
  await page.screenshot({ path: "/tmp/whole-board-calendar-final.png" });
});

test("month grids use 4 to 6 weeks and display Korean lunar, substitute and fixed holidays", async ({
  page,
}) => {
  await seed(page);
  const calendar = board(page);
  await changeMonth(page, "2026-02");
  await expect(calendar.locator(".calendar-day")).toHaveCount(28);
  await expect(calendar.locator(".calendar-day-empty")).toHaveCount(0);
  await expect(
    calendar.getByRole("button", { name: "2026-02-17", exact: true }),
  ).toContainText("설날");
  await changeMonth(page, "2026-03");
  const substitute = calendar.getByRole("button", {
    name: "2026-03-02",
    exact: true,
  });
  await expect(substitute).toHaveAttribute("data-holiday", "true");
  await expect(substitute).toContainText("대체공휴일");
  const popup = await openDay(page, "2026-03-02");
  await expect(popup.locator(".calendar-record-holiday")).toContainText(
    "대체공휴일",
  );
  await closeRecord(page);
  await changeMonth(page, "2026-08");
  await expect(
    calendar.locator(".calendar-grid").locator(":scope > *"),
  ).toHaveCount(42);
  await expect(
    calendar.getByRole("button", { name: "2026-08-17", exact: true }),
  ).toContainText("대체공휴일");
  await changeMonth(page, "2026-12");
  await expect(
    calendar.getByRole("button", { name: "2026-12-25", exact: true }),
  ).toContainText("기독탄신일");
  await expect.poll(async () => (await saved(page)).month).toBe("2026-12");
  expect(await exportSvg(page)).toContain("기독탄신일");
  await changeMonth(page, "2030-01");
  await expect(calendar.locator(".calendar-holiday-info")).toContainText(
    "2030년 공휴일 자료는 아직 제공되지 않아요",
  );
});

test("calendar rows grow vertically and shortened calendars scroll without clipping goals", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await seed(page);
  const calendar = board(page);
  await calendar.locator(".calendar-record-count").click();
  const day = calendar.locator(".calendar-day").first();
  const before = (await day.boundingBox())!.height;
  const resize = async (dy: number) => {
    const handle = (await calendar
      .getByRole("button", { name: "크기 조절", exact: true })
      .boundingBox())!;
    await page.mouse.move(
      handle.x + handle.width / 2,
      handle.y + handle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      handle.x + handle.width / 2,
      handle.y + handle.height / 2 + dy,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  await resize(150);
  await expect
    .poll(async () => (await day.boundingBox())!.height)
    .toBeGreaterThan(before + 20);
  await resize(-500);
  await expect
    .poll(async () => (await calendar.boundingBox())!.height)
    .toBeLessThan(350);
  expect(
    await calendar
      .locator(".calendar-content")
      .evaluate((element) => element.scrollHeight > element.clientHeight),
  ).toBe(true);
  await calendar
    .locator(".calendar-goal-block")
    .last()
    .scrollIntoViewIfNeeded();
  await expect(calendar.locator(".calendar-goal-block").last()).toBeVisible();
});

test("calendar content editor stages nested dialog changes and presentation opens read-only records", async ({
  page,
}) => {
  await seed(page);
  const calendar = board(page);
  await calendar.locator(".calendar-record-count").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  let record = await openDay(page, "2026-12-08", editor);
  await record
    .getByRole("textbox", { name: "2026-12-08 일기", exact: true })
    .fill("취소할 기록");
  await page.keyboard.press("Escape");
  await expect(editor).toBeVisible();
  let settings = await openSettings(page, editor);
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await editor.getByRole("button", { name: "취소", exact: true }).click();
  record = await openDay(page, "2026-12-08");
  await expect(
    record.getByRole("textbox", { name: "2026-12-08 일기", exact: true }),
  ).toHaveValue(data.entries["2026-12-08"].diary);
  await closeRecord(page);
  await page.getByRole("button", { name: "발표 모드", exact: true }).click();
  record = await openDay(page, "2026-12-08");
  await expect(record.locator("textarea")).toHaveCount(0);
  await expect(record.locator(".calendar-diary-readonly")).toHaveText(
    data.entries["2026-12-08"].diary,
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "월간 목표 관리", exact: true }),
  ).toBeVisible();
});

test("calendar typography scales every board text element while keeping popup controls and stickers stable", async ({
  page,
}) => {
  await seed(page, { ...fixture, fontSize: 18 });
  const calendar = board(page);
  const textSizes: [string, number][] = [
    [".calendar-title", 1],
    [".calendar-record-count", 5 / 6],
    [".calendar-month-label input", 11 / 12],
    [".calendar-weekdays span", 5 / 6],
    [".calendar-day-number", 5 / 6],
    [".calendar-day-keyword", 3 / 4],
    [".calendar-day-holiday", 2 / 3],
    [".calendar-goal-block", 11 / 12],
  ];
  const checkSizes = async (owner: Locator, base: number) => {
    for (const [selector, ratio] of textSizes) {
      await expect
        .poll(() =>
          owner
            .locator(selector)
            .first()
            .evaluate((element) =>
              parseFloat(getComputedStyle(element).fontSize),
            ),
        )
        .toBeCloseTo(base * ratio, 3);
    }
  };
  await checkSizes(calendar, 18);
  const today = calendar.getByRole("button", { name: "오늘", exact: true });
  await expect(today.locator("svg")).toHaveCount(1);
  await expect(today).toHaveText("");
  await changeMonth(page, "2027-01");
  await today.click();
  await expect(calendar.locator(".calendar-item")).toHaveAttribute(
    "data-month",
    "2026-12",
  );
  await calendar.locator(".calendar-record-count").click();
  const inspector = page.getByRole("region", {
    name: "텍스트 설정",
    exact: true,
  });
  const size = inspector.getByRole("spinbutton", { name: "글자", exact: true });
  await size.fill("24");
  await size.press("Enter");
  await checkSizes(calendar, 24);
  await expect(calendar.locator(".calendar-day-stickers").first()).toHaveCSS(
    "font-size",
    "12px",
  );
  let record = await openDay(page, "2026-12-08");
  await expect(
    record.getByRole("textbox", { name: "2026-12-08 일기", exact: true }),
  ).toHaveCSS("font-size", "12px");
  await closeRecord(page);
  await calendar.locator(".calendar-record-count").click();
  await page.getByRole("button", { name: "내용 편집", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "항목 내용 편집",
    exact: true,
  });
  await checkSizes(editor, 24);
  await editor.getByRole("button", { name: "취소", exact: true }).click();
  await inspector
    .getByRole("button", { name: "보드 기본값 사용", exact: true })
    .click();
  await checkSizes(calendar, 18);
  await expect
    .poll(
      async () =>
        JSON.parse(
          await page.evaluate(
            () => localStorage.getItem("thoughtspace-board") || "{}",
          ),
        ).nodes?.[0]?.fontSize,
    )
    .toBeUndefined();
  await expect
    .poll(
      async () =>
        JSON.parse(
          await page.evaluate(
            () => localStorage.getItem("thoughtspace-board") || "{}",
          ),
        ).fontSize,
    )
    .toBe(18);
  const svg = await exportSvg(page);
  expect(svg).toContain("font-size:18px");
  expect(svg).toContain("font-size:.75em");
  await page.screenshot({ path: "/tmp/whole-board-calendar-typography.png" });
});
