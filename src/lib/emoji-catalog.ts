import data from "./emoji-catalog.json" with { type: "json" };
/** Unicode 16.0 / CLDR 46.1; bundled locally under the Unicode License. */
export const emojiCatalog = data as [
  emoji: string,
  name: string,
  category: string,
  keywords: string,
][];
export const emojiCategories = [
  ...new Set(emojiCatalog.map((entry) => entry[2])),
];
const names = new Map(emojiCatalog.map(([emoji, name]) => [emoji, name]));
export const emojiName = (emoji: string) => names.get(emoji) || emoji;
export function searchEmoji(query: string, category = "전체") {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return emojiCatalog.filter(
    ([emoji, name, group, keywords]) =>
      (category === "전체" || group === category) &&
      words.every((word) =>
        `${emoji} ${name} ${group} ${keywords}`
          .toLocaleLowerCase()
          .includes(word),
      ),
  );
}
