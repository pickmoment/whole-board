export type TextEdit = { text: string; start: number; end: number };

/** Two-space indentation; a selection ending at a line start excludes that line. */
export function indentText(
  text: string,
  start: number,
  end: number,
  outdent = false,
): TextEdit {
  if (!outdent && !text.slice(start, end).includes("\n")) {
    return {
      text: text.slice(0, start) + "  " + text.slice(end),
      start: start + 2,
      end: start + 2,
    };
  }
  const first = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const changes: { at: number; remove: number; insert: string }[] = [];
  for (let at = first; at <= last;) {
    const remove = outdent
      ? (text.slice(at).match(/^(?:\t| {1,2})/)?.[0].length ?? 0)
      : 0;
    changes.push({ at, remove, insert: outdent ? "" : "  " });
    const next = text.indexOf("\n", at);
    if (next < 0) break;
    at = next + 1;
  }
  const map = (position: number) =>
    position +
    changes.reduce(
      (delta, change) =>
        change.at <= position
          ? delta +
            change.insert.length -
            Math.min(change.remove, position - change.at)
          : delta,
      0,
    );
  let updated = text;
  for (const change of [...changes].reverse())
    updated =
      updated.slice(0, change.at) +
      change.insert +
      updated.slice(change.at + change.remove);
  return { text: updated, start: map(start), end: map(end) };
}

export function newlineWithIndent(
  text: string,
  start: number,
  end: number,
): TextEdit {
  const first = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const indent = text.slice(first, start).match(/^[\t ]*/)?.[0] ?? "";
  const insert = "\n" + indent;
  return {
    text: text.slice(0, start) + insert + text.slice(end),
    start: start + insert.length,
    end: start + insert.length,
  };
}
