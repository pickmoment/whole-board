import { expect, test, type Page } from "@playwright/test";
import {
  readFlashcardDeck,
  readFlashcards,
  writeFlashcards,
  pasteFlashcardCells,
  MAX_FLASHCARDS,
} from "../src/lib/flashcard";
import {
  flashcardProgressKeys,
  readFlashcardProgress,
  shuffleFlashcards,
} from "../src/lib/flashcard-progress";
import { validDoc } from "../src/lib/board-document";
import { matchesBoardSearch } from "../src/lib/board-search";
import {
  copyBoardSelection,
  pasteBoardSelection,
} from "../src/lib/board-clipboard";
import { createSavedAsset, insertSavedAsset } from "../src/lib/saved-assets";
import type { Doc } from "../src/lib/board-types";

const cards = [
  { question: "**대한민국의 수도**는?", answer: "서울" },
  { question: "물의 화학식은?", answer: "H₂O\n물 분자" },
  { question: "2 + 3은?", answer: "5" },
];
const fixture: Doc = {
  title: "암기카드 테스트",
  nodes: [
    {
      id: "deck",
      type: "flashcard",
      x: 200,
      y: 240,
      w: 360,
      h: 280,
      text: writeFlashcards(cards),
      color: "#ffffff",
    },
  ],
  edges: [],
};
async function seed(page: Page, doc = fixture) {
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("flashcards-seeded")) return;
    sessionStorage.setItem("flashcards-seeded", "1");
    localStorage.setItem("thoughtspace-board", JSON.stringify(value));
  }, doc);
  await page.goto("/");
}
const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "항목 내용 편집", exact: true });

test("decks preserve all cards through validation, clipboard and saved assets", () => {
  expect(validDoc(fixture)).toBe(true);
  const pasted = pasteBoardSelection(
    copyBoardSelection(fixture, ["deck"]),
    fixture,
    24,
  )!;
  expect(readFlashcards(pasted.doc.nodes.at(-1)!.text)).toEqual(cards);
  const asset = createSavedAsset(fixture, ["deck"]);
  expect(asset.name).toBe("암기카드");
  expect(validDoc(asset.doc)).toBe(true);
  const inserted = insertSavedAsset(asset, fixture, { x: 800, y: 400 });
  expect(readFlashcards(inserted.doc.nodes.at(-1)!.text)).toEqual(cards);
  expect(matchesBoardSearch(fixture.nodes[0], "물 분자", ["flashcard"])).toBe(
    true,
  );
  expect(matchesBoardSearch(fixture.nodes[0], "question", [])).toBe(false);
  expect(readFlashcards(JSON.stringify(cards[0]))).toEqual([cards[0]]);
  expect(readFlashcards("직접 입력한 질문")).toEqual([
    { question: "직접 입력한 질문", answer: "" },
  ]);
  expect(
    pasteFlashcardCells(
      cards,
      [
        ["바꾼 질문", "바꾼 답"],
        ["다음 질문", "다음 답"],
      ],
      2,
      0,
    ).slice(2),
  ).toEqual([
    { question: "바꾼 질문", answer: "바꾼 답" },
    { question: "다음 질문", answer: "다음 답" },
  ]);
  expect(() => pasteFlashcardCells(cards, [["A", "B", "C"]], 0, 0)).toThrow(
    "두 열",
  );
  expect(() =>
    pasteFlashcardCells(cards, [["A", "B"]], MAX_FLASHCARDS, 0),
  ).toThrow("1,000");
});

