import { useMemo, useRef, useState, type HTMLAttributes } from "react";
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Play,
  RotateCw,
  Shuffle,
  Square,
} from "lucide-react";
import { readFlashcardDeck } from "../lib/flashcard";
import {
  flashcardProgressKeys,
  readFlashcardProgress,
  shuffleFlashcards,
  writeFlashcardProgress,
} from "../lib/flashcard-progress";
import { MarkdownText } from "./MarkdownText";

export function Flashcard({
  text,
  progressKey,
}: {
  text: string;
  progressKey?: string;
}) {
  const { title, cards } = useMemo(() => readFlashcardDeck(text), [text]);
  const keys = useMemo(() => flashcardProgressKeys(cards), [cards]);
  const [known, setKnown] = useState(() =>
    readFlashcardProgress(progressKey, keys),
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [studying, setStudying] = useState(false);
  const [onlyUnknown, setOnlyUnknown] = useState(false);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [order, setOrder] = useState(() => cards.map((_, index) => index));
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const studyButton = useRef<HTMLButtonElement>(null);
  const visible = order.filter(
    (index) => !onlyUnknown || !known.has(keys[index]),
  );
  const position = Math.max(0, visible.indexOf(active));
  const current = visible[position];
  const card = current === undefined ? undefined : cards[current];
  const showingAnswer = reversed !== flipped;
  const memorized = current !== undefined && known.has(keys[current]);
  const knownCount = keys.filter((key) => known.has(key)).length;
  const resetSide = () => {
    setFlipped(false);
    root.current?.querySelector(".flashcard-body")?.scrollTo(0, 0);
  };
  const move = (next: number) => {
    const target = visible[Math.max(0, Math.min(visible.length - 1, next))];
    if (target === undefined || target === current) return;
    setActive(target);
    resetSide();
  };
  const stopStudying = () => {
    setStudying(false);
    studyButton.current?.focus();
  };
  const toggleKnown = () => {
    if (!card) return;
    const next = new Set(known);
    if (memorized) next.delete(keys[current]);
    else next.add(keys[current]);
    setKnown(next);
    setSaveFailed(!writeFlashcardProgress(progressKey, next));
    if (onlyUnknown && !memorized) {
      root.current?.focus({ preventScroll: true });
      const remaining = visible.filter((index) => index !== current);
      setActive(remaining[Math.min(position, remaining.length - 1)] ?? 0);
      resetSide();
    }
  };
  const actionEvents: HTMLAttributes<HTMLDivElement> = {
    onPointerDown: (event) => event.stopPropagation(),
    onDoubleClick: (event) => event.stopPropagation(),
    onKeyDown: (event) => {
      if (
        [
          " ",
          "Enter",
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
        ].includes(event.key)
      )
        event.stopPropagation();
    },
    onClick: (event) => event.stopPropagation(),
  };
  return (
    <div
      ref={root}
      className="flashcard"
      role="group"
      aria-label={title || "암기카드"}
      tabIndex={studying ? 0 : -1}
      data-side={showingAnswer ? "answer" : "question"}
      data-index={current ?? -1}
      data-reversed={reversed}
      data-studying={studying}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setStudying(false);
      }}
      onPointerDown={(event) => {
        if (studying) event.stopPropagation();
      }}
      onDoubleClick={(event) => {
        if (studying) event.stopPropagation();
      }}
      onKeyDownCapture={(event) => {
        if (
          !studying ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229 ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey
        )
          return;
        if (
          (event.target as Element).closest(
            'input,textarea,select,[contenteditable="true"]',
          )
        )
          return;
        const key = event.code === "Space" ? " " : event.key;
        if (
          ![
            " ",
            "Enter",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Escape",
          ].includes(key)
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        if (key === "Escape") stopStudying();
        else if (key === "Enter") {
          if (!event.repeat) toggleKnown();
        } else if (key === " ") {
          if (!event.repeat && card) setFlipped((value) => !value);
        } else
          move(position + (["ArrowLeft", "ArrowUp"].includes(key) ? -1 : 1));
      }}
      onKeyDown={(event) => {
        if (studying) event.stopPropagation();
      }}
    >
      <div className="flashcard-heading">
        <span className="flashcard-title" title={title || "암기카드"}>
          {title || "암기카드"}
        </span>
        <div className="flashcard-actions" {...actionEvents}>
          <button
            type="button"
            aria-label="질문과 답 반전"
            aria-pressed={reversed}
            title="질답 반전"
            onClick={() => {
              setReversed((value) => !value);
              resetSide();
            }}
          >
            <ArrowLeftRight size={14} />
          </button>
          {studying && (
            <>
              <button
                type="button"
                aria-label="카드 섞기"
                title={shuffleEnabled ? "셔플 끄기" : "셔플 켜기"}
                aria-pressed={shuffleEnabled}
                disabled={!shuffleEnabled && visible.length < 2}
                onClick={() => {
                  const enabled = !shuffleEnabled;
                  const natural = cards.map((_, index) => index);
                  const nextOrder = enabled
                    ? shuffleFlashcards(natural)
                    : natural;
                  setShuffleEnabled(enabled);
                  setOrder(nextOrder);
                  if (enabled) {
                    setActive(
                      nextOrder.find(
                        (index) => !onlyUnknown || !known.has(keys[index]),
                      ) ?? 0,
                    );
                  }
                  resetSide();
                }}
              >
                <Shuffle size={14} />
              </button>
              <button
                type="button"
                aria-label="미암기만 보기"
                title="미암기만 보기"
                aria-pressed={onlyUnknown}
                onClick={() => {
                  setOnlyUnknown((value) => !value);
                  resetSide();
                }}
              >
                <Filter size={14} />
              </button>
            </>
          )}
          <button
            ref={studyButton}
            type="button"
            aria-label={studying ? "학습 종료" : "학습 시작"}
            title={studying ? "학습 종료" : "학습 시작"}
            aria-pressed={studying}
            onClick={() => {
              if (studying) stopStudying();
              else {
                setStudying(true);
                root.current?.focus({ preventScroll: true });
              }
            }}
          >
            {studying ? <Square size={13} /> : <Play size={14} />}
          </button>
        </div>
      </div>
      <div
        className="flashcard-body"
        aria-live="polite"
        onPointerDown={(event) => {
          if (
            event.currentTarget.scrollHeight >
            event.currentTarget.clientHeight + 1
          )
            event.stopPropagation();
        }}
      >
        {card ? (
          <MarkdownText
            text={
              (showingAnswer ? card.answer : card.question) ||
              (showingAnswer ? "답을 입력하세요" : "질문을 입력하세요")
            }
          />
        ) : (
          <div className="flashcard-complete">
            <strong>모두 외웠어요!</strong>
            <p>미암기만 보기를 끄면 전체 카드를 볼 수 있어요.</p>
          </div>
        )}
      </div>
      <div className="flashcard-footer">
        {studying && (
          <span
            className="flashcard-known-count"
            aria-label="암기 진행"
            aria-live="polite"
          >
            암기 {knownCount}/{cards.length}
          </span>
        )}
        <div
          className="flashcard-actions flashcard-learning-actions"
          {...actionEvents}
        >
          <button
            type="button"
            aria-label="이전 카드"
            title="이전 카드"
            disabled={!card || position === 0}
            onClick={() => move(position - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label={showingAnswer ? "질문 보기" : "답 보기"}
            title={showingAnswer ? "질문 보기" : "답 보기"}
            aria-pressed={flipped}
            disabled={!card}
            onClick={() => setFlipped((value) => !value)}
          >
            <RotateCw size={14} />
          </button>
          {studying && (
            <button
              type="button"
              aria-label="암기했어요"
              title="암기 체크"
              disabled={!card}
              aria-pressed={memorized}
              onClick={toggleKnown}
            >
              <CheckCircle2 size={15} />
            </button>
          )}
          <button
            type="button"
            aria-label="다음 카드"
            title="다음 카드"
            disabled={!card || position === visible.length - 1}
            onClick={() => move(position + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <span
          className="flashcard-position"
          aria-label="카드 순서"
          aria-live="polite"
        >
          {card ? position + 1 : 0} / {visible.length}
        </span>
      </div>
      {saveFailed && (
        <div className="flashcard-save-error" role="status">
          암기 상태를 저장하지 못했어요. 이번 학습에서는 유지돼요.
        </div>
      )}
    </div>
  );
}
