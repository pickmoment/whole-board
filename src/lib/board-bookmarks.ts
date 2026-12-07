import { worksheetPlainText } from "./math-worksheet";
import type { BoardBookmark, BookmarkTarget, Doc, Item } from "./board-types";
import { SEARCH_TYPES, searchType, searchableItemText } from "./board-search";

export const BOOKMARK_LIMIT = 100;
export const BOOKMARK_TITLE_LIMIT = 80;

export function bookmarkItems(doc: Doc, target: BookmarkTarget): Item[] {
  if (target.type === "selection") {
    const ids = new Set(target.itemIds);
    return doc.nodes.filter((item) => ids.has(item.id));
  }
  return doc.nodes.filter((item) =>
    target.type === "group"
      ? item.groupId === target.id
      : item.id === target.id,
  );
}

/** A selection is the same set even when it was picked in another order. */
export function sameBookmarkTarget(
  left: BookmarkTarget,
  right: BookmarkTarget,
) {
  if (left.type === "selection" && right.type === "selection") {
    const ids = new Set(left.itemIds);
    return (
      ids.size === right.itemIds.length &&
      right.itemIds.every((id) => ids.has(id))
    );
  }
  return (
    left.type !== "selection" &&
    right.type !== "selection" &&
    left.type === right.type &&
    left.id === right.id
  );
}

export function bookmarkTitle(items: Item[], target: BookmarkTarget) {
  const first = items[0];
  const content =
    first && ["chart", "canvas", "mermaid", "pen", "path"].includes(first.type)
      ? ""
      : first
        ? worksheetPlainText(searchableItemText(first))
        : undefined;
  const label = content
    ?.split("\n")
    .find((line) => line.trim())
    ?.replace(/^[#>*\s-]+/, "")
    .replace(/[*_`]/g, "")
    .trim();
  const fallback = first ? SEARCH_TYPES[searchType(first)] : "항목";
  return (
    target.type === "selection"
      ? `선택 ${items.length}개 · ${label || fallback}`
      : target.type === "group"
        ? `그룹 · ${label || fallback}`
        : label || fallback
  ).slice(0, BOOKMARK_TITLE_LIMIT);
}

export function validBookmarks(value: unknown): value is BoardBookmark[] {
  if (!Array.isArray(value) || value.length > BOOKMARK_LIMIT) return false;
  const ids = new Set<string>();
  return value.every((bookmark) => {
    if (
      !bookmark ||
      typeof bookmark.id !== "string" ||
      !bookmark.id.trim() ||
      ids.has(bookmark.id)
    )
      return false;
    ids.add(bookmark.id);
    return (
      typeof bookmark.title === "string" &&
      bookmark.title.trim().length > 0 &&
      bookmark.title.length <= BOOKMARK_TITLE_LIMIT &&
      bookmark.target &&
      (bookmark.target.type === "selection"
        ? Array.isArray(bookmark.target.itemIds) &&
          bookmark.target.itemIds.length >= 2 &&
          bookmark.target.itemIds.length <= 2000 &&
          bookmark.target.itemIds.every(
            (id: unknown) => typeof id === "string" && id.trim().length > 0,
          ) &&
          new Set(bookmark.target.itemIds).size ===
            bookmark.target.itemIds.length
        : ["item", "group"].includes(bookmark.target.type) &&
          typeof bookmark.target.id === "string" &&
          bookmark.target.id.trim().length > 0)
    );
  });
}
