import { useLayoutEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { parseChartSheet } from "../lib/chart";
import {
  MAX_FLASHCARDS,
  pasteFlashcardCells,
  type FlashcardEntry,
} from "../lib/flashcard";

export function FlashcardSheet({
  cards,
  onChange,
}: {
  cards: FlashcardEntry[];
  onChange: (cards: FlashcardEntry[]) => void;
}) {
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const focusCell = (index: number) => {
    const input =
      root.current?.querySelectorAll<HTMLTextAreaElement>("textarea")[index];
    input?.focus();
    input?.select();
  };
  useLayoutEffect(() => {
    if (pendingFocus.current !== null) {
      focusCell(pendingFocus.current);
      pendingFocus.current = null;
    }
  }, [cards.length]);
  useLayoutEffect(() => focusCell(0), []);
  const add = () => {
    if (cards.length >= MAX_FLASHCARDS) return;
    pendingFocus.current = cards.length * 2;
    onChange([...cards, { question: "", answer: "" }]);
  };
  return (
    <div className="flashcard-sheet" ref={root}>
      <p className="flashcard-sheet-hint">
        한 행이 한 카드입니다. 두 열을 복사해 붙여넣으세요. Tab: 다음 칸 ·
        Enter: 아래 칸 · Shift+Enter: 줄바꿈
      </p>
      <div className="flashcard-sheet-scroll">
        <table aria-label="암기카드 질문과 답">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">앞면 · 질문</th>
              <th scope="col">뒷면 · 답</th>
              <th scope="col" aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {cards.map((card, row) => (
              <tr key={row}>
                <th scope="row">{row + 1}</th>
                {(["question", "answer"] as const).map((field, column) => (
                  <td key={field}>
                    <textarea
                      aria-label={`${row + 1}행 ${column === 0 ? "질문" : "답"}`}
                      value={card[field]}
                      rows={Math.max(
                        2,
                        Math.min(6, card[field].split("\n").length),
                      )}
                      placeholder={
                        column === 0 ? "질문을 입력하세요" : "답을 입력하세요"
                      }
                      onChange={(event) => {
                        setError("");
                        onChange(
                          cards.map((entry, index) =>
                            index === row
                              ? { ...entry, [field]: event.target.value }
                              : entry,
                          ),
                        );
                      }}
                      onPaste={(event) => {
                        const source =
                          event.clipboardData.getData("text/plain");
                        if (!source.includes("\t")) return;
                        event.preventDefault();
                        try {
                          onChange(
                            pasteFlashcardCells(
                              cards,
                              parseChartSheet(source),
                              row,
                              column,
                            ),
                          );
                          setError("");
                        } catch (cause) {
                          setError(
                            cause instanceof Error
                              ? cause.message
                              : "붙여넣을 내용을 확인해 주세요.",
                          );
                        }
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.nativeEvent.isComposing ||
                          event.nativeEvent.keyCode === 229
                        )
                          return;
                        if (
                          (event.ctrlKey || event.metaKey) &&
                          event.key === "Enter"
                        )
                          return;
                        const index = row * 2 + column;
                        if (
                          event.key === "Tab" &&
                          !event.ctrlKey &&
                          !event.metaKey
                        ) {
                          const next = index + (event.shiftKey ? -1 : 1);
                          if (next >= 0 && next < cards.length * 2) {
                            event.preventDefault();
                            focusCell(next);
                          } else if (
                            next === cards.length * 2 &&
                            cards.length < MAX_FLASHCARDS
                          ) {
                            event.preventDefault();
                            add();
                          }
                        } else if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.altKey
                        ) {
                          event.preventDefault();
                          if (row + 1 < cards.length) focusCell(index + 2);
                          else if (cards.length < MAX_FLASHCARDS) {
                            pendingFocus.current = index + 2;
                            onChange([...cards, { question: "", answer: "" }]);
                          }
                        }
                      }}
                    />
                  </td>
                ))}
                <td>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`${row + 1}행 삭제`}
                    disabled={cards.length === 1}
                    onClick={() => {
                      pendingFocus.current =
                        Math.min(row, cards.length - 2) * 2;
                      onChange(cards.filter((_, index) => index !== row));
                      setError("");
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && (
        <p className="flashcard-sheet-error" role="alert">
          {error}
        </p>
      )}
      <div className="flashcard-sheet-footer">
        <span>{cards.length}개 카드</span>
        <button
          type="button"
          className="secondary-button"
          disabled={cards.length >= MAX_FLASHCARDS}
          onClick={add}
        >
          <Plus size={14} />행 추가
        </button>
      </div>
    </div>
  );
}
