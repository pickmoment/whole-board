import type { FlashcardEntry } from "./flashcard";

const PREFIX = "whole-board-flashcard-progress-v1:";

/** Content and occurrence identify duplicate cards independently and survive row reordering. */
export function flashcardProgressKeys(cards: FlashcardEntry[]): string[] {
  const occurrences = new Map<string, number>();
  return cards.map(({ question, answer }) => {
    const content = JSON.stringify([question, answer]);
    const occurrence = occurrences.get(content) ?? 0;
    occurrences.set(content, occurrence + 1);
    return `${content}:${occurrence}`;
  });
}

export function readFlashcardProgress(
  id: string | undefined,
  keys: string[],
): Set<string> {
  if (!id) return new Set();
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(PREFIX + id) || "[]",
    );
    const allowed = new Set(keys);
    return new Set(
      Array.isArray(saved)
        ? saved.filter(
            (key): key is string => typeof key === "string" && allowed.has(key),
          )
        : [],
    );
  } catch {
    return new Set();
  }
}

export function writeFlashcardProgress(
  id: string | undefined,
  known: Set<string>,
): boolean {
  if (!id) return true;
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify([...known]));
    return true;
  } catch {
    return false;
  }
}

export function shuffleFlashcards(
  order: number[],
  random = Math.random,
): number[] {
  const result = [...order];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}