test("create a deck, edit rows, preview, cancel, apply once and restore after reload", async ({
  page,
}) => {
  await seed(page, { title: "빈 보드", nodes: [], edges: [] });
  await page
    .getByRole("button", { name: "암기카드 추가", exact: true })
    .click();
  const node = page.locator(".canvas .node-flashcard");
  await expect(node).toHaveCount(1);
  await node.locator(".flashcard-body").dblclick();
  const editor = dialog(page);
  await expect(
    editor.getByRole("textbox", { name: "1행 질문", exact: true }),
  ).toBeFocused();
  await editor
    .getByRole("textbox", { name: "1행 질문", exact: true })
    .fill(cards[0].question);
  await editor
    .getByRole("textbox", { name: "1행 답", exact: true })
    .fill(cards[0].answer);
  await editor.getByRole("button", { name: "행 추가", exact: true }).click();
  await editor
    .getByRole("textbox", { name: "2행 질문", exact: true })
    .fill(cards[1].question);
  await editor
    .getByRole("textbox", { name: "2행 답", exact: true })
    .fill(cards[1].answer);
  await editor.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(editor.locator(".flashcard-body")).toHaveText(cards[1].question);
  await editor.getByRole("button", { name: "답 보기", exact: true }).click();
  await expect(editor.locator(".flashcard-body")).toContainText("물 분자");
  await page.screenshot({ path: "/tmp/whole-board-flashcard-editor.png" });
  await editor.getByRole("button", { name: "적용", exact: true }).click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 2");
  await node.getByRole("button", { name: "답 보기", exact: true }).click();
  await expect(node.locator(".flashcard-body")).toHaveText("서울");
  await node.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(node.locator(".flashcard")).toHaveAttribute(
    "data-side",
    "question",
  );
  await expect(node.locator(".flashcard-body")).toHaveText(cards[1].question);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 1");
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 2");
  await node.locator(".flashcard-body").dblclick();
  await editor
    .getByRole("textbox", { name: "1행 답", exact: true })
    .fill("취소할 답");
  await editor.getByRole("button", { name: "취소", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
      ),
    )
    .toBe(writeFlashcards(cards.slice(0, 2)));
  await page.reload();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 2");
  await node
    .getByRole("button", { name: "답 보기", exact: true })
    .press("Enter");
  await expect(node.locator(".flashcard-body")).toHaveText("서울");
});

test("sheet pastes multiple quoted rows, rejects extra columns, navigates cells and deletes rows", async ({
  page,
}) => {
  await seed(page);
  await page.locator("#node-deck .flashcard-body").dblclick();
  const editor = dialog(page);
  const question = editor.getByRole("textbox", {
    name: "1행 질문",
    exact: true,
  });
  const paste = (text: string) =>
    question.evaluate((element, value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", value);
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, text);
  await paste(
    '질문 A\t"답 첫 줄\n답 둘째 줄"\n질문 B\t답 B\n질문 C\t답 C\n질문 D\t답 D\n',
  );
  await expect(
    editor.getByRole("textbox", { name: "1행 답", exact: true }),
  ).toHaveValue("답 첫 줄\n답 둘째 줄");
  await expect(
    editor.getByRole("textbox", { name: "4행 질문", exact: true }),
  ).toHaveValue("질문 D");
  await paste("A\tB\tC");
  await expect(editor.getByRole("alert")).toContainText("두 열");
  await expect(question).toHaveValue("질문 A");
  await question.press("Tab");
  await expect(
    editor.getByRole("textbox", { name: "1행 답", exact: true }),
  ).toBeFocused();
  await editor
    .getByRole("textbox", { name: "1행 답", exact: true })
    .press("Enter");
  await expect(
    editor.getByRole("textbox", { name: "2행 답", exact: true }),
  ).toBeFocused();
  await editor.getByRole("button", { name: "2행 삭제", exact: true }).click();
  await expect(
    editor.getByRole("textbox", { name: "2행 질문", exact: true }),
  ).toHaveValue("질문 C");
  await editor
    .getByRole("textbox", { name: "2행 질문", exact: true })
    .press("ControlOrMeta+Enter");
  await expect(editor).toHaveCount(0);
  await expect(page.locator('#node-deck [aria-label="카드 순서"]')).toHaveText(
    "1 / 3",
  );
});

test("locked decks can be studied during presentation without editing or advancing the journey", async ({
  page,
}) => {
  await seed(page, {
    ...fixture,
    layers: [
      { id: "default", name: "잠김", locked: true, visibility: "visible" },
    ],
    scenes: [
      { id: "one", title: "하나", x: 0, y: 0, w: 900, h: 700 },
      { id: "two", title: "둘", x: 0, y: 0, w: 1000, h: 800 },
    ],
  });
  const node = page.locator("#node-deck");
  await expect(node).toHaveAttribute("inert", "");
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  await expect(node).not.toHaveAttribute("inert", "");
  await node
    .getByRole("button", { name: "답 보기", exact: true })
    .press("Space");
  await expect(node.locator(".flashcard-body")).toHaveText("서울");
  await node
    .getByRole("button", { name: "다음 카드", exact: true })
    .press("Enter");
  await expect(node.locator(".flashcard-body")).toHaveText(cards[1].question);
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await page.keyboard.press("Escape");
  await expect(node).toHaveAttribute("inert", "");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
    ),
  ).toBe(fixture.nodes[0].text);
});

