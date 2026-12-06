import Markdown from "react-markdown";
import type { ExtraProps } from "react-markdown";
import type { ComponentPropsWithoutRef } from "react";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { memo, createContext, useContext } from "react";

/** Change only the task marker, preserving all other Markdown and line endings. */
export function toggleMarkdownTask(
  text: string,
  offset: number,
  checked: boolean,
) {
  if (
    !Number.isInteger(offset) ||
    text[offset - 1] !== "[" ||
    !/[ xX]/.test(text[offset] || "") ||
    text[offset + 1] !== "]"
  )
    return text;
  return text.slice(0, offset) + (checked ? "x" : " ") + text.slice(offset + 1);
}

type TaskContextValue = {
  text: string;
  sourceOffset: number;
  onTaskToggle?: (offset: number, checked: boolean) => void;
};
const TaskContext = createContext<TaskContextValue>({
  text: "",
  sourceOffset: 0,
});

function TaskListItem({
  node,
  ...props
}: ComponentPropsWithoutRef<"li"> & ExtraProps) {
  const { text, sourceOffset } = useContext(TaskContext);
  const start = node?.position?.start.offset;
  // Parsed source positions exclude task-like text in prose and code fences.
  const marker =
    start !== undefined && props.className?.includes("task-list-item")
      ? /^[\t ]*(?:[-+*]|\d+[.)])[\t ]+\[([ xX])\](?=[\t \r\n]|$)/.exec(
          text.slice(start),
        )
      : null;
  const offset =
    marker && start !== undefined
      ? sourceOffset + start + marker[0].indexOf("[") + 1
      : undefined;
  return <li {...props} data-task-offset={offset} />;
}
function TaskCheckbox({
  node: _node,
  ...props
}: ComponentPropsWithoutRef<"input"> & ExtraProps) {
  const { onTaskToggle } = useContext(TaskContext);
  return (
    <input
      {...props}
      disabled={!onTaskToggle}
      aria-label={props.checked ? "완료한 할 일" : "미완료 할 일"}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onChange={(event) => {
        const marker = event.currentTarget
          .closest("li")
          ?.getAttribute("data-task-offset");
        if (marker != null)
          onTaskToggle?.(Number(marker), event.currentTarget.checked);
      }}
    />
  );
}

// Keep renderer identities stable so toggling a task preserves the actual
// checkbox DOM element, keyboard focus, and native double-click dispatch.
const markdownComponents = {
  li: TaskListItem,
  input: TaskCheckbox,
  a: ({
    node: _node,
    ...props
  }: ComponentPropsWithoutRef<"a"> & ExtraProps) => (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      title="새 탭에서 열기 · Cmd/Ctrl+클릭 지원"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    />
  ),
  img: ({
    node: _node,
    ...props
  }: ComponentPropsWithoutRef<"img"> & ExtraProps) => (
    <img {...props} loading="lazy" decoding="async" />
  ),
};

// Raw HTML is disabled. Links retain react-markdown's safe URL handling.
export const MarkdownText = memo(function MarkdownText({
  text,
  sourceOffset = 0,
  onTaskToggle,
}: Omit<TaskContextValue, "sourceOffset"> & { sourceOffset?: number }) {
  return (
    <TaskContext.Provider value={{ text, sourceOffset, onTaskToggle }}>
      <div className="markdown-body">
        <Markdown
          remarkPlugins={[remarkGfm, remarkBreaks]}
          skipHtml
          components={markdownComponents}
        >
          {text}
        </Markdown>
      </div>
    </TaskContext.Provider>
  );
});

export function MarkdownHelp() {
  return (
    <details className="markdown-help">
      <summary>Markdown 문법 안내</summary>
      <div>
        <code># 제목</code>
        <span>제목</span>
        <code>**굵게** · *기울임*</code>
        <span>강조</span>
        <code>- 항목</code>
        <span>목록</span>
        <code>- [ ] 할 일</code>
        <span>클릭해 완료·해제</span>
        <code>`코드`</code>
        <span>인라인 코드</span>
        <code>[이름](https://…)</code>
        <span>링크</span>
        <code>&gt; 메모</code>
        <span>인용</span>
      </div>
      <p>
        표·코드 블록도 지원해요. Tab / Shift+Tab: 들여쓰기·내어쓰기 · Enter:
        들여쓰기 유지 · ⌘/Ctrl + Enter로 완료
      </p>
    </details>
  );
}
