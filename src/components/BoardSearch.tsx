import {
  Search,
  X,
  ArrowUpRight,
  LockKeyhole,
  EyeOff,
  Check,
} from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { Doc, Item } from "../lib/board-types";
import { isItemEditable, isItemVisible, itemLayer } from "../lib/board-layers";
import {
  matchesBoardSearch,
  searchExcerpt,
  searchableItemText,
  searchType,
  SEARCH_TYPES,
  type SearchType,
} from "../lib/board-search";

export function BoardSearch({
  doc,
  query,
  types,
  onQueryChange,
  onTypesChange,
  onSelect,
  onClose,
}: {
  doc: Doc;
  query: string;
  types: SearchType[];
  onQueryChange: (query: string) => void;
  onTypesChange: (types: SearchType[]) => void;
  onSelect: (item: Item) => void;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [active, setActive] = useState<{ scope: string; id: string } | null>(
    null,
  );
  const counts = new Map<SearchType, number>();
  doc.nodes.forEach((item) => {
    const type = searchType(item);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  });
  const selectedTypes = types.filter((type) => counts.has(type));
  const results = doc.nodes.filter((item) =>
    matchesBoardSearch(item, query, selectedTypes),
  );
  const selectable = results.filter((item) => isItemVisible(doc, item));
  const scope = JSON.stringify([query, selectedTypes]);
  const activeId =
    active?.scope === scope && selectable.some((item) => item.id === active.id)
      ? active.id
      : null;
  const activeIndex = results.findIndex((item) => item.id === activeId);
  useLayoutEffect(() => {
    const container = list.current;
    const row = container?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!container || !row) return;
    const keepVisible = () => {
      const bounds = container.getBoundingClientRect();
      const rect = row.getBoundingClientRect();
      if (rect.top < bounds.top) container.scrollTop -= bounds.top - rect.top;
      else if (rect.bottom > bounds.bottom)
        container.scrollTop += rect.bottom - bounds.bottom;
    };
    keepVisible();
    // Fonts and viewport changes can move the active row after keyboard input.
    const observer = new ResizeObserver(keepVisible);
    observer.observe(container);
    observer.observe(row, { box: "border-box" });
    document.fonts?.addEventListener("loadingdone", keepVisible);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", keepVisible);
    };
  }, [activeId, scope, doc.nodes]);
  return (
    <section
      className="board-search canvas-overlay"
      aria-label="보드 검색"
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        const inResults =
          event.target instanceof Element &&
          !!event.target.closest(".board-search-result");
        if (
          (event.target === input.current || inResults) &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          !event.shiftKey
        ) {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const current = selectable.findIndex(
              (item) => item.id === activeId,
            );
            const index =
              current < 0
                ? event.key === "ArrowDown"
                  ? 0
                  : selectable.length - 1
                : Math.max(
                    0,
                    Math.min(
                      selectable.length - 1,
                      current + (event.key === "ArrowDown" ? 1 : -1),
                    ),
                  );
            const target = selectable[index];
            if (target) {
              setActive({ scope, id: target.id });
              if (inResults) input.current?.focus({ preventScroll: true });
            }
            return;
          }
          if (event.key === "Enter" && event.target === input.current) {
            event.preventDefault();
            const target =
              selectable.find((item) => item.id === activeId) ?? selectable[0];
            if (target) onSelect(target);
            return;
          }
        }
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key.toLowerCase() === "f"
        ) {
          event.preventDefault();
          input.current?.focus();
          input.current?.select();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <header>
        <strong>
          <Search size={16} /> 보드 검색
        </strong>
        <button aria-label="검색 닫기" onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="board-search-input">
        <Search size={16} aria-hidden="true" />
        <input
          ref={input}
          autoFocus
          type="search"
          aria-label="보드 내용 검색"
          aria-controls={listId}
          aria-activedescendant={
            activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
          }
          placeholder="이 보드의 내용 검색"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </div>
      <div className="board-search-filter" role="group" aria-label="검색 유형">
        <span className="board-search-filter-label">
          유형 <small>여러 개 선택</small>
        </span>
        <div className="board-search-type-buttons">
          <button
            type="button"
            aria-pressed={!selectedTypes.length}
            onClick={() => onTypesChange([])}
          >
            전체 <span>{doc.nodes.length}</span>
          </button>
          {(Object.keys(SEARCH_TYPES) as SearchType[])
            .filter((type) => counts.has(type))
            .map((type) => {
              const selected = selectedTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onTypesChange(
                      selected
                        ? selectedTypes.filter((entry) => entry !== type)
                        : [...selectedTypes, type],
                    )
                  }
                >
                  {selected && <Check size={12} aria-hidden="true" />}
                  {SEARCH_TYPES[type]} <span>{counts.get(type)}</span>
                </button>
              );
            })}
        </div>
      </div>
      <div className="board-search-summary">
        <span role="status">{results.length}개의 검색 결과</span>
        {(query || selectedTypes.length > 0) && (
          <button
            onClick={() => {
              onQueryChange("");
              onTypesChange([]);
            }}
          >
            초기화
          </button>
        )}
      </div>
      <div
        ref={list}
        id={listId}
        className="board-search-results"
        role="listbox"
        aria-label="검색 결과"
      >
        {results.map((item, index) => {
          const visible = isItemVisible(doc, item);
          const locked = !isItemEditable(doc, item);
          const name = SEARCH_TYPES[searchType(item)];
          return (
            <button
              key={item.id}
              id={`${listId}-${index}`}
              className="board-search-result"
              role="option"
              aria-selected={item.id === activeId}
              disabled={!visible}
              onFocus={() => setActive({ scope, id: item.id })}
              onClick={() => onSelect(item)}
            >
              <span className="board-search-result-meta">
                <span>{name}</span>
                <span>{itemLayer(doc, item).name}</span>
                {!visible ? (
                  <span>
                    <EyeOff size={12} /> 숨김
                  </span>
                ) : locked ? (
                  <span>
                    <LockKeyhole size={12} /> 잠김
                  </span>
                ) : null}
              </span>
              <span className="board-search-result-text">
                {searchExcerpt(searchableItemText(item), query) || `내용 없는 ${name}`}
              </span>
              {visible && (
                <ArrowUpRight
                  size={15}
                  className="board-search-result-arrow"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
        {!results.length && (
          <div className="board-search-empty">
            <Search size={28} />
            <strong>일치하는 항목이 없습니다</strong>
            <span>검색어나 유형 필터를 바꿔 보세요.</span>
          </div>
        )}
      </div>
      <p className="board-search-hint">↑/↓ 결과 이동 · Enter 선택 · Esc 닫기</p>
    </section>
  );
}
