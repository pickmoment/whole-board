import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus, X } from "lucide-react";

export function CalendarMonthlyGoals({
  month,
  goals,
}: {
  month: string;
  goals: string[];
}) {
  if (!goals.some((goal) => goal.trim())) return null;
  return (
    <section
      className="calendar-monthly-goals"
      aria-label={`${month} 월간 목표`}
    >
      <div className="calendar-goal-blocks">
        {goals
          .filter((goal) => goal.trim())
          .map((goal, index) => (
            <span className="calendar-goal-block" key={index}>
              {goal}
            </span>
          ))}
      </div>
    </section>
  );
}

export function CalendarMonthlyGoalsDialog({
  month,
  goals,
  onApply,
  onClose,
}: {
  month: string;
  goals: string[];
  onApply: (goals: string[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(goals);
  const [focusNew, setFocusNew] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="calendar-sticker-dialog calendar-goals-dialog"
      aria-label={`${month} 월간 목표 관리`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="calendar-sticker-dialog-heading">
        <div>
          <h2>월간 목표 관리</h2>
          <p>
            {month.slice(0, 4)}년 {Number(month.slice(5))}월에 이루고 싶은
            목표를 적어 보세요.
          </p>
        </div>
        <button
          type="button"
          aria-label="월간 목표 관리 닫기"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <div className="calendar-goals-editor">
        {!draft.length && (
          <p className="calendar-goals-empty">이번 달 목표를 추가해 보세요.</p>
        )}
        {draft.map((goal, index) => (
          <div className="calendar-goal-row" key={index}>
            <span>{index + 1}</span>
            <input
              aria-label={`${index + 1}번째 월간 목표`}
              placeholder="이루고 싶은 목표"
              maxLength={2000}
              value={goal}
              autoFocus={focusNew === index}
              onChange={(event) =>
                setDraft(
                  draft.map((value, i) =>
                    i === index ? event.target.value : value,
                  ),
                )
              }
            />
            <button
              type="button"
              aria-label={`${index + 1}번째 월간 목표 삭제`}
              title="목표 삭제"
              onClick={() => setDraft(draft.filter((_, i) => i !== index))}
            >
              <X size={14} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="calendar-goal-add"
          aria-label="월간 목표 추가"
          onClick={() => {
            setFocusNew(draft.length);
            setDraft([...draft, ""]);
          }}
        >
          <Plus size={15} />
          목표 추가
        </button>
      </div>
      <div className="calendar-sticker-dialog-footer">
        <span>{draft.filter((goal) => goal.trim()).length}개 목표</span>
        <button type="button" className="secondary-button" onClick={onClose}>
          취소
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() =>
            onApply(draft.map((goal) => goal.trim()).filter(Boolean))
          }
        >
          <Check size={15} />
          적용
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
