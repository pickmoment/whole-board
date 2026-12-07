import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import {
  createMathWorksheet,
  readMathWorksheet,
  writeMathWorksheet,
} from "../lib/math-worksheet";
import { MathPanel, MathWorksheetEditor } from "./DeferredContent";

export function MathEditor({
  value = "sqrt(144)",
  editing = false,
  onClose,
  onApply,
}: {
  value?: string;
  editing?: boolean;
  onClose: () => void;
  onApply: (type: "math" | "graph", text: string) => void;
}) {
  const [worksheet, setWorksheet] = useState(
    () => readMathWorksheet(value) ?? createMathWorksheet(),
  );
  const [mode, setMode] = useState<"calculate" | "worksheet">(() =>
    readMathWorksheet(value) ? "worksheet" : "calculate",
  );
  const [draft, setDraft] = useState(() =>
    readMathWorksheet(value) ? "sqrt(144)" : value,
  );
  const action = editing ? "편집" : "추가";
  const [worksheetValid, setWorksheetValid] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<CSSProperties>();
  useLayoutEffect(() => {
    const visible = window.visualViewport;
    const update = () =>
      setViewport({
        top: visible?.offsetTop ?? 0,
        left: visible?.offsetLeft ?? 0,
        width: visible?.width ?? innerWidth,
        height: visible?.height ?? innerHeight,
        bottom: "auto",
        right: "auto",
      });
    update();
    visible?.addEventListener("resize", update);
    visible?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      visible?.removeEventListener("resize", update);
      visible?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLButtonElement>(
            editing ? ".canvas" : 'button[aria-label="수식과 그래프"]',
          )
          ?.focus(),
      );
    };
  }, [editing]);
  return (
    <div
      className="modal-backdrop math-create-backdrop"
      style={viewport}
      onClick={onClose}
    >
      <div
        ref={dialog}
        className={`math-create-dialog${mode === "worksheet" ? " is-worksheet" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={`수식과 그래프 ${action}`}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing || event.defaultPrevented) return;
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          } else if (
            event.key === "Enter" &&
            (event.metaKey || event.ctrlKey)
          ) {
            event.preventDefault();
            dialog.current
              ?.querySelector<HTMLButtonElement>(
                "button[data-math-apply]:not(:disabled)",
              )
              ?.click();
          } else if (event.key === "Tab") {
            const elements = [
              ...dialog.current!.querySelectorAll<HTMLElement>(
                "button:not(:disabled),input,textarea,select",
              ),
            ].filter((element) => element.getClientRects().length);
            if (event.shiftKey && document.activeElement === elements[0]) {
              event.preventDefault();
              elements.at(-1)?.focus();
            } else if (
              !event.shiftKey &&
              document.activeElement === elements.at(-1)
            ) {
              event.preventDefault();
              elements[0]?.focus();
            }
          }
        }}
      >
        <header className="panel-header">
          <div>
            <h2>수식과 그래프 {action}</h2>
            <p>
              {editing
                ? "미리보기로 확인한 뒤 적용하세요"
                : "미리보기로 확인한 뒤 보드에 추가하세요"}
            </p>
          </div>
          <button className="icon-button" aria-label="닫기" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <div
          className="math-editor-modes"
          role="tablist"
          aria-label="수식 편집 모드"
        >
          <button
            role="tab"
            aria-selected={mode === "calculate"}
            onClick={() => setMode("calculate")}
          >
            계산
          </button>
          <button
            role="tab"
            aria-selected={mode === "worksheet"}
            onClick={() => setMode("worksheet")}
          >
            문제 풀이
          </button>
        </div>
        <div className="math-create-body">
          {mode === "worksheet" ? (
            <MathWorksheetEditor
              sheet={worksheet}
              onChange={setWorksheet}
              onValidityChange={setWorksheetValid}
            />
          ) : (
            <MathPanel
              mathInput={draft}
              setMathInput={setDraft}
              onAdd={onApply}
              editing={editing}
            />
          )}
        </div>
        <footer className="math-create-footer">
          <span>⌘/Ctrl+Enter: {editing ? "적용" : "추가"} · Esc: 취소</span>
          <div className="math-editor-actions">
            <button className="secondary-button" onClick={onClose}>
              취소
            </button>
            {mode === "worksheet" && (
              <button
                data-math-apply
                className="primary-button"
                disabled={!worksheetValid}
                onClick={() => onApply("math", writeMathWorksheet(worksheet))}
              >
                {editing ? "적용" : "풀이 카드를 보드에 추가"}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
