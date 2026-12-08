import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Group,
  Pencil,
  Plus,
  Scan,
  Trash2,
  X,
} from "lucide-react";
import type { BoardBookmark, BookmarkTarget, Doc } from "../lib/board-types";
import {
  bookmarkItems,
  BOOKMARK_LIMIT,
  BOOKMARK_TITLE_LIMIT,
} from "../lib/board-bookmarks";
import { isItemVisible } from "../lib/board-layers";

function BookmarkRow({
  bookmark,
  doc,
  onJump,
  onRename,
  onDelete,
  readOnly = false,
}: {
  bookmark: BoardBookmark;
  doc: Doc;
  onJump: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  readOnly?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(bookmark.title);
  const rename = useRef<HTMLButtonElement>(null);
  const members = bookmarkItems(doc, bookmark.target);
  const visible = members.some((item) => isItemVisible(doc, item));
  const unavailable = !members.length
    ? bookmark.target.type === "group"
      ? "그룹이 해제되었거나 삭제됐어요"
      : bookmark.target.type === "selection"
        ? "선택한 항목이 모두 삭제됐어요"
        : "항목이 삭제됐어요"
    : "레이어가 숨겨져 있어요";
  const finish = () => {
    setEditing(false);
    requestAnimationFrame(() => rename.current?.focus());
  };
  return (
    <li className="bookmark-row">
      {editing ? (
        <form
          className="bookmark-rename"
          onSubmit={(event) => {
            event.preventDefault();
            const title = draft.trim();
            if (title && title !== bookmark.title) onRename(title);
            finish();
          }}
        >
          <input
            aria-label="북마크 이름"
            autoFocus
            maxLength={BOOKMARK_TITLE_LIMIT}
            value={draft}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                finish();
              }
            }}
          />
          <button type="submit" aria-label="북마크 이름 저장" title="이름 저장">
            <Check size={16} />
          </button>
          <button
            type="button"
            aria-label="북마크 이름 변경 취소"
            title="취소"
            onClick={finish}
          >
            <X size={16} />
          </button>
        </form>
      ) : (
        <>
          <button
            className="bookmark-destination"
            disabled={!visible}
            aria-label={`${bookmark.title} 북마크로 이동`}
            onClick={onJump}
          >
            {bookmark.target.type === "selection" ? (
              <Scan size={17} />
            ) : bookmark.target.type === "group" ? (
              <Group size={17} />
            ) : (
              <Bookmark size={17} />
            )}
            <span>
              <strong>{bookmark.title}</strong>
              <small>
                {visible
                  ? bookmark.target.type === "group"
                    ? `그룹 · ${members.length}개 항목`
                    : bookmark.target.type === "selection"
                      ? `선택 · ${members.length < bookmark.target.itemIds.length ? `${members.length}/${bookmark.target.itemIds.length}` : members.length}개 항목`
                      : "항목으로 이동"
                  : unavailable}
              </small>
            </span>
            {visible && <ArrowUpRight size={14} />}
          </button>
          {!readOnly && (
            <>
              <button
                ref={rename}
                className="bookmark-action"
                aria-label={`${bookmark.title} 북마크 이름 변경`}
                title="이름 변경"
                onClick={() => {
                  setDraft(bookmark.title);
                  setEditing(true);
                }}
              >
                <Pencil size={15} />
              </button>
              <button
                className="bookmark-action bookmark-delete"
                aria-label={`${bookmark.title} 북마크 삭제`}
                title="북마크 삭제"
                onClick={onDelete}
              >
                <Trash2 size={15} />
              </button>
            </>
          )}
        </>
      )}
    </li>
  );
}

export function BookmarksPanel({
  doc,
  target,
  selectedBookmarked,
  onToggle,
  onJump,
  onRename,
  onDelete,
  onClose,
  readOnly = false,
}: {
  doc: Doc;
  target: BookmarkTarget | null;
  selectedBookmarked: boolean;
  onToggle: () => void;
  onJump: (bookmark: BoardBookmark) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  readOnly?: boolean;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
  }, []);
  const bookmarks = doc.bookmarks ?? [];
  return (
    <section
      id="board-bookmarks-panel"
      className="bookmarks-panel canvas-overlay"
      aria-label="보드 북마크"
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
        if ([" ", "Enter"].includes(event.key)) event.stopPropagation();
        if (
          !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.nativeEvent.isComposing ||
          (event.target instanceof Element &&
            event.target.closest("input,textarea,select,[contenteditable]"))
        )
          return;
        const destinations = [
          ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
            ".bookmark-destination:not(:disabled)",
          ),
        ];
        if (!destinations.length) return;
        event.preventDefault();
        event.stopPropagation();
        const current = destinations.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? destinations.length - 1
              : current < 0
                ? event.key === "ArrowDown"
                  ? 0
                  : destinations.length - 1
                : (current +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    destinations.length) %
                  destinations.length;
        // This key actually moves focus, unlike a board shortcut.
        event.currentTarget.ownerDocument.documentElement.setAttribute(
          "data-input-modality",
          "keyboard",
        );
        destinations[next].focus({ preventScroll: true });
        destinations[next].scrollIntoView({ block: "nearest" });
      }}
    >
      <header>
        <strong>
          <Bookmark size={17} />
          북마크 <span>{bookmarks.length}</span>
        </strong>
        <button
          ref={close}
          className="icon-button"
          aria-label="북마크 닫기"
          title="닫기"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </header>
      {!readOnly && (
        <>
          <p className="bookmarks-description">
            항목, 그룹 또는 여러 항목의 선택을 저장하세요.
          </p>
          <button
            className="secondary-button bookmark-selection"
            disabled={
              !target ||
              (!selectedBookmarked && bookmarks.length >= BOOKMARK_LIMIT)
            }
            aria-pressed={selectedBookmarked}
            onClick={onToggle}
          >
            {selectedBookmarked ? <Check size={16} /> : <Plus size={16} />}
            {selectedBookmarked
              ? "선택 대상 북마크 해제"
              : target?.type === "group"
                ? "선택 그룹 북마크"
                : target?.type === "selection"
                  ? `선택 ${target.itemIds.length}개 북마크`
                  : "선택 항목 북마크"}
          </button>
          {!target && (
            <p className="bookmarks-hint">
              보드에서 하나 이상의 항목을 선택해 추가하세요.
            </p>
          )}
        </>
      )}
      {bookmarks.length ? (
        <ul className="bookmarks-list">
          {bookmarks.map((bookmark) => (
            <BookmarkRow
              key={bookmark.id}
              bookmark={bookmark}
              readOnly={readOnly}
              doc={doc}
              onJump={() => onJump(bookmark)}
              onRename={(title) => onRename(bookmark.id, title)}
              onDelete={() => onDelete(bookmark.id)}
            />
          ))}
        </ul>
      ) : (
        <div className="bookmarks-empty">
          <Bookmark size={28} strokeWidth={1.5} />
          <strong>
            {readOnly
              ? "저장된 북마크가 없어요"
              : "자주 찾는 곳을 북마크하세요"}
          </strong>
          {!readOnly && (
            <p>항목 속성창이나 선택 메뉴의 북마크 버튼으로 추가할 수 있어요.</p>
          )}
        </div>
      )}
      {!readOnly && (
        <p className="bookmarks-hint">
          항목을 옮겨도 북마크는 함께 따라갑니다.
          {bookmarks.length >= BOOKMARK_LIMIT &&
            ` 북마크는 최대 ${BOOKMARK_LIMIT}개까지 저장할 수 있어요.`}
        </p>
      )}
    </section>
  );
}
