import { calendarPlainText, readCalendar } from "./calendar";
import { readFlashcardDeck } from "./flashcard";
import { worksheetPlainText } from "./math-worksheet";
import type { Item, Kind } from "./board-types";

export const SEARCH_TYPES: Record<Kind | "tree" | "column", string> = {
  text: "텍스트",
  tree: "트리 메모",
  sticky: "스티키 노트",
  rect: "사각형",
  ellipse: "원",
  diamond: "마름모",
  triangle: "삼각형",
  arrow: "화살표",
  icon: "아이콘",
  mermaid: "다이어그램",
  math: "수식",
  graph: "그래프",
  chart: "데이터 시트",
  frame: "프레임",
  column: "컬럼",
  pen: "펜",
  path: "패스",
  image: "이미지",
  canvas: "코드 캔버스",
  embed: "임베드",
  mindmap: "마인드맵",
  flashcard: "암기카드",
  todo: "할 일",
  calendar: "캘린더",
};
export type SearchType = keyof typeof SEARCH_TYPES;
export const searchType = (item: Item): SearchType =>
  item.type === "text" && item.variant === "tree"
    ? "tree"
    : item.type === "frame" && item.variant === "column"
      ? "column"
      : item.type;

export const searchableItemText = (item: Item) => {
  if (item.type === "calendar")
    return calendarPlainText(readCalendar(item.text));
  if (item.type !== "flashcard") return item.text;
  const { title, cards } = readFlashcardDeck(item.text);
  return [title, ...cards.flatMap((card) => [card.question, card.answer])]
    .filter(Boolean)
    .join("\n");
};

export function matchesBoardSearch(
  item: Item,
  query: string,
  types: SearchType[],
) {
  if (types.length && !types.includes(searchType(item))) return false;
  const content = worksheetPlainText(searchableItemText(item))
    .normalize("NFC")
    .toLocaleLowerCase();
  return query
    .normalize("NFC")
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => content.includes(word));
}

export function searchExcerpt(text: string, query: string) {
  const content = worksheetPlainText(text).replace(/\s+/g, " ").trim();
  const word = query.trim().split(/\s+/)[0]?.toLocaleLowerCase();
  const match = word ? content.toLocaleLowerCase().indexOf(word) : 0;
  const start = Math.max(0, match - 30);
  return (
    (start ? "…" : "") +
    content.slice(start, start + 180) +
    (content.length > start + 180 ? "…" : "")
  );
}
