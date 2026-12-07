import { TextareaEditor } from "./TextareaEditor";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, Code2, Maximize, Minimize, Play, X } from "lucide-react";
import { indentMindMap } from "../lib/mindmap";

/** Keep experimental code local until the user applies it to the board. */
export function CodeItemEditor({
  code,
  creating = false,
  examples,
  kind,
  renderPreview,
  onApply,
  onClose,
}: {
  code: string;
  creating?: boolean;
  examples?: { label: string; code: string }[];
  kind: "canvas" | "mermaid";
  renderPreview: (code: string) => ReactNode;
  onApply: (code: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(code);
  const [preview, setPreview] = useState(code);
  const [automatic, setAutomatic] = useState(true);
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [expanded, setExpanded] = useState(false);
  const [viewport, setViewport] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  }>();
  const input = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const label = kind === "canvas" ? "JavaScript Canvas" : "Mermaid";
  const action = creating ? "추가" : "편집";
  const lines = draft.split("\n").length;
  const stale = draft !== preview;
  useEffect(() => {
    if (!automatic) return;
    const timer = window.setTimeout(() => setPreview(draft), 500);
    return () => clearTimeout(timer);
  }, [draft, automatic]);
  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => {
      requestAnimationFrame(() => {
        if (opener?.isConnected) opener.focus();
      });
    };
  }, []);
  useLayoutEffect(() => {
    const visible = window.visualViewport;
    const update = () =>
      setViewport({
        top: visible?.offsetTop ?? 0,
        left: visible?.offsetLeft ?? 0,
        width: visible?.width ?? innerWidth,
        height: visible?.height ?? innerHeight,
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
    if (!pendingSelection.current || !input.current) return;
    const { start, end } = pendingSelection.current;
    input.current.focus();
    input.current.setSelectionRange(start, end);
    pendingSelection.current = null;
  });
  const run = () => {
    setPreview(draft);
    setRevision((value) => value + 1);
  };
  const indent = (outdent: boolean) => {
    const el = input.current!;
    const next = indentMindMap(
      draft,
      el.selectionStart,
      el.selectionEnd,
      outdent,
    );
    if (next.text === draft) {
      el.focus();
      el.setSelectionRange(next.start, next.end);
    } else {
      pendingSelection.current = next;
      setDraft(next.text);
    }
  };
  return (
    <div
      className="modal-backdrop code-item-backdrop"
      style={
        viewport ? { ...viewport, right: "auto", bottom: "auto" } : undefined
      }
      onClick={onClose}
    >
      <div
        ref={dialog}
        className={`edit-code-modal code-item-dialog${expanded ? " is-expanded" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${label} ${action}`}
        data-mobile-view={view}
        onClick={(event) => event.stopPropagation()}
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
            if (event.shiftKey) onApply(draft);
            else run();
          } else if (event.key === "Tab") {
            // TextareaEditor handles indentation; other controls cycle focus.
            const elements = [
              ...dialog.current!.querySelectorAll<HTMLElement>(
                'button:not(:disabled),textarea,input,summary,iframe[tabindex="0"]',
              ),
            ].filter((el) => el.getClientRects().length > 0);
            const first = elements[0],
              last = elements.at(-1);
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <header className="panel-header">
          <div className="code-item-title">
            <Code2 size={21} />
            <div>
              <h2>
                {label} {action}
              </h2>
              <p>미리보기로 확인한 뒤 보드에 적용하세요</p>
            </div>
          </div>
          <div className="code-item-header-actions">
            <button
              className="icon-button code-item-expand"
              aria-label={expanded ? "편집창 크기 복원" : "편집창 확대"}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
            <button className="icon-button" aria-label="닫기" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </header>
        {examples && (
          <div
            className="example-chips code-item-examples"
            aria-label="다이어그램 예제"
          >
            {examples.map((example) => (
              <button
                key={example.label}
                onClick={() => setDraft(example.code)}
              >
                {example.label}
              </button>
            ))}
          </div>
        )}
        <div className="code-item-toolbar">
          <div
            className="code-item-mobile-tabs"
            role="tablist"
            aria-label="코드 편집 보기"
          >
            <button
              role="tab"
              aria-selected={view === "edit"}
              onClick={() => {
                setView("edit");
                requestAnimationFrame(() => input.current?.focus());
              }}
            >
              코드
            </button>
            <button
              role="tab"
              aria-selected={view === "preview"}
              onClick={() => setView("preview")}
            >
              미리보기
            </button>
          </div>
          <div className="code-item-indent-tools">
            <button
              title="선택한 줄 들여쓰기 (Tab)"
              aria-label="들여쓰기"
              onClick={() => indent(false)}
            >
              ⇥
            </button>
            <button
              title="선택한 줄 내어쓰기 (Shift+Tab)"
              aria-label="내어쓰기"
              onClick={() => indent(true)}
            >
              ⇤
            </button>
          </div>
          <label>
            <input
              type="checkbox"
              checked={automatic}
              onChange={(event) => setAutomatic(event.target.checked)}
            />
            자동 미리보기
          </label>
          <button
            className="code-item-run"
            title="미리보기 실행 (⌘/Ctrl+Enter)"
            onClick={run}
          >
            <Play size={13} />
            {kind === "canvas" ? "실행" : "새로고침"}
          </button>
        </div>
        <div className="code-item-panes">
          <section className="code-item-source" aria-label="코드 입력">
            <div className="code-item-pane-heading">
              <span>{kind === "canvas" ? "JavaScript" : "Mermaid"}</span>
              <span>{lines}줄</span>
            </div>
            <div className="code-item-input">
              <div
                ref={numbers}
                className="code-item-line-numbers"
                aria-hidden="true"
              >
                {Array.from({ length: lines }, (_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <TextareaEditor
                ref={input}
                className="code-editor"
                aria-label={`${label} 코드`}
                value={draft}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                onValueChange={setDraft}
                onScroll={(event) => {
                  if (numbers.current)
                    numbers.current.scrollTop = event.currentTarget.scrollTop;
                }}
              />
            </div>
          </section>
          <section className="code-item-preview" aria-label="실행 미리보기">
            <div className="code-item-pane-heading">
              <span>미리보기</span>
              <span role="status">
                {stale ? "변경사항 대기 중" : "최신 코드"}
              </span>
            </div>
            <div
              className={`code-item-rendered code-item-rendered-${kind}`}
              key={revision}
            >
              {renderPreview(preview)}
            </div>
          </section>
        </div>
        <footer className="code-item-footer">
          <details className="code-item-help">
            <summary>사용 안내</summary>
            <div>
              {kind === "canvas" ? (
                <>
                  <p>
                    <code>canvas · ctx · width · height</code>를 바로 사용할 수
                    있습니다.
                  </p>
                  <p>
                    <code>draw((ctx, w, h) =&gt; &#123; … &#125;)</code>
                    <br />
                    크기가 바뀌면 다시 그립니다.
                  </p>
                  <p>
                    <code>animate((ctx, w, h, t) =&gt; &#123; … &#125;)</code>
                    <br />매 프레임 실행하며 t는 초 단위입니다.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    flowchart, sequenceDiagram, mindmap 등 Mermaid 문법을 사용할
                    수 있습니다.
                  </p>
                  <pre>{"flowchart LR\n  A[시작] --> B[완료]"}</pre>
                </>
              )}
              <p>
                Tab / Shift+Tab: 들여쓰기 · ⌘/Ctrl+Enter: 미리보기
                <br />
                ⌘/Ctrl+Shift+Enter: 적용 · Esc: 취소
              </p>
            </div>
          </details>
          <div className="code-item-footer-actions">
            <button className="secondary-button" onClick={onClose}>
              취소
            </button>
            <button
              className="primary-button"
              title="적용 (⌘/Ctrl+Shift+Enter)"
              onClick={() => onApply(draft)}
            >
              <Check size={15} />
              {creating ? "다이어그램 추가" : "적용"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