test("deck survives compressed URL sharing and SVG exports the visible face", async ({
  page,
}) => {
  await seed(page);
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite browser module import
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    const url = await createShareUrl(doc);
    return readShareHash(new URL(url).hash);
  });
  expect(validDoc(result)).toBe(true);
  expect(readFlashcards((result as Doc).nodes[0].text)).toEqual(cards);
  await page
    .locator("#node-deck")
    .getByRole("button", { name: "답 보기", exact: true })
    .click();
  const svg = await page.evaluate(async () => {
    // @ts-expect-error Vite browser module import
    const { createBoardSvg } = await import("/src/lib/board-svg.ts");
    return createBoardSvg(
      JSON.parse(localStorage.getItem("thoughtspace-board")!),
    );
  });
  expect(svg).toContain("서울");
  expect(svg).toContain("1 / 3 · 답");
  expect(svg).not.toContain("<button");
});

test.describe("mobile deck", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("sheet and preview stay usable without page overflow", async ({
    page,
  }) => {
    await seed(page, { title: "빈 보드", nodes: [], edges: [] });
    await page
      .getByRole("button", { name: "암기카드 추가", exact: true })
      .tap();
    await page.getByRole("button", { name: "내용 편집", exact: true }).tap();
    const editor = dialog(page);
    await editor
      .getByRole("textbox", { name: "1행 질문", exact: true })
      .fill("모바일 질문");
    await editor
      .getByRole("textbox", { name: "1행 답", exact: true })
      .fill("모바일 답");
    await editor.getByRole("button", { name: "행 추가", exact: true }).tap();
    await editor
      .getByRole("textbox", { name: "2행 질문", exact: true })
      .fill("두 번째 질문");
    await editor
      .getByRole("textbox", { name: "2행 답", exact: true })
      .fill("두 번째 답");
    await page.screenshot({
      path: "/tmp/whole-board-flashcard-mobile-sheet.png",
    });
    await editor.getByRole("tab", { name: "미리보기", exact: true }).tap();
    await editor.getByRole("button", { name: "다음 카드", exact: true }).tap();
    await editor.getByRole("button", { name: "답 보기", exact: true }).tap();
    await expect(editor.locator(".flashcard-body")).toHaveText("두 번째 답");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    await editor.getByRole("button", { name: "적용", exact: true }).tap();
    await expect(
      page.locator('.canvas .node-flashcard [aria-label="카드 순서"]'),
    ).toHaveText("1 / 2");
  });
});

test("deck moves and resizes as one item, while flipping does not change geometry or data", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  const original = (await node.boundingBox())!;
  const heading = (await node.locator(".flashcard-heading").boundingBox())!;
  await page.mouse.move(heading.x + 30, heading.y + heading.height / 2);
  await page.mouse.down();
  await page.mouse.move(heading.x + 110, heading.y + heading.height / 2 + 60, {
    steps: 8,
  });
  await page.mouse.up();
  const moved = (await node.boundingBox())!;
  expect(moved.x - original.x).toBeCloseTo(80, 0);
  expect(moved.y - original.y).toBeCloseTo(60, 0);
  const width = page.getByRole("spinbutton", { name: "너비", exact: true });
  await width.fill("440");
  await width.blur();
  await expect(node).toHaveCSS("width", "440px");
  const resized = await node.boundingBox();
  await node.getByRole("button", { name: "답 보기", exact: true }).click();
  await node.getByRole("button", { name: "다음 카드", exact: true }).click();
  expect(await node.boundingBox()).toEqual(resized);
  await page.keyboard.press("ControlOrMeta+d");
  await expect(page.locator(".canvas .node-flashcard")).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes.length,
      ),
    )
    .toBe(2);
  const texts = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes.map(
      (item: { text: string }) => item.text,
    ),
  );
  expect(texts).toEqual([fixture.nodes[0].text, fixture.nodes[0].text]);
  await page.screenshot({ path: "/tmp/whole-board-flashcard-board.png" });
});

