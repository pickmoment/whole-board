import { itemLineHeight } from "../lib/typography";
import { AIToolError, validateAIMermaid } from "../lib/ai-tools";
import { mergeAIProposal } from "../lib/ai-merge";
import { ArrowMarker } from "./ArrowMarker";
import { edgeDash } from "../lib/edge-style";
import { useEffect, useRef, useState, useLayoutEffect } from "react";
import type { ReactNode, CSSProperties } from "react";
import { Sparkles, X, Settings, Check, Square, Plus } from "lucide-react";
import type { Doc, Item } from "../lib/board-types";
import {
  AI_EFFORTS,
  DEFAULT_AI_SETTINGS,
  AI_SETTINGS_KEY,
  aiContext,
  generateAI,
  loadAIModels,
  loadAISettings,
  prepareAIProposal,
  placeAIAddition,
  validateAISettings,
} from "../lib/ai";
import type { AIMode, AIProposal } from "../lib/ai";
import { selectionBounds, connectionPoint } from "../lib/selection-geometry";
import { fontFamily } from "../lib/fonts";
import {
  paintColor,
  textBackgroundColor,
  textBackgroundInk,
} from "../lib/colors";

export function AIAssistant({
  doc,
  selected,
  getInsertionPoint,
  onPreview,
  previewing,
  onClose,
  renderNode,
}: {
  doc: Doc;
  selected: string[];
  getInsertionPoint: () => { x: number; y: number };
  onPreview: (
    proposal: AIProposal,
    original: Doc,
    onApplied: () => void,
  ) => void;
  previewing: boolean;
  onClose: () => void;
  renderNode: (node: Item) => ReactNode;
}) {
  const [settings, setSettings] = useState(loadAISettings),
    [draft, setDraft] = useState(loadAISettings);
  const [tab, setTab] = useState<"compose" | "settings">(() =>
    settings.token && settings.model ? "compose" : "settings",
  );
  const [showToken, setShowToken] = useState(false),
    [models, setModels] = useState<string[]>([]);
  const [mode, setMode] = useState<AIMode>(
      selected.length ? "selection" : "add",
    ),
    [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<AIProposal | null>(null),
    [baseline, setBaseline] = useState<Doc | null>(null);
  const [contextIds, setContextIds] = useState<string[]>(() => [...selected]);
  const [requestLabel, setRequestLabel] = useState("");
  const contextNodes = doc.nodes.filter((n) => contextIds.includes(n.id));
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(330);
  const controller = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const measure = () => setPreviewWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [proposal, tab]);
  useEffect(() => () => controller.current?.abort(), []);
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const conflicts =
    proposal && baseline
      ? mergeAIProposal(proposal, baseline, doc).conflicts
      : [];
  const close = () => {
    controller.current?.abort();
    onClose();
  };
  const cancel = () => {
    controller.current?.abort();
  };
  const generate = async () => {
    setError("");
    setMessage("");
    setProposal(null);
    try {
      validateAISettings(settings);
      if (!prompt.trim())
        throw Error("작성하거나 수정할 내용을 입력해 주세요.");
      if (mode === "selection" && !selected.length)
        throw Error("먼저 수정할 항목을 선택해 주세요.");
      const original = structuredClone(doc);
      setBaseline(original);
      const attachedIds = contextNodes.map((n) => n.id);
      const scope = aiContext(
        original,
        mode === "add" && attachedIds.length ? "selection" : mode,
        mode === "add" ? attachedIds : selected,
      );
      const references =
        attachedIds.length && mode !== "add"
          ? aiContext(original, "selection", attachedIds)
          : undefined;
      setRequestLabel(
        mode === "selection"
          ? `요청 당시 선택 ${selected.length}개 · 참고 ${attachedIds.length}개`
          : mode === "board"
            ? `보드 전체 수정 · 참고 ${attachedIds.length}개`
            : `새 내용 추가 · ${attachedIds.length ? `첨부한 항목 ${attachedIds.length}개 참고` : "보드 전체 참고"}`,
      );
      const abort = new AbortController();
      controller.current = abort;
      setBusy(true);
      let correction:
        { validationError: string; previousResult: unknown } | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        const raw = await generateAI(
          settings,
          prompt.trim(),
          scope,
          mode,
          abort.signal,
          references,
          correction,
        );
        if (abort.signal.aborted) return;
        try {
          const result = prepareAIProposal(raw, original, mode, selected);
          await validateAIMermaid(
            result.doc.nodes.filter((n) => result.ids.includes(n.id)),
            original.nodes,
            abort.signal,
          );
          if (abort.signal.aborted) return;
          setMessage(correction ? "도구 형식을 자동으로 보정했어요." : "");
          setProposal(result);
          break;
        } catch (error) {
          if (!(error instanceof AIToolError) || attempt === 1) throw error;
          correction = { validationError: error.message, previousResult: raw };
          setMessage("그릴 수 있는 도구 형식으로 한 번 더 보정하고 있어요.");
        }
      }
    } catch (e) {
      setMessage("");
      if (e instanceof Error && e.name !== "AbortError") setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const previewNodes =
    proposal?.doc.nodes.filter((n) => proposal.ids.includes(n.id)) || [];
  const bounds = selectionBounds(previewNodes),
    scale = bounds
      ? Math.min(
          1,
          Math.max(1, previewWidth - 24) / Math.max(1, bounds.w),
          230 / Math.max(1, bounds.h),
        )
      : 1;
  return (
    <aside
      className="ai-panel"
      style={{ display: previewing ? "none" : undefined }}
      inert={previewing}
      aria-labelledby="ai-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className="ai-heading">
        <h2 id="ai-title">
          <Sparkles size={19} />
          AI로 생각 펼치기
        </h2>
        <button aria-label="AI 패널 닫기" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <div className="ai-tabs" role="tablist" aria-label="AI 기능">
        <button
          role="tab"
          aria-selected={tab === "compose"}
          onClick={() => setTab("compose")}
        >
          <Sparkles size={14} />
          작성·수정
        </button>
        <button
          role="tab"
          aria-selected={tab === "settings"}
          onClick={() => setTab("settings")}
        >
          <Settings size={14} />
          회사 프록시 설정
        </button>
      </div>
      {tab === "settings" ? (
        <form
          className="ai-settings"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            setMessage("");
            try {
              validateAISettings(draft);
              localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(draft));
              setSettings({ ...draft });
              setMessage("AI 설정을 저장했어요.");
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "설정을 저장하지 못했습니다.",
              );
            }
          }}
        >
          <fieldset disabled={busy}>
            <label>
              API 기본 주소
              <input
                aria-label="AI API 기본 주소"
                type="url"
                value={draft.baseUrl}
                onChange={(e) => {
                  setDraft({ ...draft, baseUrl: e.target.value });
                  setModels([]);
                }}
                placeholder={DEFAULT_AI_SETTINGS.baseUrl}
              />
            </label>
            <label>
              Bearer 토큰
              <div className="ai-inline">
                <input
                  aria-label="AI Bearer 토큰"
                  type={showToken ? "text" : "password"}
                  autoComplete="off"
                  value={draft.token}
                  onChange={(e) => {
                    setDraft({ ...draft, token: e.target.value });
                    setModels([]);
                  }}
                />
                <button type="button" onClick={() => setShowToken(!showToken)}>
                  {showToken ? "가리기" : "보기"}
                </button>
              </div>
            </label>
            <div className="ai-settings-grid">
              <label>
                API 방식
                <select
                  aria-label="AI API 방식"
                  value={draft.apiType}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      apiType: e.target.value as typeof draft.apiType,
                    })
                  }
                >
                  <option value="responses">Responses</option>
                  <option value="chat-completions">Chat Completions</option>
                </select>
              </label>
              <label>
                추론 강도
                <select
                  aria-label="AI 추론 강도"
                  value={draft.effort}
                  onChange={(e) =>
                    setDraft({ ...draft, effort: e.target.value })
                  }
                >
                  {AI_EFFORTS.map((v) => (
                    <option key={v} value={v}>
                      {v === "default" ? "기본값" : v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              모델 ID
              <div className="ai-inline">
                <input
                  aria-label="AI 모델 ID"
                  list="ai-models"
                  value={draft.model}
                  onChange={(e) =>
                    setDraft({ ...draft, model: e.target.value })
                  }
                  placeholder="모델 목록에서 선택하거나 직접 입력"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    setMessage("");
                    const abort = new AbortController();
                    controller.current = abort;
                    try {
                      const result = await loadAIModels(draft, abort.signal);
                      if (!abort.signal.aborted) {
                        setModels(result);
                        setMessage(`${result.length}개 모델을 불러왔어요.`);
                      }
                    } catch (e) {
                      if (e instanceof Error && e.name !== "AbortError")
                        setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  모델 조회
                </button>
              </div>
            </label>
            <datalist id="ai-models">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            {!!models.length && (
              <select
                aria-label="조회된 AI 모델"
                value={models.includes(draft.model) ? draft.model : ""}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              >
                <option value="" disabled>
                  모델 선택 ({models.length}개)
                </option>
                {models.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            )}
            <p>
              토큰은 이 브라우저에 저장되며 보드 파일과 공유 URL에는 포함되지
              않습니다. 브라우저에서 직접 호출하므로 프록시에서 현재 사이트의
              CORS 접근을 허용해야 합니다.
            </p>
            <button className="primary-button full-width" type="submit">
              <Check size={15} />
              설정 저장
            </button>
            {dirty && <small>저장 후 작성·수정에 적용됩니다.</small>}
          </fieldset>
        </form>
      ) : (
        <div className="ai-compose">
          <div className="ai-current-model">
            {settings.model || "모델 미설정"}
            <button onClick={() => setTab("settings")}>설정</button>
          </div>
          <label>
            작업 범위
            <select
              aria-label="AI 작업 범위"
              disabled={busy}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as AIMode);
                setProposal(null);
              }}
            >
              <option value="add">새 내용 추가</option>
              <option value="selection" disabled={!selected.length}>
                선택 항목 수정 ({selected.length}개)
              </option>
              <option value="board">보드 전체 수정</option>
            </select>
          </label>
          <section className="ai-context" aria-label="AI 컨텍스트">
            <div className="ai-context-heading">
              <strong>
                참고 컨텍스트 <span>{contextNodes.length}개</span>
              </strong>
              {!!contextNodes.length && (
                <button disabled={busy} onClick={() => setContextIds([])}>
                  모두 비우기
                </button>
              )}
            </div>
            <button
              className="ai-attach-selection"
              disabled={!selected.length || busy}
              onClick={() =>
                setContextIds((ids) => [...new Set([...ids, ...selected])])
              }
            >
              <Plus size={14} />
              선택한 {selected.length}개를 컨텍스트에 추가
            </button>
            {!!contextNodes.length && (
              <ul className="ai-context-items">
                {contextNodes.map((n) => {
                  const label =
                    n.text.replace(/\s+/g, " ").trim().slice(0, 48) ||
                    `${n.type} 항목`;
                  return (
                    <li key={n.id} data-context-id={n.id}>
                      <span title={n.text || label}>{label}</span>
                      <button
                        disabled={busy}
                        aria-label={`${label} 컨텍스트 제외`}
                        onClick={() =>
                          setContextIds((ids) =>
                            ids.filter((id) => id !== n.id),
                          )
                        }
                      >
                        <X size={12} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p>
              보드에서 항목을 선택해 추가하세요. 선택을 바꿔도 첨부한 항목은
              유지되며 요청 시점의 내용을 참고합니다.
            </p>
          </section>
          <div className="ai-examples">
            {[
              "아이디어를 6개의 스티키 노트로 정리해줘",
              "핵심 내용을 요약하고 흐름도로 연결해줘",
              "내용을 유지하며 읽기 쉽게 다듬어줘",
            ].map((text) => (
              <button
                key={text}
                disabled={busy}
                onClick={() => setPrompt(text)}
              >
                {text}
              </button>
            ))}
          </div>
          <textarea
            aria-label="AI 요청"
            value={prompt}
            disabled={busy}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="어떤 생각을 펼쳐 볼까요? 예: 제품 아이디어를 마인드맵으로 작성해줘"
            maxLength={12000}
          />
          <p className="ai-scope-note">
            {mode === "selection"
              ? `선택한 ${selected.length}개 항목을 수정합니다.`
              : mode === "board"
                ? "보드 전체를 수정합니다."
                : contextNodes.length
                  ? `첨부한 ${contextNodes.length}개 항목을 참고해 새 내용을 추가합니다.`
                  : "현재 보드 전체를 참고해 새 내용을 추가합니다."}
            {mode !== "add" &&
              !!contextNodes.length &&
              ` 첨부한 ${contextNodes.length}개 항목도 참고합니다.`}{" "}
            해당 내용을 회사 프록시로 보내며, 적용 전까지 보드는 바뀌지
            않습니다.
          </p>
          {busy && <p className="ai-request-label">{requestLabel}</p>}
          {busy ? (
            <button className="secondary-button full-width" onClick={cancel}>
              <Square size={12} />
              생성 중… 취소
            </button>
          ) : (
            <button
              className="primary-button full-width"
              disabled={!prompt.trim()}
              onClick={generate}
            >
              <Sparkles size={15} />
              {proposal ? "다시 생성" : "AI 결과 만들기"}
            </button>
          )}
          {proposal && (
            <div className="ai-proposal">
              <h3>변경 미리보기</h3>
              <p className="ai-request-label">{requestLabel}</p>
              <p>{proposal.summary}</p>
              <div className="ai-change-counts">
                추가 {proposal.added} · 수정 {proposal.modified} · 삭제{" "}
                {proposal.removed}
              </div>
              {!!bounds && (
                <div className="ai-board-preview" ref={previewRef}>
                  <div
                    className="ai-preview-world"
                    style={{
                      width: bounds.w,
                      height: bounds.h,
                      transform: `translate(${Math.max(12, (previewWidth - bounds.w * scale) / 2)}px,12px) scale(${scale})`,
                    }}
                  >
                    <svg className="edges" width="1" height="1">
                      {proposal.doc.edges
                        .filter(
                          (e) =>
                            proposal.ids.includes(e.from) &&
                            proposal.ids.includes(e.to),
                        )
                        .map((e) => {
                          const a = previewNodes.find((n) => n.id === e.from)!,
                            b = previewNodes.find((n) => n.id === e.to)!,
                            start = connectionPoint(a, e.fromPort ?? true),
                            end = connectionPoint(b, e.toPort ?? false);
                          return (
                            <g key={e.id}>
                              <defs>
                                <ArrowMarker
                                  id={`ai-${e.id}-start`}
                                  type={e.startArrow ?? "none"}
                                  color={e.color}
                                  width={e.strokeWidth ?? 1.5}
                                />
                                <ArrowMarker
                                  id={`ai-${e.id}-end`}
                                  type={e.endArrow ?? "open"}
                                  color={e.color}
                                  width={e.strokeWidth ?? 1.5}
                                />
                              </defs>
                              <line
                                x1={start.x - bounds.x}
                                y1={start.y - bounds.y}
                                x2={end.x - bounds.x}
                                y2={end.y - bounds.y}
                                stroke={e.color}
                                strokeWidth={e.strokeWidth ?? 1.5}
                                strokeDasharray={edgeDash(e)}
                                strokeLinecap="round"
                                markerStart={
                                  (e.startArrow ?? "none") === "none"
                                    ? undefined
                                    : `url(#ai-${e.id}-start)`
                                }
                                markerEnd={
                                  (e.endArrow ?? "open") === "none"
                                    ? undefined
                                    : `url(#ai-${e.id}-end)`
                                }
                              />
                            </g>
                          );
                        })}
                    </svg>
                    {previewNodes.map((n) => (
                      <div
                        key={n.id}
                        className={`board-node node-${n.type}`}
                        data-auto-fit={n.autoFit}
                        style={
                          {
                            left: n.x - bounds.x,
                            top: n.y - bounds.y,
                            width: n.w / (n.scale ?? 1),
                            height: n.h / (n.scale ?? 1),
                            transform: `rotate(${n.rotation ?? 0}deg) scale(${n.scale ?? 1})`,
                            transformOrigin: "top left",
                            color:
                              n.type === "text"
                                ? textBackgroundInk(
                                    n,
                                    proposal.doc.background?.color,
                                  )
                                : undefined,
                            background:
                              n.type === "text"
                                ? textBackgroundColor(n)
                                : [
                                      "pen",
                                      "path",
                                      "diamond",
                                      "mindmap",
                                    ].includes(n.type)
                                  ? "transparent"
                                  : paintColor(n.color, n.opacity),
                            "--node-color": paintColor(n.color, n.opacity),
                            "--item-text-align": n.textAlign,
                            "--item-vertical-align":
                              n.verticalAlign === "top"
                                ? "flex-start"
                                : n.verticalAlign === "bottom"
                                  ? "flex-end"
                                  : n.verticalAlign === "middle"
                                    ? "center"
                                    : undefined,
                            "--item-font": fontFamily(
                              n.font || proposal.doc.font,
                            ),
                            "--item-font-size": `${n.fontSize ?? proposal.doc.fontSize ?? 16}px`,
                            "--item-line-height": itemLineHeight(
                              n,
                              proposal.doc,
                            ),
                            fontFamily: fontFamily(n.font || proposal.doc.font),
                          } as CSSProperties
                        }
                      >
                        {renderNode(n)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <details>
                <summary>항목 내용 확인 ({previewNodes.length}개)</summary>
                <div className="ai-result-items">
                  {previewNodes.map((n) => (
                    <article key={n.id}>
                      <strong>{n.type}</strong>
                      <pre>{n.text || "(텍스트 없음)"}</pre>
                    </article>
                  ))}
                </div>
              </details>
              {conflicts.length > 0 && (
                <p className="ai-error" role="status">
                  충돌하는 항목 {conflicts.length}개가 있습니다. 적용하면 충돌한
                  부분은 AI 결과로 덮어쓰고, 나머지 수정은 유지합니다.
                </p>
              )}
              <button
                className="primary-button full-width"
                disabled={busy || !baseline}
                onClick={() => {
                  if (!baseline) return;
                  // Capture the real board view when review opens, rather than
                  // when generation starts. Applying uses this same proposal.
                  const placed =
                    mode === "add"
                      ? placeAIAddition(proposal, getInsertionPoint())
                      : proposal;
                  onPreview(placed, baseline, () => {
                    setProposal(null);
                    setMessage(
                      "보드에 적용했어요. 이어서 요청하거나 실행 취소로 되돌릴 수 있어요.",
                    );
                  });
                }}
              >
                보드에서 미리보기
              </button>
            </div>
          )}
        </div>
      )}
      {busy && tab === "settings" && (
        <button className="secondary-button full-width" onClick={cancel}>
          요청 취소
        </button>
      )}
      {error && (
        <p className="ai-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ai-status" role="status">
          {message}
        </p>
      )}
    </aside>
  );
}
