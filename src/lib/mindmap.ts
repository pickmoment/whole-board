import { DEFAULT_BOARD_FONT_SIZE } from "./board-defaults";
export const MINDMAP_EXAMPLE = `새로운 아이디어
  생각 모으기
    떠오르는 것 적기
    관련 자료 찾기
  계획 세우기
    우선순위 정하기
    일정 잡기
  실행하기
    작은 실험
    결과 돌아보기`;

export type MindMapNode = {
  id: number;
  text: string;
  children: MindMapNode[];
};
export type MindMapBox = {
  id: number;
  text: string;
  lines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  branch: number;
  parent: number | null;
  side: number;
};

/** One root line; whitespace indentation defines each branch's parent. */
export function parseMindMap(text: string): MindMapNode {
  const lines = text
    .replace(/\t/g, "  ")
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (!lines.length)
    throw Error("첫 줄에 중심 주제를 적고 아래에 가지를 들여써 주세요.");
  if (lines.length > 500)
    throw Error("마인드맵은 최대 500개 항목까지 표시할 수 있습니다.");
  const stack: { indent: number; node: MindMapNode }[] = [];
  let root: MindMapNode | null = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index],
      indent = line.length - line.trimStart().length;
    const label = line
      .trim()
      .replace(/^(?:[-*+]|\d+[.)]|#{1,6})\s+/, "")
      .trim();
    if (!label) throw Error(`${index + 1}번째 항목에 내용을 적어 주세요.`);
    if (label.length > 500) throw Error("각 항목은 500자 이하로 적어 주세요.");
    const node: MindMapNode = { id: index, text: label, children: [] };
    while (stack.length && stack[stack.length - 1].indent >= indent)
      stack.pop();
    if (!root) root = node;
    else {
      if (!stack.length)
        throw Error(
          `${index + 1}번째 항목을 들여써 주세요. 중심 주제는 첫 줄 하나만 사용합니다.`,
        );
      stack[stack.length - 1].node.children.push(node);
    }
    if (stack.length >= 16)
      throw Error("가지는 최대 16단계까지 중첩할 수 있습니다.");
    stack.push({ indent, node });
  }
  return root!;
}

function wrapLabel(
  text: string,
  measureText: (text: string) => number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (measureText(line + char) > maxWidth && line) {
      lines.push(line.trim());
      line = "";
    }
    line += char;
  }
  if (line) lines.push(line.trim());
  return lines;
}

