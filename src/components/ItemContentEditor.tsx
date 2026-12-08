import { CalendarItem } from "./CalendarItem";
import { TodoList } from "./TodoList";
import {
  readFlashcardDeck,
  readFlashcards,
  writeFlashcards,
} from "../lib/flashcard";
import { FlashcardSheet } from "./FlashcardSheet";
import { Flashcard } from "./Flashcard";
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
  const isFlashcard = item.type === "flashcard";
  const isCalendar = item.type === "calendar";
  const [text, setText] = useState(item.text);
  const [title, setTitle] = useState(() => readFlashcardDeck(item.text).title);
  const [cards, setCards] = useState(() => readFlashcards(item.text));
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
    if (view === "edit")
      (textarea.current ?? dialog.current?.querySelector("textarea"))?.focus();
  }, [view, html === undefined]);
  const apply = () =>
    onApply(
      isFlashcard ? writeFlashcards(cards, title) : text,
      isFlashcard || isCalendar ? undefined : html,
    );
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
        className={`item-content-dialog${isFlashcard ? " flashcard-editor-dialog" : ""}${isCalendar ? " calendar-editor-dialog" : ""}`}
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
                'button:not(:disabled),input,textarea,a[href],[contenteditable="true"],summary',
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
            <h2>
              {isCalendar
                ? "캘린더 편집"
                : isFlashcard
                  ? "암기카드 편집"
                  : "내용 편집"}
            </h2>
            <p>
              {isCalendar
                ? "날짜를 골라 스티커와 하루 기록을 남겨 보세요"
                : isFlashcard
                  ? "질문과 답을 한 행씩 입력해 카드 묶음을 만드세요"
                  : item.type === "icon"
                    ? "그림 설명"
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
        {isFlashcard && (
          <label className="flashcard-title-field">
            <span>제목</span>
            <input
              aria-label="암기카드 제목"
              value={title}
              maxLength={120}
              placeholder="암기카드"
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
        )}
        <div className="item-content-panes">
          <section className="item-content-write" aria-label="내용 입력">
            <div className="item-content-pane-heading">
              <span>
                {isFlashcard
                  ? "질문과 답 · Markdown 지원"
                  : html !== undefined
                    ? "서식 편집"
                    : "Markdown 원문"}
              </span>
              {html !== undefined && (
                <button onClick={() => setHtml(undefined)}>
                  Markdown으로 전환
                </button>
              )}
            </div>
            {isFlashcard ? (
              <FlashcardSheet cards={cards} onChange={setCards} />
            ) : isCalendar ? (
              <CalendarItem
                text={text}
                fontSize={fontSize}
                onChange={setText}
                draft
              />
            ) : html !== undefined ? (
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
              {isFlashcard ? (
                <Flashcard
                  key={writeFlashcards(cards, title)}
                  text={writeFlashcards(cards, title)}
                />
              ) : item.type === "todo" ? (
                <TodoList text={text} />
              ) : html !== undefined ? (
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
          {!isCalendar && html === undefined ? <MarkdownHelp /> : <span />}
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
