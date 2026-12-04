export type GroupedItem = { id: string; groupId?: string };

/** Clicking or intersecting any member selects the entire group. */
export function expandGroupSelection(
  items: GroupedItem[],
  ids: string[],
): string[] {
  const chosen = new Set(ids);
  const groups = new Set(
    items.filter((n) => chosen.has(n.id) && n.groupId).map((n) => n.groupId!),
  );
  return items
    .filter((n) => chosen.has(n.id) || (n.groupId && groups.has(n.groupId)))
    .map((n) => n.id);
}
export function groupItems<T extends GroupedItem>(
  items: T[],
  ids: string[],
  groupId: string,
): T[] {
  const selected = new Set(expandGroupSelection(items, ids));
  if (selected.size < 2) return items;
  return items.map((n) => (selected.has(n.id) ? { ...n, groupId } : n));
}
export function ungroupItems<T extends GroupedItem>(
  items: T[],
  ids: string[],
): T[] {
  const chosen = new Set(ids);
  const groups = new Set(
    items.filter((n) => chosen.has(n.id) && n.groupId).map((n) => n.groupId!),
  );
  return items.map((n) =>
    n.groupId && groups.has(n.groupId) ? { ...n, groupId: undefined } : n,
  );
}