/** Lay out both sides of a tree with subtree-sized vertical slots. */
export function layoutMindMap(
  root: MindMapNode,
  options: {
    fontSize?: number;
    measureText?: (text: string, bold: boolean) => number;
  } = {},
) {
  const fontSize = options.fontSize ?? DEFAULT_BOARD_FONT_SIZE;
  const unit = fontSize / 16;
  const textWidth =
    options.measureText ??
    ((text: string) =>
      Array.from(text).reduce(
        (sum, char) => sum + (/[\u0000-\u00ff]/.test(char) ? 0.6 : 1),
        0,
      ) * fontSize);
  const sizes = new Map<
    number,
    { lines: string[]; w: number; h: number; treeH: number }
  >();
  const measure = (node: MindMapNode) => {
    const width = (text: string) => textWidth(text, node.id === root.id);
    const lines = wrapLabel(node.text, width, fontSize * 8.5),
      labelWidth = Math.max(...lines.map(width)),
      w = Math.max(
        node.id === root.id ? 160 * unit : 96 * unit,
        Math.ceil(labelWidth + 36 * unit),
      ),
      h = Math.max(48 * unit, lines.length * fontSize * 1.375 + 24 * unit);
    const treeH = Math.max(
      h,
      node.children.reduce((sum, child) => sum + measure(child), 0) +
        Math.max(0, node.children.length - 1) * 20 * unit,
    );
    sizes.set(node.id, { lines, w, h, treeH });
    return treeH;
  };
  measure(root);
  const boxes: MindMapBox[] = [];
  const place = (
    node: MindMapNode,
    x: number,
    y: number,
    side: number,
    branch: number,
    parent: number | null,
  ) => {
    const size = sizes.get(node.id)!;
    boxes.push({
      id: node.id,
      text: node.text,
      lines: size.lines,
      x,
      y,
      w: size.w,
      h: size.h,
      side,
      branch,
      parent,
    });
    const total =
      node.children.reduce(
        (sum, child) => sum + sizes.get(child.id)!.treeH,
        0,
      ) +
      Math.max(0, node.children.length - 1) * 20 * unit;
    let top = y - total / 2;
    for (const child of node.children) {
      const childSize = sizes.get(child.id)!;
      place(
        child,
        x + side * (size.w / 2 + 40 * unit + childSize.w / 2),
        top + childSize.treeH / 2,
        side,
        branch,
        node.id,
      );
      top += childSize.treeH + 20 * unit;
    }
  };
  const rootSize = sizes.get(root.id)!;
  boxes.push({
    id: root.id,
    text: root.text,
    lines: rootSize.lines,
    x: 0,
    y: 0,
    w: rootSize.w,
    h: rootSize.h,
    side: 0,
    branch: -1,
    parent: null,
  });
  const sides = [
    {
      side: 1,
      nodes: [] as { node: MindMapNode; branch: number }[],
      height: 0,
    },
    {
      side: -1,
      nodes: [] as { node: MindMapNode; branch: number }[],
      height: 0,
    },
  ];
  root.children.forEach((node, branch) => {
    const group = sides[0].height <= sides[1].height ? sides[0] : sides[1];
    group.nodes.push({ node, branch });
    group.height += sizes.get(node.id)!.treeH + 20 * unit;
  });
  for (const group of sides) {
    let top = -(group.height - (group.nodes.length ? 20 * unit : 0)) / 2;
    for (const { node, branch } of group.nodes) {
      const size = sizes.get(node.id)!;
      place(
        node,
        group.side * (rootSize.w / 2 + 76 * unit + size.w / 2),
        top + size.treeH / 2,
        group.side,
        branch,
        root.id,
      );
      top += size.treeH + 20 * unit;
    }
  }
  const minX = Math.min(...boxes.map((box) => box.x - box.w / 2)) - 20 * unit;
  const minY = Math.min(...boxes.map((box) => box.y - box.h / 2)) - 20 * unit;
  const maxX = Math.max(...boxes.map((box) => box.x + box.w / 2)) + 20 * unit;
  const maxY = Math.max(...boxes.map((box) => box.y + box.h / 2)) + 20 * unit;
  return { boxes, viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}` };
}

/** Indent/outdent selected rows, retaining a useful caret/selection. */
export function indentMindMap(
  text: string,
  start: number,
  end: number,
  outdent = false,
) {
  const first = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const last = text.indexOf(
    "\n",
    end > start && text[end - 1] === "\n" ? end - 1 : end,
  );
  const until = last < 0 ? text.length : last;
  let startDelta = 0,
    totalDelta = 0;
  const updated = text
    .slice(first, until)
    .split("\n")
    .map((line, index) => {
      const remove = outdent
        ? (line.match(/^(?: {1,2}|\t)/)?.[0].length ?? 0)
        : 0;
      const delta = outdent ? -remove : 2;
      if (index === 0)
        startDelta = outdent ? -Math.min(remove, start - first) : 2;
      totalDelta += delta;
      return outdent ? line.slice(remove) : "  " + line;
    })
    .join("\n");
  return {
    text: text.slice(0, first) + updated + text.slice(until),
    start: Math.max(first, start + startDelta),
    end: Math.max(first, end + (start === end ? startDelta : totalDelta)),
  };
}

export function newlineMindMap(text: string, start: number, end: number) {
  const first = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const line = text.slice(first, start);
  const indent = line.match(/^[ \t]*/)?.[0] || "";
  const prefix = !line.trim()
    ? indent.slice(0, Math.max(0, indent.length - 2))
    : (indent || "  ") +
      (line.slice(indent.length).match(/^[-*+]\s+/)?.[0] || "");
  const insert = "\n" + prefix;
  return {
    text: text.slice(0, start) + insert + text.slice(end),
    start: start + insert.length,
    end: start + insert.length,
  };
}

/** Swap sibling subtrees; descendants stay attached and selection follows. */
export function moveMindMap(
  text: string,
  start: number,
  end: number,
  direction: -1 | 1,
) {
  const unchanged = { text, start, end };
  const trailing = text.endsWith("\n");
  const lines = text.split("\n");
  if (trailing) lines.pop();
  const offsets: number[] = [];
  let offset = 0;
  for (const line of lines) {
    offsets.push(offset);
    offset += line.length + 1;
  }
  const lineAt = (position: number) => {
    let index = offsets.length - 1;
    while (index > 0 && offsets[index] > position) index--;
    return index;
  };
  const entries: {
    line: number;
    indent: number;
    parent: number | null;
    until: number;
  }[] = [];
  const stack: number[] = [];
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    const expanded = line.replace(/\t/g, "  ");
    const indent = expanded.length - expanded.trimStart().length;
    while (stack.length && entries[stack[stack.length - 1]].indent >= indent) {
      entries[stack.pop()!].until = index;
    }
    const parent = stack.length ? stack[stack.length - 1] : null;
    entries.push({ line: index, indent, parent, until: lines.length });
    stack.push(entries.length - 1);
  });
  const current = entries.findIndex((entry) => entry.line === lineAt(start));
  if (current < 0 || entries[current].parent === null) return unchanged;
  const siblings = entries
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => entry.parent === entries[current].parent);
  const first = siblings.findIndex((entry) => entry.index === current);
  const endLine = lineAt(end > start ? end - 1 : end);
  let last = first;
  while (last + 1 < siblings.length && siblings[last + 1].line <= endLine)
    last++;
  if (endLine >= siblings[last].until) return unchanged;
  if (
    (direction === -1 && first === 0) ||
    (direction === 1 && last === siblings.length - 1)
  )
    return unchanged;
  const begin = siblings[first].line,
    until = siblings[last].until;
  const order = lines.map((_, index) => index);
  if (direction === -1) {
    const previous = siblings[first - 1].line;
    order.splice(
      previous,
      until - previous,
      ...order.slice(begin, until),
      ...order.slice(previous, begin),
    );
  } else {
    const nextEnd = siblings[last + 1].until;
    order.splice(
      begin,
      nextEnd - begin,
      ...order.slice(until, nextEnd),
      ...order.slice(begin, until),
    );
  }
  const nextText =
    order.map((index) => lines[index]).join("\n") + (trailing ? "\n" : "");
  const newStart = order
    .slice(0, order.indexOf(begin))
    .reduce((sum, index) => sum + lines[index].length + 1, 0);
  const delta = newStart - offsets[begin];
  return {
    text: nextText,
    start: Math.min(nextText.length, start + delta),
    end: Math.min(nextText.length, end + delta),
  };
}

/** Source range for a parsed node (blank lines do not consume node IDs). */
export function mindMapLineRange(text: string, id: number) {
  let offset = 0,
    node = 0;
  for (const line of text.split("\n")) {
    if (line.trim() && node++ === id)
      return { start: offset, end: offset + line.length, line };
    offset += line.length + 1;
  }
  return null;
}

export function editMindMapLabel(text: string, id: number, label: string) {
  const range = mindMapLineRange(text, id);
  if (!range || !label.trim()) return text;
  const prefix =
    range.line.match(/^[ \t]*(?:(?:[-*+]|\d+[.)]|#{1,6})\s+)?/)?.[0] || "";
  return (
    text.slice(0, range.start) +
    prefix +
    label.trim().replace(/[\r\n]+/g, " ") +
    text.slice(range.end)
  );
}

export function appendMindMapChild(text: string, id: number) {
  const range = mindMapLineRange(text, id);
  if (!range) return null;
  const prefix = range.line.match(/^[ \t]*/)?.[0] || "";
  const indent = prefix.replace(/\t/g, "  ").length;
  const lines = text.split("\n");
  const first = text.slice(0, range.start).split("\n").length - 1;
  let index = first + 1;
  while (index < lines.length) {
    const expanded = lines[index].replace(/\t/g, "  ");
    if (
      expanded.trim() &&
      expanded.length - expanded.trimStart().length <= indent
    )
      break;
    index++;
  }
  if (index === lines.length && lines[index - 1] === "") index--;
  const nodeId = lines.slice(0, index).filter((line) => line.trim()).length;
  lines.splice(index, 0, prefix + "  새 항목");
  const next = lines.join("\n");
  parseMindMap(next);
  return { text: next, id: nodeId };
}

function outlinePosition(text: string, id: number) {
  const root = parseMindMap(text);
  let found: {
    node: MindMapNode;
    parent: MindMapNode | null;
    index: number;
  } | null = null;
  const visit = (
    node: MindMapNode,
    parent: MindMapNode | null,
    index: number,
  ) => {
    if (node.id === id) found = { node, parent, index };
    else
      node.children.forEach((child, childIndex) =>
        visit(child, node, childIndex),
      );
  };
  visit(root, null, 0);
  return found as {
    node: MindMapNode;
    parent: MindMapNode | null;
    index: number;
  } | null;
}

function subtreeSize(node: MindMapNode): number {
  return 1 + node.children.reduce((sum, child) => sum + subtreeSize(child), 0);
}

/** Enter adds a sibling after the current branch, or a child of the root. */
export function insertMindMapSibling(
  text: string,
  id: number,
  label = "새 항목",
) {
  const position = outlinePosition(text, id);
  if (!position) return null;
  if (!position.parent) return appendMindMapChild(text, id);
  const range = mindMapLineRange(text, id)!;
  const prefix = range.line.match(/^[ \t]*/)?.[0] || "";
  const nextId = id + subtreeSize(position.node);
  const nextRange = mindMapLineRange(text, nextId);
  const offset =
    nextRange?.start ?? (text.endsWith("\n") ? text.length : text.length + 1);
  const source = text + (offset > text.length ? "\n" : "");
  const value = prefix + label;
  const result =
    source.slice(0, offset) +
    value +
    (nextRange || text.endsWith("\n") ? "\n" : "") +
    source.slice(offset);
  parseMindMap(result);
  return { text: result, id: nextId };
}

/** Tab reparents a whole branch; outdent keeps following siblings with their parent. */
export function reparentMindMap(text: string, id: number, outdent = false) {
  const position = outlinePosition(text, id);
  if (!position?.parent) return { text, id };
  const range = mindMapLineRange(text, id)!;
  const begin = text.slice(0, range.start).split("\n").length - 1;
  const after = mindMapLineRange(text, id + subtreeSize(position.node));
  const lines = text.split("\n");
  const trailing = lines.at(-1) === "";
  if (trailing) lines.pop();
  const end = after
    ? text.slice(0, after.start).split("\n").length - 1
    : lines.length;
  const currentIndent =
    range.line.match(/^[ \t]*/)?.[0].replace(/\t/g, "  ").length || 0;
  let delta: number,
    destination = begin;
  if (outdent) {
    const parentRange = mindMapLineRange(text, position.parent.id)!;
    const parentIndent =
      parentRange.line.match(/^[ \t]*/)?.[0].replace(/\t/g, "  ").length || 0;
    if (position.parent.id === 0) return { text, id };
    delta = parentIndent - currentIndent;
    const parentAfter = mindMapLineRange(
      text,
      position.parent.id + subtreeSize(position.parent),
    );
    destination =
      (parentAfter
        ? text.slice(0, parentAfter.start).split("\n").length - 1
        : lines.length) -
      (end - begin);
  } else {
    if (position.index === 0) return { text, id };
    const previous = position.parent.children[position.index - 1];
    const previousLine = mindMapLineRange(text, previous.id)!.line;
    delta =
      (previousLine.match(/^[ \t]*/)?.[0].replace(/\t/g, "  ").length || 0) +
      2 -
      currentIndent;
  }
  const block = lines.splice(begin, end - begin).map((line) => {
    if (!line.trim()) return line;
    const expanded = line.replace(/^[ \t]*/, (prefix) =>
      prefix.replace(/\t/g, "  "),
    );
    return delta >= 0 ? " ".repeat(delta) + expanded : expanded.slice(-delta);
  });
  lines.splice(destination, 0, ...block);
  const next = lines.join("\n") + (trailing ? "\n" : "");
  parseMindMap(next);
  return {
    text: next,
    id: lines.slice(0, destination).filter((line) => line.trim()).length,
  };
}

/** Join a row to the preceding visible item, retaining descendants and formatting. */
export function mergeMindMapItem(
  text: string,
  id: number,
  previousId: number,
  draft: string,
) {
  const previous = outlinePosition(text, previousId);
  if (id <= previousId || !previous || !outlinePosition(text, id)?.parent)
    return null;
  const removed = removeMindMapItem(text, id);
  const next = editMindMapLabel(
    removed.text,
    previousId,
    previous.node.text + draft,
  );
  parseMindMap(next);
  return { text: next, id: previousId };
}

/** Remove a row without discarding any descendants. */
export function removeMindMapItem(text: string, id: number) {
  const position = outlinePosition(text, id),
    range = mindMapLineRange(text, id);
  if (!position?.parent || !range) return { text, id };
  const lines = text.split("\n"),
    begin = text.slice(0, range.start).split("\n").length - 1;
  const after = mindMapLineRange(text, id + subtreeSize(position.node));
  const end = after
    ? text.slice(0, after.start).split("\n").length - 1
    : lines.length;
  const parentIndent =
    range.line.match(/^[ \t]*/)?.[0].replace(/\t/g, "  ").length || 0;
  const childIndent = position.node.children.length
    ? mindMapLineRange(text, position.node.children[0].id)!
        .line.match(/^[ \t]*/)?.[0]
        .replace(/\t/g, "  ").length || 0
    : parentIndent;
  for (let index = begin + 1; index < end; index++) {
    if (lines[index].trim())
      lines[index] = lines[index]
        .replace(/^[ \t]*/, (prefix) => prefix.replace(/\t/g, "  "))
        .slice(Math.max(0, childIndent - parentIndent));
  }
  lines.splice(begin, 1);
  const next = lines.join("\n");
  parseMindMap(next);
  return { text: next, id: Math.max(0, id - 1) };
}
