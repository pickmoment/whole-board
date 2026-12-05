import { LinkText } from "./LinkText";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  appendMindMapChild,
  editMindMapLabel,
  insertMindMapSibling,
  mindMapLineRange,
  mergeMindMapItem,
  moveMindMap,
  parseMindMap,
  removeMindMapItem,
  reparentMindMap,
} from "../lib/mindmap";
import type { MindMapNode } from "../lib/mindmap";
import { TreeMemoTouchToolbar } from "./TreeMemoTouchToolbar";

type Edit = {
  id: number;
  draft: string;
  caret: number;
  focus: number;
  fresh: boolean;
};
type Entry = { node: MindMapNode; key: string; ancestors: string[] };
function entriesFor(root: MindMapNode) {
  const entries: Entry[] = [];
  const visit = (node: MindMapNode, key: string, ancestors: string[]) => {
    entries.push({ node, key, ancestors });
    node.children.forEach((child, index) =>
      visit(
        child,
        key +
          "/" +
          JSON.stringify(child.text) +
          ":" +
          node.children
            .slice(0, index)
            .filter((previous) => previous.text === child.text).length,
        [...ancestors, key],
      ),
    );
  };
  visit(root, "root", []);
  return entries;
}

/** A keyboard-first outliner view of the same indented source as the mind map. */
export function TreeMemo({
  text,
  onTextChange,
  onEditStart,
}: {
  text: string;
  onTextChange?: (text: string) => void;
  onEditStart?: () => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<Edit | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null),
    container = useRef<HTMLDivElement>(null);
  const focusTick = useRef(0),
    skipBlur = useRef(false);
  const edit = (
    id: number,
    draft: string,
    caret = draft.length,
    fresh = false,
  ) => setEditing({ id, draft, caret, fresh, focus: ++focusTick.current });
  const revealRow = (element: HTMLElement) => {
    if (!container.current) return;
    const row = element.getBoundingClientRect(),
      card = container.current.getBoundingClientRect();
    const scale = card.height / container.current.offsetHeight || 1;
    if (row.top < card.top)
      container.current.scrollTop -= (card.top - row.top) / scale;
    else if (row.bottom > card.bottom)
      container.current.scrollTop += (row.bottom - card.bottom) / scale;
  };
  const focusLabel = (id: number) =>
    requestAnimationFrame(() => {
      const label = container.current?.querySelector<HTMLElement>(
        `[data-tree-memo-node="${id}"] > .tree-memo-row > .tree-memo-label`,
      );
      if (label) {
        label.focus({ preventScroll: true });
        revealRow(label);
      }
    });
  const suppressBlur = () => {
    skipBlur.current = true;
    requestAnimationFrame(() => {
      skipBlur.current = false;
    });
  };
  useLayoutEffect(() => {
    if (!editing || !input.current) return;
    input.current.focus({ preventScroll: true });
    input.current.setSelectionRange(editing.caret, editing.caret);
  }, [editing?.id, editing?.focus]);
  useLayoutEffect(() => {
    if (input.current) {
      input.current.style.height = "0px";
      input.current.style.height = input.current.scrollHeight + "px";
      revealRow(input.current);
    }
  }, [editing?.draft, editing?.focus]);
  useLayoutEffect(() => {
    const editor = input.current;
    if (!editor) return;
    let width = editor.clientWidth;
    let pending = 0;
    const observer = new ResizeObserver(() => {
      if (editor.clientWidth === width) return;
      width = editor.clientWidth;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        editor.style.height = "0px";
        editor.style.height = editor.scrollHeight + "px";
      });
    });
    observer.observe(editor);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  }, [editing?.id]);
  const parsed = useMemo(() => {
    try {
      const root = parseMindMap(text);
      return { root, entries: entriesFor(root), error: "" };
    } catch (error) {
      return {
        root: null,
        entries: [] as Entry[],
        error: error instanceof Error ? error.message : "메모를 확인해 주세요.",
      };
    }
  }, [text]);
  if (!parsed.root)
    return (
      <div className="mindmap-error" role="status">
        {parsed.error}
      </div>
    );
  const visible = parsed.entries.filter((entry) =>
    entry.ancestors.every((key) => !collapsed.has(key)),
  );
  const openAncestors = (source: string, id: number) => {
    const entry = entriesFor(parseMindMap(source)).find(
      (entry) => entry.node.id === id,
    );
    setCollapsed((old) => {
      const next = new Set(old);
      entry?.ancestors.forEach((key) => next.delete(key));
      return next;
    });
  };
  const update = (source: string, record = false) => {
    if (source !== text && onTextChange) {
      if (record) onEditStart?.();
      onTextChange(source);
    }
  };
  const currentSource = () =>
    editing ? editMindMapLabel(text, editing.id, editing.draft) : text;
  const startEdit = (node: MindMapNode, caret = node.text.length) => {
    if (onTextChange) {
      onEditStart?.();
      edit(node.id, node.text, caret);
    }
  };
  const save = (restoreFocus = false) => {
    if (!editing) return;
    suppressBlur();
    const next =
      editing.fresh && !editing.draft.trim()
        ? removeMindMapItem(text, editing.id)
        : { text: currentSource(), id: editing.id };
    update(next.text);
    setEditing(null);
    if (restoreFocus) {
      const previous = visible
        .filter((entry) => entry.node.id <= next.id)
        .at(-1)?.node.id;
      if (previous !== undefined) focusLabel(previous);
    }
  };
  const applyStructure = (
    next: { text: string; id: number } | null,
    draft?: string,
    caret?: number,
    fresh = editing?.fresh ?? false,
  ) => {
    if (!next || !onTextChange) return;
    suppressBlur();
    update(next.text, true);
    openAncestors(next.text, next.id);
    const node = entriesFor(parseMindMap(next.text)).find(
      (entry) => entry.node.id === next.id,
    )!.node;
    edit(
      next.id,
      draft ?? node.text,
      caret ?? draft?.length ?? node.text.length,
      fresh,
    );
    setError("");
  };
  const safely = (action: () => void) => {
    try {
      action();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "항목을 변경하지 못했습니다.",
      );
    }
  };
  const move = (node: MindMapNode, direction: -1 | 1) =>
    safely(() => {
      if (!onTextChange) return;
      const source = currentSource(),
        range = mindMapLineRange(source, node.id);
      if (!range) return;
      const next = moveMindMap(source, range.start, range.start, direction);
      if (next.text === source) return;
      const id = next.text
        .slice(0, next.start)
        .split("\n")
        .filter((line) => line.trim()).length;
      if (editing)
        applyStructure(
          { text: next.text, id },
          editing.draft,
          input.current?.selectionStart,
        );
      else {
        update(next.text, true);
        openAncestors(next.text, id);
        focusLabel(id);
      }
    });
  const changeLevel = (outdent: boolean) =>
    safely(() => {
      if (!editing) return;
      const caret = input.current?.selectionStart ?? editing.draft.length;
      applyStructure(
        reparentMindMap(currentSource(), editing.id, outdent),
        editing.draft,
        caret,
      );
    });
  const add = (node: MindMapNode) =>
    safely(() => {
      applyStructure(appendMindMapChild(currentSource(), node.id), "", 0, true);
    });
  const removeEmpty = () =>
    safely(() => {
      if (!editing || editing.id === parsed.root!.id) return;
      const previous =
        visible[
          Math.max(
            0,
            visible.findIndex((entry) => entry.node.id === editing.id) - 1,
          )
        ].node.id;
      const next = removeMindMapItem(text, editing.id);
      applyStructure({ ...next, id: previous }, undefined, undefined, false);
    });
  const mergePrevious = () =>
    safely(() => {
      if (!editing || editing.id === parsed.root!.id) return;
      const index = visible.findIndex((entry) => entry.node.id === editing.id);
      const previous = visible[index - 1]?.node;
      if (!previous) return;
      applyStructure(
        mergeMindMapItem(text, editing.id, previous.id, editing.draft),
        undefined,
        previous.text.length,
        false,
      );
    });
  const enter = () =>
    safely(() => {
      if (!editing) return;
      if (!editing.draft.trim()) {
        removeEmpty();
        return;
      }
      const start = input.current?.selectionStart ?? editing.draft.length,
        end = input.current?.selectionEnd ?? start;
      const left = editing.draft.slice(0, start).trim(),
        right = editing.draft.slice(end).trim();
      const split = editing.id !== parsed.root!.id && left.length > 0;
      const source = editMindMapLabel(
        text,
        editing.id,
        split ? left : editing.draft,
      );
      const remaining = split ? right : "";
      applyStructure(
        insertMindMapSibling(source, editing.id, remaining || "새 항목"),
        remaining,
        0,
        !remaining,
      );
    });
  const navigate = (direction: -1 | 1) => {
    if (!editing) return;
    const index = visible.findIndex((entry) => entry.node.id === editing.id),
      target = visible[index + direction];
    if (!target) return;
    const caret = input.current?.selectionStart ?? editing.draft.length;
    suppressBlur();
    update(currentSource());
    edit(
      target.node.id,
      target.node.text,
      Math.min(caret, target.node.text.length),
    );
  };
  const toggle = (key: string) =>
    setCollapsed((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const editedNode = parsed.entries.find(
    (entry) => entry.node.id === editing?.id,
  )?.node;
  const parent =
    editedNode &&
    parsed.entries.find((entry) =>
      entry.node.children.some((child) => child.id === editedNode.id),
    )?.node;
  const siblingIndex =
    parent?.children.findIndex((child) => child.id === editedNode?.id) ?? -1;
  const render = (node: MindMapNode, key: string) => {
    const folded = collapsed.has(key),
      active = editing?.id === node.id;
    return (
      <li
        key={node.id}
        data-tree-memo-node={node.id}
        style={{ margin: "1px 0", padding: 0 }}
      >
        <div
          className="tree-memo-row"
          data-root={node.id === parsed.root!.id || undefined}
          data-editing={active || undefined}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {node.children.length > 0 ? (
            <button
              className="tree-memo-toggle"
              type="button"
              aria-label={`${node.text} ${folded ? "펼치기" : "접기"}`}
              aria-expanded={!folded}
              onClick={() => toggle(key)}
            >
              <ChevronRight
                size={12}
                style={{ transform: folded ? undefined : "rotate(90deg)" }}
              />
            </button>
          ) : (
            <span className="tree-memo-toggle-spacer" />
          )}
          <span
            className="tree-memo-bullet"
            data-folded={folded || undefined}
            aria-hidden="true"
          />
          {active ? (
            <textarea
              ref={input}
              rows={1}
              className="tree-memo-inline-editor"
              aria-label="트리 항목 이름"
              title="Enter 새 항목 · 맨 앞에서 Backspace 이전 항목과 합치기 · Tab 단계 변경 · Shift+↑/↓ 이동 · Esc 또는 Ctrl/⌘+Enter 완료"
              value={editing.draft}
              placeholder="항목 입력"
              maxLength={500}
              onChange={(event) =>
                setEditing({
                  ...editing,
                  draft: event.target.value.replace(/[\r\n]+/g, " "),
                })
              }
              onBlur={() => {
                if (!skipBlur.current) save();
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (event.ctrlKey || event.metaKey) save(true);
                  else enter();
                } else if (
                  event.key === "Tab" &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey
                ) {
                  event.preventDefault();
                  changeLevel(event.shiftKey);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  save(true);
                } else if (
                  event.key === "Backspace" &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  event.currentTarget.selectionStart === 0 &&
                  event.currentTarget.selectionEnd === 0
                ) {
                  event.preventDefault();
                  mergePrevious();
                } else if (
                  ["ArrowUp", "ArrowDown"].includes(event.key) &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey
                ) {
                  event.preventDefault();
                  if (event.shiftKey)
                    move(node, event.key === "ArrowUp" ? -1 : 1);
                  else navigate(event.key === "ArrowUp" ? -1 : 1);
                }
              }}
            />
          ) : (
            <span
              className="tree-memo-label"
              title={
                onTextChange
                  ? "↑/↓ 항목 선택 · Enter 편집 · Shift+↑/↓ 이동"
                  : undefined
              }
              role={onTextChange ? "button" : undefined}
              tabIndex={onTextChange ? 0 : undefined}
              aria-label={onTextChange ? `${node.text} 편집` : undefined}
              onClick={() => startEdit(node)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "F2") {
                  event.preventDefault();
                  event.stopPropagation();
                  startEdit(node);
                } else if (
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  ["ArrowUp", "ArrowDown"].includes(event.key)
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  const direction = event.key === "ArrowUp" ? -1 : 1;
                  if (event.shiftKey) move(node, direction);
                  else {
                    const index = visible.findIndex(
                      (entry) => entry.node.id === node.id,
                    );
                    const target = visible[index + direction];
                    if (target) focusLabel(target.node.id);
                  }
                }
              }}
              style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                fontWeight: node.id === parsed.root!.id ? 650 : undefined,
              }}
            >
              <LinkText text={node.text} />
            </span>
          )}
          {folded && (
            <span className="tree-memo-count">{node.children.length}</span>
          )}
          {onTextChange && (
            <button
              type="button"
              className="tree-memo-add"
              aria-label={`${node.text} 하위 항목 추가`}
              onClick={() => add(node)}
            >
              <Plus size={13} />
            </button>
          )}
        </div>
        {node.children.length > 0 && !folded && (
          <ul
            style={{
              listStyle: "none",
              margin: "0 0 0 20px",
              paddingLeft: "6px",
              borderLeft: "1px solid #e1e7de",
            }}
          >
            {node.children.map((child, index) =>
              render(
                child,
                key +
                  "/" +
                  JSON.stringify(child.text) +
                  ":" +
                  node.children
                    .slice(0, index)
                    .filter((previous) => previous.text === child.text).length,
              ),
            )}
          </ul>
        )}
      </li>
    );
  };
  return (
    <div
      ref={container}
      className="tree-memo-content tree-memo-outliner"
      role="group"
      aria-label="트리 메모"
    >
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {render(parsed.root, "root")}
      </ul>
      {editing && editedNode && onTextChange && (
        <TreeMemoTouchToolbar
          canIndent={siblingIndex > 0}
          canOutdent={!!parent && parent.id !== parsed.root.id}
          canMoveUp={siblingIndex > 0}
          canMoveDown={!!parent && siblingIndex < parent.children.length - 1}
          onIndent={() => changeLevel(false)}
          onOutdent={() => changeLevel(true)}
          onMoveUp={() => move(editedNode, -1)}
          onMoveDown={() => move(editedNode, 1)}
        />
      )}
      {error && (
        <p role="status" className="mindmap-error">
          {error}
        </p>
      )}
    </div>
  );
}
