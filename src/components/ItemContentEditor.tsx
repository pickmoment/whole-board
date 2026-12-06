import { TextareaEditor } from "./TextareaEditor";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { Item } from "../lib/board-types";
import { MarkdownText, MarkdownHelp } from "./MarkdownText";
import { RichText, RichTextEditor } from "./RichText";

/** Draft locally; one explicit apply creates one undoable board edit. */
export function ItemContentEditor({
  item,
  fontFamily,
  fontSize,
  lineHeight,
  onApply,
  onClose,
}: {
  item: Item;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  onApply: (text: string, richText: string | undefined) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(item.text);
  const [html, setHtml] = useState(item.richText);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  }>();
  useLayoutEffect(() => {
    const visible = window.visualViewport;
    const update = () =>
      setViewport({
        top: visible?.offsetTop ?? 0,
        left: visible?.offsetLeft ?? 0,
        width: visible?.width ?? document.documentElement.clientWidth,
        height: visible?.height ?? document.documentElement.clientHeight,
      });
    update();
    visible?.addEventListener("resize", update);
    visible?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      visible?.removeEventListener("resize", update);
      visible?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useLayoutEffect(() => {
    if (view === "edit") textarea.current?.focus();
  }, [view, html === undefined]);
  const apply = () => onApply(text, html);
  return (
    <div
      className="modal-backdrop item-content-backdrop"
      style={
        viewport ? { ...viewport, bottom: "auto", right: "auto" } : undefined
      }
      onClick={onClose}
    >
      <div
        ref={dialog}
        className="item-content-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="항목 내용 편집"
        data-mobile-view={view}
        onClick={(event) => event.stopPropagation()}
        onKeyDownCapture={(event) => {
          if (
            event.key === "Tab" &&
            !(event.target instanceof HTMLTextAreaElement) &&
            !(event.target as HTMLElement).closest('[contenteditable="true"]')
          ) {
            const focusable = [
              ...dialog.current!.querySelectorAll<HTMLElement>(
                'button:not(:disabled),textarea,a[href],[contenteditable="true"],summary',
              ),
            ].filter((el) => el.getClientRects().length > 0);
            const first = focusable[0],
              last = focusable.at(-1);
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          } else if (
            event.key === "Enter" &&
            (event.metaKey || event.ctrlKey)
          ) {
            event.preventDefault();
            apply();
          }
        }}
      >
        <div className="panel-header">
          <div>
            <h2>내용 편집</h2>
            <p>
              {item.type === "icon"
                ? "에셋 캡션"
                : html !== undefined
                  ? "서식 있는 텍스트"
                  : "Markdown을 사용할 수 있어요"}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="내용 편집 닫기"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div
          className="item-content-tabs"
          role="tablist"
          aria-label="내용 편집 보기"
        >
          <button
            role="tab"
            aria-selected={view === "edit"}
            onClick={() => setView("edit")}
          >
            편집
          </button>
          <button
            role="tab"
            aria-selected={view === "preview"}
            onClick={() => setView("preview")}
          >
            미리보기
          </button>
        </div>
        <div className="item-content-panes">
          <section className="item-content-write" aria-label="내용 입력">
            <div className="item-content-pane-heading">
              <span>{html !== undefined ? "서식 편집" : "Markdown 원문"}</span>
              {html !== undefined && (
                <button onClick={() => setHtml(undefined)}>
                  Markdown으로 전환
                </button>
              )}
            </div>
            {html !== undefined ? (
              <RichTextEditor
                html={html}
                onStart={() => {}}
                commitOnBlur={false}
                onCancel={onClose}
                onChange={(nextHtml, nextText) => {
                  setHtml(nextHtml);
                  setText(nextText);
                }}
                onCommit={(nextHtml, nextText) => onApply(nextText, nextHtml)}
              />
            ) : (
              <TextareaEditor
                ref={textarea}
                aria-label="항목 내용"
                spellCheck={false}
                value={text}
                onValueChange={setText}
                placeholder="내용을 입력하세요"
              />
            )}
          </section>
          <section className="item-content-preview" aria-label="내용 미리보기">
            <div className="item-content-pane-heading">미리보기</div>
            <div
              className="item-content-rendered"
              style={{
                fontFamily,
                fontSize,
                lineHeight,
                textAlign: item.textAlign ?? "left",
              }}
            >
              {html !== undefined ? (
                <RichText html={html} />
              ) : text ? (
                <MarkdownText text={text} />
              ) : (
                <p className="item-content-empty">
                  입력한 내용이 여기에 표시됩니다.
                </p>
              )}
            </div>
          </section>
        </div>
        <div className="item-content-footer">
          {html === undefined ? <MarkdownHelp /> : <span />}
          <div>
            <button className="secondary-button" onClick={onClose}>
              취소
            </button>
            <button
              className="primary-button"
              title="적용 (⌘/Ctrl+Enter)"
              onClick={apply}
            >
              <Check size={16} />
              적용
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