test("deck titles preview locally, cancel, undo, reload and share with all cards", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  await node.locator(".flashcard-body").dblclick();
  const editor = dialog(page);
  const title = editor.getByRole("textbox", {
    name: "암기카드 제목",
    exact: true,
  });
  await title.fill("기초 상식 복습");
  await expect(editor.locator(".flashcard-title")).toHaveText("기초 상식 복습");
  await expect(node.locator(".flashcard-title")).toHaveText("암기카드");
  await editor.getByRole("button", { name: "취소", exact: true }).click();
  await expect(node.locator(".flashcard-title")).toHaveText("암기카드");
  await node.locator(".flashcard-body").dblclick();
  await title.fill("기초 상식 복습");
  await editor.getByRole("button", { name: "적용", exact: true }).click();
  await expect(node.locator(".flashcard-title")).toHaveText("기초 상식 복습");
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(node.locator(".flashcard-title")).toHaveText("암기카드");
  await page.getByTitle("다시 실행 (⌘⇧Z)", { exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
      ),
    )
    .toBe(writeFlashcards(cards, "기초 상식 복습"));
  await page.reload();
  await expect(node.locator(".flashcard-title")).toHaveText("기초 상식 복습");
  const result = await page.evaluate(async () => {
    // @ts-expect-error Vite browser module import
    const { createShareUrl, readShareHash } =
      await import("/src/lib/share-url.ts");
    const doc = JSON.parse(localStorage.getItem("thoughtspace-board")!);
    return readShareHash(new URL(await createShareUrl(doc)).hash);
  });
  const saved = (result as Doc).nodes[0];
  expect(readFlashcardDeck(saved.text)).toEqual({
    title: "기초 상식 복습",
    cards,
  });
  expect(matchesBoardSearch(saved, "기초 상식", ["flashcard"])).toBe(true);
  expect(createSavedAsset(result as Doc, ["deck"]).name).toBe("기초 상식 복습");
});

test("study shortcuts flip, navigate and toggle memorization; reverse keeps question and answer colors consistent", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  const widget = node.locator(".flashcard");
  const body = node.locator(".flashcard-body");
  const original = await node.boundingBox();
  await expect(body).toHaveCSS("background-color", "rgb(241, 246, 235)");
  await node
    .getByRole("button", { name: "질문과 답 반전", exact: true })
    .click();
  await expect(body).toHaveText("서울");
  await expect(body).toHaveCSS("background-color", "rgb(255, 244, 222)");
  await expect(node.locator(".flashcard-heading")).not.toContainText("앞면");
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  await expect(widget).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await node.getByRole("button", { name: "암기했어요", exact: true }).click();
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(body).toContainText("대한민국의 수도");
  await expect(body).toHaveCSS("background-color", "rgb(241, 246, 235)");
  await page.keyboard.press("Enter");
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(node.locator('[aria-label="암기 진행"]')).toHaveText("암기 1/3");
  await page.keyboard.press("Space");
  await expect(body).toHaveText("서울");
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("ArrowRight");
  await expect(body).toContainText("H₂O");
  await expect(widget).toHaveAttribute("data-side", "answer");
  await page.keyboard.press("ArrowDown");
  await expect(body).toHaveText("5");
  await page.keyboard.press("ArrowRight");
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("3 / 3");
  await page.keyboard.press("ArrowUp");
  await expect(body).toContainText("H₂O");
  await page.keyboard.press("ArrowLeft");
  await expect(body).toHaveText("서울");
  await page.keyboard.press("ArrowLeft");
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 3");
  await page.keyboard.press("ControlOrMeta+d");
  await page.keyboard.press("Delete");
  await expect(page.locator(".canvas .node-flashcard")).toHaveCount(1);
  expect(await node.boundingBox()).toEqual(original);
  await page.keyboard.press("Escape");
  await expect(widget).toHaveAttribute("data-studying", "false");
  await expect(
    node.getByRole("button", { name: "학습 시작", exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("thoughtspace-board")!).nodes[0].text,
    ),
  ).toBe(fixture.nodes[0].text);
});

