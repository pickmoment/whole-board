import { highlightRichLinks } from "../lib/highlight-rich-links";
import { memo, useLayoutEffect, useRef, useMemo } from "react";
import { Bold, Italic, Underline, Check } from "lucide-react";
import { richHtmlToMarkdown, sanitizeRichHtml } from "../lib/rich-text";
export const RichText = memo(function RichText({ html }: { html: string }) {
  const linkedHtml = useMemo(
    () => highlightRichLinks(sanitizeRichHtml(html)),
    [html],
  );
  return (
    <div
      className="rich-text-content"
      dangerouslySetInnerHTML={{ __html: linkedHtml }}
      onPointerDown={(e) => {
        if ((e.target as Element).closest("a")) e.stopPropagation();
      }}
      onDoubleClick={(e) => {
        if ((e.target as Element).closest("a")) e.stopPropagation();
      }}
      onClick={(e) => {
        const link = (e.target as Element).closest("a");
        if (link) e.stopPropagation();
      }}
    />
  );
});
export function RichTextEditor({
  html,
  onStart,
  onCommit,
  onChange,
  onCancel,
  commitOnBlur = true,
}: {
  html: string;
  onStart: () => void;
  onCommit: (html: string, text: string) => void;
  onChange?: (html: string, text: string) => void;
  onCancel?: () => void;
  commitOnBlur?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    done = useRef(false),
    started = useRef(false),
    initial = useRef(html),
    start = useRef(onStart),
    finish = useRef(onCommit);
  finish.current = onCommit;
  useLayoutEffect(() => {
    const el = ref.current!;
    el.innerHTML = sanitizeRichHtml(initial.current);
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    if (!started.current) {
      started.current = true;
      start.current();
    }
  }, []);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const safe = sanitizeRichHtml(ref.current?.innerHTML || "");
    finish.current(safe, richHtmlToMarkdown(safe));
  };
  return (
    <div
      className="rich-editor-wrap"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div className="rich-editor-tools">
        {[
          ["bold", "굵게", Bold],
          ["italic", "기울임", Italic],
          ["underline", "밑줄", Underline],
        ].map(([command, label, Icon]) => {
          const I = Icon as typeof Bold;
          return (
            <button
              key={command as string}
              aria-label={label as string}
              title={label as string}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand(command as string)}
            >
              <I size={14} />
            </button>
          );
        })}
        <button
          aria-label="서식 편집 완료"
          title="편집 완료 (⌘/Ctrl+Enter)"
          onPointerDown={(e) => e.preventDefault()}
          onClick={commit}
        >
          <Check size={14} />
        </button>
      </div>
      <div
        ref={ref}
        className="rich-text-content rich-text-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="서식 있는 텍스트 편집"
        onBlur={commitOnBlur ? commit : undefined}
        onInput={() => {
          if (!onChange) return;
          const safe = sanitizeRichHtml(ref.current?.innerHTML || "");
          onChange?.(safe, richHtmlToMarkdown(safe));
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            document.execCommand(e.shiftKey ? "outdent" : "indent");
            return;
          }
          if (
            e.key === "Escape" ||
            (e.key === "Enter" && (e.metaKey || e.ctrlKey))
          ) {
            e.preventDefault();
            if (e.key === "Escape" && onCancel) onCancel();
            else commit();
          }
        }}
        onPaste={(e) => {
          e.stopPropagation();
          const html = e.clipboardData.getData("text/html"),
            text = e.clipboardData.getData("text/plain");
          e.preventDefault();
          document.execCommand(
            "insertHTML",
            false,
            html
              ? sanitizeRichHtml(html)
              : text
                  .split("\n")
                  .map((line) => {
                    const span = document.createElement("span");
                    span.textContent = line;
                    return span.innerHTML;
                  })
                  .join("<br>"),
          );
        }}
      />
    </div>
  );
}
