import type { KeyboardEvent, ClipboardEvent } from "react";
import { useId, useRef, useState, useMemo } from "react";
import {
  BookOpen,
  ChevronDown,
  Search,
  ArrowUpRight,
  Sigma,
} from "lucide-react";
import {
  CONSTANT_ENTRIES,
  FUNCTION_ENTRIES,
  UNIT_CATEGORIES,
  UNIT_ENTRIES,
  getSuggestions,
} from "../lib/math-catalog";
import type { MathEntry } from "../lib/math-catalog";

type Props = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label?: string;
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onFocus?: () => void;
  maxLength?: number;
  context?: MathEntry[];
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste?: (event: ClipboardEvent<HTMLInputElement>) => void;
};
export function FormulaInput({
  value,
  onChange,
  id,
  label = "수식 또는 함수",
  className = "formula-input",
  placeholder = "예: sin(x), sqrt(144), 2 inch to cm",
  autoFocus,
  onFocus,
  maxLength,
  context,
  onKeyDown,
  onPaste,
}: Props) {
  const ref = useRef<HTMLInputElement>(null),
    listId = useId();
  const [caret, setCaret] = useState(value.length),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    [composing, setComposing] = useState(false);
  const { entries, start, end } = useMemo(
    () => getSuggestions(value, caret, context),
    [value, caret, context],
  );
  const visible = open && !composing && entries.length > 0;
  const apply = (entry: MathEntry) => {
    const hasParenthesis = /^\s*\(/.test(value.slice(end));
    const insertion =
      entry.key + (entry.kind === "function" && !hasParenthesis ? "()" : "");
    const next = value.slice(0, start) + insertion + value.slice(end);
    const position =
      start +
      insertion.length -
      (entry.kind === "function" && !hasParenthesis ? 1 : 0);
    onChange(next);
    setCaret(position);
    setOpen(false);
    setActive(0);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(position, position);
    });
  };
  return (
    <div className="formula-input-wrap">
      <input
        ref={ref}
        id={id}
        className={className}
        value={value}
        maxLength={maxLength}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={
          visible
            ? `${listId}-${Math.min(active, entries.length - 1)}`
            : undefined
        }
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onPaste={onPaste}
        onChange={(e) => {
          onChange(e.target.value);
          setCaret(e.target.selectionStart ?? e.target.value.length);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => {
          onFocus?.();
          setCaret(ref.current?.selectionStart ?? value.length);
        }}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          setCaret(e.currentTarget.selectionStart ?? value.length);
          setActive(0);
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" && visible) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            return;
          }
          if (visible && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setActive(
              (i) =>
                (i + (e.key === "ArrowDown" ? 1 : -1) + entries.length) %
                entries.length,
            );
            return;
          }
          if (
            visible &&
            (e.key === "Enter" || e.key === "Tab") &&
            !e.ctrlKey &&
            !e.metaKey
          ) {
            e.preventDefault();
            apply(entries[Math.min(active, entries.length - 1)]);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.code === "Space") {
            e.preventDefault();
            setOpen(true);
            return;
          }
          onKeyDown?.(e);
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            setOpen(false);
            requestAnimationFrame(() =>
              setCaret(ref.current?.selectionStart ?? value.length),
            );
          }
        }}
      />
      {visible && (
        <div
          className="formula-suggestions"
          id={listId}
          role="listbox"
          aria-label="수식 자동완성"
        >
          <div className="suggestion-caption">
            <Sigma size={11} />
            입력 가능한 키워드<span>{entries.length}개 제안</span>
          </div>
          {entries.map((entry, index) => (
            <button
              key={entry.kind + entry.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={Math.min(active, entries.length - 1) === index}
              className={
                Math.min(active, entries.length - 1) === index ? "active" : ""
              }
              onPointerDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => apply(entry)}
            >
              <code>
                {entry.key}
                {entry.kind === "function" ? "(…)" : ""}
              </code>
              <span>
                {entry.label}
                <small>
                  {entry.kind === "unit" ? entry.category : entry.detail}
                </small>
              </span>
              <span className="suggestion-type">
                {entry.kind === "unit"
                  ? "단위"
                  : entry.kind === "function"
                    ? "함수"
                    : entry.kind === "constant"
                      ? "상수"
                      : entry.kind === "variable"
                        ? "변수"
                        : "변환"}
              </span>
            </button>
          ))}
          <div className="suggestion-help">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> 이동
            </span>
            <span>
              <kbd>Tab</kbd> / <kbd>Enter</kbd> 적용
            </span>
            <span>
              <kbd>Esc</kbd> 닫기
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function MathReference({ onUse }: { onUse: (example: string) => void }) {
  const [expanded, setExpanded] = useState(true),
    [tab, setTab] = useState<"units" | "functions" | "syntax">("units"),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState("전체");
  const entries =
    tab === "units" ? UNIT_ENTRIES : [...FUNCTION_ENTRIES, ...CONSTANT_ENTRIES];
  const matches = entries.filter(
    (e) =>
      (tab !== "units" || category === "전체" || category === e.category) &&
      `${e.key} ${e.label} ${e.category} ${e.detail}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <div className="math-reference">
      <button
        className="reference-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <BookOpen size={15} />
        <span>
          함수·단위 참고서<small>무엇을 입력할 수 있을까요?</small>
        </span>
        <ChevronDown size={15} className={expanded ? "rotated" : ""} />
      </button>
      {expanded && (
        <div className="reference-body">
          <div
            className="reference-tabs"
            role="tablist"
            aria-label="수식 참고서"
          >
            {(
              [
                ["units", "단위 변환"],
                ["functions", "함수·상수"],
                ["syntax", "입력 문법"],
              ] as const
            ).map(([key, title]) => (
              <button
                role="tab"
                aria-selected={tab === key}
                key={key}
                onClick={() => {
                  setTab(key);
                  setSearch("");
                }}
              >
                {title}
              </button>
            ))}
          </div>
          {tab !== "syntax" ? (
            <>
              <div className="reference-search-row">
                <div className="search-box">
                  <Search size={13} />
                  <input
                    aria-label="수식 참고서 검색"
                    placeholder={
                      tab === "units"
                        ? "단위 검색 · 섭씨, 압력, cm…"
                        : "함수 검색 · 루트, 평균, sin…"
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                {tab === "units" && (
                  <select
                    aria-label="단위 종류"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="전체">전체 종류</option>
                    {UNIT_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="reference-count">
                {matches.length}개 {tab === "units" ? "단위·별칭" : "함수·상수"}
                <span>클릭하면 예시를 입력합니다</span>
              </div>
              <div
                className="reference-list"
                role="list"
                aria-label={tab === "units" ? "지원 단위" : "함수와 상수"}
              >
                {matches.length ? (
                  matches.map((e) => (
                    <button
                      role="listitem"
                      key={e.key}
                      title={`${e.example} 입력`}
                      onClick={() => onUse(e.example)}
                    >
                      <code>
                        {e.key}
                        {e.kind === "function" ? "(…)" : ""}
                      </code>
                      <span>
                        <strong>{e.label}</strong>
                        <small>{e.example}</small>
                      </span>
                      <ArrowUpRight size={12} />
                    </button>
                  ))
                ) : (
                  <p className="reference-empty">
                    검색 결과가 없습니다. 다른 키워드를 입력해 보세요.
                  </p>
                )}
              </div>
              {tab === "units" && (
                <p className="reference-note">
                  길이·온도·압력·전기·데이터 등 같은 차원의 단위끼리 변환할 수
                  있어요. 단위는 대소문자를 구분합니다. <code>m</code>은 미터,{" "}
                  <code>min</code>은 분이에요. SI 접두어(<code>k</code>,{" "}
                  <code>M</code>, <code>m</code>, <code>u</code>)와 복합 단위도
                  지원합니다.
                </p>
              )}
            </>
          ) : (
            <div className="syntax-reference">
              {[
                ["단위 변환", "2 inch to cm", "값 + 단위 + to + 목표 단위"],
                [
                  "온도 변환",
                  "0 degC to degF",
                  "섭씨 degC · 화씨 degF · 켈빈 K",
                ],
                [
                  "복합 단위",
                  "100 km/h to m/s",
                  "/ 나누기 · * 곱하기 · ^ 거듭제곱",
                ],
                [
                  "함수 그래프",
                  "sin(x) + cos(2*x)",
                  "x를 변수로 사용 · x 범위 −6~6",
                ],
                ["각도", "sin(45 deg)", "삼각함수의 기본 단위는 라디안"],
                ["행렬", "det([1, 2; 3, 4])", ", 열 구분 · ; 행 구분"],
                [
                  "기호 미분",
                  'derivative("x^2", "x")',
                  "기호로 표현한 식은 따옴표로 감싸기",
                ],
              ].map(([title, example, detail]) => (
                <button key={title} onClick={() => onUse(example)}>
                  <strong>{title}</strong>
                  <code>{example}</code>
                  <span>{detail}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