test("shuffle preserves card identity; unknown-only practice completes, restores all and persists after reload", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  const body = node.locator(".flashcard-body");
  const widget = node.locator(".flashcard");
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await node.getByRole("button", { name: "카드 섞기", exact: true }).click();
  await expect(body).toHaveText(cards[1].question);
  await page.keyboard.press("ArrowRight");
  await expect(body).toHaveText(cards[2].question);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(body).toHaveText(cards[0].answer);
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await node
    .getByRole("button", { name: "미암기만 보기", exact: true })
    .click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 2");
  await expect(body).toHaveText(cards[1].question);
  await page.keyboard.press("Space");
  // A pointer click removes the current row from the filtered set without losing keyboard focus.
  await node.getByRole("button", { name: "암기했어요", exact: true }).click();
  await expect(widget).toBeFocused();
  await expect(body).toHaveText(cards[2].question);
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await expect(body).toContainText("모두 외웠어요!");
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("0 / 0");
  await expect(
    node.getByRole("button", { name: "다음 카드", exact: true }),
  ).toBeDisabled();
  await expect(widget).toHaveAttribute("data-studying", "true");
  await node
    .getByRole("button", { name: "미암기만 보기", exact: true })
    .click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("3 / 3");
  await expect(body).toContainText("대한민국의 수도");
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await expect(node.locator('[aria-label="암기 진행"]')).toHaveText("암기 2/3");
  await page.screenshot({
    path: "/tmp/whole-board-flashcard-study-desktop.png",
  });
  await page.reload();
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  await expect(node.locator('[aria-label="암기 진행"]')).toHaveText("암기 2/3");
  await node
    .getByRole("button", { name: "미암기만 보기", exact: true })
    .click();
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 1");
  await expect(body).toContainText("대한민국의 수도");
});

test("study keyboard works in locked presentations and Escape exits study before presentation", async ({
  page,
}) => {
  await seed(page, {
    ...fixture,
    layers: [
      { id: "default", name: "잠김", locked: true, visibility: "visible" },
    ],
    scenes: [
      { id: "one", title: "하나", x: 0, y: 0, w: 900, h: 700 },
      { id: "two", title: "둘", x: 0, y: 0, w: 1000, h: 800 },
    ],
  });
  await page
    .getByRole("button", { name: "발표 여정 설계", exact: true })
    .click();
  await page
    .getByRole("button", { name: "2개 장면으로 발표 시작", exact: true })
    .click();
  const node = page.locator("#node-deck");
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(node.locator(".flashcard-body")).toHaveText(cards[1].question);
  await expect(page.locator(".scene-counter")).toHaveText("1 / 2");
  await page.keyboard.press("Escape");
  await expect(node.locator(".flashcard")).toHaveAttribute(
    "data-studying",
    "false",
  );
  await expect(page.locator(".app")).toHaveClass(/presentation/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".app")).not.toHaveClass(/presentation/);
  await expect(node).toHaveAttribute("inert", "");
});

test("learning progress follows unchanged rows, distinguishes duplicates and shuffle does not mutate input", () => {
  const keys = flashcardProgressKeys([cards[0], cards[1], cards[0]]);
  expect(new Set(keys).size).toBe(3);
  const reordered = flashcardProgressKeys([cards[1], cards[0], cards[0]]);
  expect(reordered).toEqual([keys[1], keys[0], keys[2]]);
  const order = [0, 1, 2, 3];
  expect(shuffleFlashcards(order, () => 0)).toEqual([1, 2, 3, 0]);
  expect(order).toEqual([0, 1, 2, 3]);
  expect(readFlashcardProgress(undefined, keys)).toEqual(new Set());
});

test.describe("compact study controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("title, icons, colored faces and memorization remain usable on mobile", async ({
    page,
  }) => {
    await seed(page, {
      ...fixture,
      nodes: [
        {
          ...fixture.nodes[0],
          x: 15,
          y: 200,
          text: writeFlashcards(
            cards,
            "아주 긴 제목의 암기카드도 화면 너비를 넘지 않게 보여줍니다",
          ),
        },
      ],
    });
    const node = page.locator("#node-deck");
    await node.getByRole("button", { name: "학습 시작", exact: true }).tap();
    await node.getByRole("button", { name: "답 보기", exact: true }).tap();
    await node.getByRole("button", { name: "암기했어요", exact: true }).tap();
    await expect(node.locator('[aria-label="암기 진행"]')).toHaveText(
      "암기 1/3",
    );
    await page.screenshot({
      path: "/tmp/whole-board-flashcard-study-mobile.png",
    });
    const clipped = await node
      .locator("button:enabled")
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const rect = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
              ),
            );
          })
          .map((button) => button.getAttribute("aria-label")),
      );
    expect(clipped).toEqual([]);
    await expect(node.locator(".flashcard-heading button")).toHaveCount(4);
    await expect(
      node.locator(".flashcard-learning-actions button"),
    ).toHaveCount(4);
    expect(
      await node
        .locator(".flashcard-learning-actions button")
        .evaluateAll((buttons) =>
          buttons.map((button) => button.getAttribute("aria-label")),
        ),
    ).toEqual(["이전 카드", "질문 보기", "암기했어요", "다음 카드"]);
    const centered = await node.evaluate((element) => {
      const card = element.getBoundingClientRect();
      const actions = element
        .querySelector(".flashcard-learning-actions")!
        .getBoundingClientRect();
      return Math.abs(
        (card.left + card.right) / 2 - (actions.left + actions.right) / 2,
      );
    });
    expect(centered).toBeLessThan(1);
    const rows = await node
      .locator(".flashcard-heading button")
      .evaluateAll((buttons) =>
        buttons.map((button) => Math.round(button.getBoundingClientRect().top)),
      );
    expect(new Set(rows).size).toBe(1);
    await expect(node.locator(".flashcard-heading")).not.toContainText("앞면");
    await expect(node.locator(".flashcard-study-hint")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    await node.getByRole("button", { name: "학습 종료", exact: true }).tap();
    await expect(node.locator(".flashcard")).toHaveAttribute(
      "data-studying",
      "false",
    );
  });
});

