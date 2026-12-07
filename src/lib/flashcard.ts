export type FlashcardEntry = { question: string; answer: string };
export const MAX_FLASHCARDS = 1000;

const isEntry = (value: unknown): value is FlashcardEntry =>
  !!value &&
  typeof value === "object" &&
  "question" in value &&
  typeof value.question === "string" &&
  "answer" in value &&
  typeof value.answer === "string";

export type FlashcardDeck = {
  version: 1;
  title?: string;
  cards: FlashcardEntry[];
};

/** Strict authored format; the reader below also keeps older imports readable. */
export function isFlashcardDeck(value: unknown): value is FlashcardDeck {
  if (!value || typeof value !== "object") return false;
  const deck = value as FlashcardDeck;
  return (
    deck.version === 1 &&
    (deck.title === undefined ||
      (typeof deck.title === "string" && deck.title.length <= 120)) &&
    Array.isArray(deck.cards) &&
    deck.cards.length > 0 &&
    deck.cards.length <= MAX_FLASHCARDS &&
    deck.cards.every(isEntry)
  );
}

/** Keep every card in text so clipboard, assets and sharing use the same data. */
export function readFlashcardDeck(text: string): {
  title: string;
  cards: FlashcardEntry[];
} {
  try {
    const data: unknown = JSON.parse(text);
    if (
      data &&
      typeof data === "object" &&
      "cards" in data &&
      Array.isArray(data.cards) &&
      data.cards.length > 0 &&
      data.cards.length <= MAX_FLASHCARDS &&
      data.cards.every(isEntry)
    )
      return {
        title:
          "title" in data && typeof data.title === "string" ? data.title : "",
        cards: data.cards.map(({ question, answer }) => ({ question, answer })),
      };
    if (isEntry(data)) return { title: "", cards: [data] };
  } catch {
    /* Preserve readable content from plain-text imports. */
  }
  return { title: "", cards: [{ question: text, answer: "" }] };
}

export const readFlashcards = (text: string) => readFlashcardDeck(text).cards;

export const writeFlashcards = (cards: FlashcardEntry[], title = "") =>
  JSON.stringify({
    version: 1,
    ...(title.trim() ? { title: title.trim() } : {}),
    cards,
  });

export const DEFAULT_FLASHCARD = writeFlashcards([
  {
    question: "기억하고 싶은 질문을 적어 보세요",
    answer: "질문에 대한 답을 적어 보세요",
  },
]);

/** Paste at a cell without silently dropping columns or overflowing the deck. */
export function pasteFlashcardCells(
  cards: FlashcardEntry[],
  rows: string[][],
  row: number,
  column: number,
): FlashcardEntry[] {
  if (rows.some((cells) => cells.length + column > 2))
    throw Error("질문과 답, 두 열만 붙여넣어 주세요.");
  if (row + rows.length > MAX_FLASHCARDS)
    throw Error("암기카드는 최대 1,000개까지 입력할 수 있어요.");
  const next = Array.from(
    { length: Math.max(cards.length, row + rows.length) },
    (_, index) => ({ ...(cards[index] ?? { question: "", answer: "" }) }),
  );
  rows.forEach((cells, offset) =>
    cells.forEach((value, col) => {
      next[row + offset][column + col === 0 ? "question" : "answer"] = value;
    }),
  );
  return next;
}
