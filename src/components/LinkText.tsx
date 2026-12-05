import { findTextLinks } from "../lib/text-links";
import type { TextLink } from "../lib/text-links";

export const LINK_HINT = "Cmd/Ctrl+클릭하여 새 탭에서 열기";

/** Visual markup only: ordinary clicks keep selecting/editing the board. */
export function LinkText({
  text,
  svg = false,
  links = findTextLinks(text),
  offset = 0,
}: {
  text: string;
  svg?: boolean;
  links?: TextLink[];
  offset?: number;
}) {
  const parts = [];
  let cursor = 0;
  for (const link of links) {
    const start = Math.max(0, link.start - offset);
    const end = Math.min(text.length, link.end - offset);
    if (end <= start) continue;
    parts.push(text.slice(cursor, start));
    const props = { className: "text-link", "data-text-link-href": link.url };
    const label = text.slice(start, end);
    parts.push(
      svg ? (
        <tspan key={start} {...props} aria-label={`${label} · ${LINK_HINT}`}>
          {label}
        </tspan>
      ) : (
        <span key={start} {...props} title={LINK_HINT}>
          {label}
        </span>
      ),
    );
    cursor = end;
  }
  parts.push(text.slice(cursor));
  return <>{parts}</>;
}