test("memorization is shared by both faces and unknown-only practice accepts checks before flipping", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  const body = node.locator(".flashcard-body");
  const check = node.getByRole("button", { name: "암기했어요", exact: true });
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  await expect(check).toHaveAttribute("aria-pressed", "false");
  await check.click();
  await expect(check).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(body).toHaveText(cards[0].answer);
  await expect(check).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(check).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(check).toHaveAttribute("aria-pressed", "false");
  await node
    .getByRole("button", { name: "미암기만 보기", exact: true })
    .click();
  await page.keyboard.press("Enter");
  await expect(body).toHaveText(cards[1].question);
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 2");
  await check.click();
  await expect(body).toHaveText(cards[2].question);
  await page.keyboard.press("Enter");
  await expect(body).toContainText("모두 외웠어요!");
  await expect(check).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(node.locator('[aria-label="암기 진행"]')).toHaveText("암기 3/3");
});

test("pressing top and bottom icons does not introduce scrollbars or move neighboring buttons", async ({
  page,
}) => {
  await seed(page);
  await page.addStyleTag({
    content: `.flashcard-heading::-webkit-scrollbar { width: 12px; height: 12px; }`,
  });
  const node = page.locator("#node-deck");
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  const geometry = () =>
    node.evaluate((element) => {
      const heading = element.querySelector(".flashcard-heading")!;
      return {
        width: heading.clientWidth,
        height: heading.clientHeight,
        scrollWidth: heading.scrollWidth,
        scrollHeight: heading.scrollHeight,
        scrollLeft: heading.scrollLeft,
        buttons: [...element.querySelectorAll(".flashcard-actions button")].map(
          (button) => {
            const rect = button.getBoundingClientRect();
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
            };
          },
        ),
      };
    });
  for (const name of ["질문과 답 반전", "다음 카드"]) {
    const before = await geometry();
    const box = (await node
      .getByRole("button", { name, exact: true })
      .boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const pressed = await geometry();
    await page.mouse.up();
    expect(pressed).toEqual(before);
    expect(await geometry()).toEqual(before);
  }
});

test("shuffle visibly toggles and restores original order without losing the current card or memorization", async ({
  page,
}) => {
  await seed(page);
  const node = page.locator("#node-deck");
  const body = node.locator(".flashcard-body");
  await node.getByRole("button", { name: "학습 시작", exact: true }).click();
  const shuffle = node.getByRole("button", { name: "카드 섞기", exact: true });
  await expect(shuffle).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await shuffle.click();
  await expect(shuffle).toHaveAttribute("aria-pressed", "true");
  await expect(body).toHaveText(cards[1].question);
  await page.keyboard.press("Enter");
  await expect(node.locator('[aria-label="암기 진행"]')).toHaveText("암기 1/3");
  await shuffle.click();
  await expect(shuffle).toHaveAttribute("aria-pressed", "false");
  await expect(body).toHaveText(cards[1].question);
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("2 / 3");
  await expect(
    node.getByRole("button", { name: "암기했어요", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(body).toHaveText(cards[2].question);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(body).toContainText("대한민국의 수도");
  await shuffle.click();
  await expect(shuffle).toHaveAttribute("aria-pressed", "true");
  await node
    .getByRole("button", { name: "미암기만 보기", exact: true })
    .click();
  await page.keyboard.press("Enter");
  await expect(node.locator('[aria-label="카드 순서"]')).toHaveText("1 / 1");
  await expect(shuffle).toBeEnabled();
  await shuffle.click();
  await expect(shuffle).toHaveAttribute("aria-pressed", "false");
  await expect(shuffle).toBeDisabled();
});
