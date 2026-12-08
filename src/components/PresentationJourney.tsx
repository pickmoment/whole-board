import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Plus,
  Presentation,
  Trash2,
  Scan,
  GripVertical,
  Copy,
  Monitor,
  Download,
  ScrollText,
  Share2,
} from "lucide-react";
import { useOutsideDismiss } from "../hooks/useOutsideDismiss";
import type { JourneyHtmlMode } from "../lib/presentation-html";
import type { BoardJourney, BoardScene, Doc, Item } from "../lib/board-types";
import { SceneThumbnail } from "./SceneThumbnail";
export function PresentationJourney({
  scenes,
  journeys,
  activeJourneyId,
  onSelectJourney,
  onAddJourney,
  onRenameJourney,
  onDeleteJourney,
  doc,
  renderNode,
  current,
  onCapture,
  regionMode,
  onRegionCapture,
  onPreview,
  onRenameStart,
  onRename,
  onScriptChange,
  onMove,
  onDelete,
  onStart,
  onExportHtml,
  exportBusy,
}: {
  scenes: BoardScene[];
  journeys: BoardJourney[];
  activeJourneyId?: string;
  onSelectJourney: (id: string) => void;
  onAddJourney: (duplicate: boolean) => void;
  onRenameJourney: (title: string) => void;
  onDeleteJourney: () => void;
  doc: Doc;
  renderNode: (n: Item) => ReactNode;
  current: number;
  onCapture: () => void;
  regionMode: boolean;
  onRegionCapture: () => void;
  onPreview: (i: number) => void;
  onRenameStart: () => void;
  onRename: (id: string, title: string) => void;
  onScriptChange: (id: string, script: string) => void;
  onMove: (index: number, delta: number) => void;
  onDelete: (id: string) => void;
  onStart: (withPresenter: boolean) => void;
  onExportHtml: (mode: JourneyHtmlMode) => void;
  exportBusy: boolean;
}) {
  const [dragging, setDragging] = useState<string | null>(null),
    [over, setOver] = useState<string | null>(null),
    [scriptId, setScriptId] = useState<string | null>(null),
    [menu, setMenu] = useState<"start" | "export" | null>(null),
    sceneDrag = useRef<{ id: string; over: string } | null>(null);
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const scenesRef = useRef<HTMLDivElement>(null);
  // Pointer capture keeps reordering stable when the scrollable list moves.
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const tick = () => {
      const list = scenesRef.current,
        point = dragPoint.current;
      if (list && point && sceneDrag.current) {
        const box = list.getBoundingClientRect();
        if (point.y < box.top + 28) list.scrollTop -= 12;
        else if (point.y > box.bottom - 28) list.scrollTop += 12;
        const hit = document
          .elementFromPoint(point.x, point.y)
          ?.closest<HTMLElement>("[data-scene-id]")?.dataset.sceneId;
        if (hit && hit !== sceneDrag.current.over) {
          sceneDrag.current.over = hit;
          setOver(hit);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);
  const hasScripts = scenes.some((scene) => scene.script?.trim());
  useOutsideDismiss(!!menu, ".journey-manager", () => setMenu(null));
  const move = (from: string, to: string) => {
    const a = scenes.findIndex((s) => s.id === from),
      b = scenes.findIndex((s) => s.id === to);
    if (a >= 0 && b >= 0 && a !== b) onMove(a, b - a);
    setDragging(null);
    setOver(null);
  };
  if (!journeys.length)
    return (
      <div className="presentation-journey">
        <div className="journey-empty">
          <Presentation size={27} />
          <p>
            저장된 발표 여정이 없습니다.
            <br />새 여정을 만들어 발표를 준비해 보세요.
          </p>
        </div>
        <button
          className="primary-button full-width"
          aria-label="새 발표 여정 추가"
          onClick={() => onAddJourney(false)}
        >
          <Plus size={14} />새 발표 여정 추가
        </button>
      </div>
    );
  return (
    <div className="presentation-journey">
      <div
        className="journey-manager"
        onKeyDown={(event) => {
          if (menu && event.key === "Escape") {
            event.stopPropagation();
            setMenu(null);
          }
          if (
            menu &&
            ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
          ) {
            const options = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="menuitem"]',
              ),
            ];
            if (!options.length) return;
            event.preventDefault();
            event.stopPropagation();
            const at = options.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? options.length - 1
                  : at < 0
                    ? event.key === "ArrowUp"
                      ? options.length - 1
                      : 0
                    : (at +
                        (event.key === "ArrowUp" ? -1 : 1) +
                        options.length) %
                      options.length;
            options[next].focus();
          }
        }}
      >
        <div className="journey-selector-row">
          <select
            aria-label="발표 여정 선택"
            value={activeJourneyId}
            onChange={(event) => onSelectJourney(event.target.value)}
          >
            {journeys.map((journey, index) => (
              <option key={journey.id} value={journey.id}>
                {journey.title.trim() || `발표 여정 ${index + 1}`} ·{" "}
                {journey.scenes.length}장면
              </option>
            ))}
          </select>
          <button
            className="secondary-button"
            aria-label="새 발표 여정 추가"
            title="새 발표 여정 추가"
            disabled={journeys.length >= 100}
            onClick={() => onAddJourney(false)}
          >
            <Plus size={14} />
          </button>
          <button
            className="secondary-button"
            aria-label="현재 발표 여정 복제"
            title="현재 발표 여정 복제"
            disabled={journeys.length >= 100}
            onClick={() => onAddJourney(true)}
          >
            <Copy size={14} />
          </button>
          <button
            className="secondary-button"
            aria-label="현재 발표 여정 삭제"
            title="현재 발표 여정 삭제 · 실행 취소 가능"
            onClick={onDeleteJourney}
          >
            <Trash2 size={14} />
          </button>
        </div>
        <div className="journey-title-row">
          <input
            aria-label="발표 여정 이름"
            value={
              journeys.find((journey) => journey.id === activeJourneyId)
                ?.title || ""
            }
            maxLength={100}
            placeholder="발표 여정 이름"
            onFocus={onRenameStart}
            onChange={(event) => onRenameJourney(event.target.value)}
          />
        </div>
        <div className="journey-action-row">
          <div
            className="journey-capture-actions"
            role="group"
            aria-label="장면 추가"
          >
            <button
              className="secondary-button"
              aria-label="현재 화면을 장면으로 저장"
              title="현재 화면을 장면으로 저장"
              disabled={scenes.length >= 100}
              onClick={onCapture}
            >
              <Monitor size={14} />
            </button>
            <button
              className="secondary-button journey-region-button"
              aria-label={
                regionMode ? "영역 지정 취소" : "영역을 지정해 장면 추가"
              }
              title={
                regionMode ? "영역 지정 취소" : "영역을 드래그해 장면 추가"
              }
              aria-pressed={regionMode}
              disabled={scenes.length >= 100}
              onClick={onRegionCapture}
            >
              <Scan size={14} />
            </button>
          </div>
          <div
            className="journey-capture-actions"
            role="group"
            aria-label="HTML 저장 및 발표"
          >
            <button
              className="secondary-button"
              aria-label="발표 여정을 공유용 HTML로 저장"
              data-tooltip={exportBusy ? "HTML 만드는 중…" : "HTML 저장"}
              aria-haspopup="menu"
              aria-expanded={menu === "export"}
              aria-busy={exportBusy}
              disabled={!scenes.length || exportBusy}
              onClick={() => setMenu(menu === "export" ? null : "export")}
            >
              <Download size={14} />
            </button>
            <button
              className="primary-button"
              aria-label={`${scenes.length}개 장면으로 발표 시작`}
              title="발표 시작"
              aria-haspopup={hasScripts ? "menu" : undefined}
              aria-expanded={hasScripts ? menu === "start" : undefined}
              disabled={!scenes.length}
              onClick={() =>
                hasScripts
                  ? setMenu(menu === "start" ? null : "start")
                  : onStart(false)
              }
            >
              <Presentation size={14} />
            </button>
          </div>
        </div>
        {menu === "start" && (
          <div
            className="journey-action-menu"
            role="menu"
            aria-label="발표 시작 방식"
          >
            <button
              role="menuitem"
              onClick={() => {
                setMenu(null);
                onStart(false);
              }}
            >
              <Presentation size={14} />
              발표만 시작
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setMenu(null);
                onStart(true);
              }}
            >
              <ScrollText size={14} />
              스크립트 창과 함께 시작
            </button>
          </div>
        )}
        {menu === "export" && (
          <div
            className="journey-action-menu"
            role="menu"
            aria-label="HTML 저장 형식"
          >
            <button
              role="menuitem"
              onClick={() => {
                setMenu(null);
                onExportHtml("presenter");
              }}
            >
              <ScrollText size={14} />
              발표자용 HTML
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setMenu(null);
                onExportHtml("distribution");
              }}
            >
              <Share2 size={14} />
              배포용 HTML
            </button>
          </div>
        )}
      </div>
      {regionMode && (
        <p className="journey-region-hint" role="status">
          보드 위에서 원하는 범위를 드래그하세요. Esc로 영역 지정을 취소합니다.
        </p>
      )}
      <div className="journey-scenes" ref={scenesRef}>
        {scenes.map((scene, i) => (
          <article
            key={scene.id}
            data-scene-id={scene.id}
            className={`journey-scene ${i === current ? "active " : ""}${dragging === scene.id ? "dragging " : ""}${over === scene.id && dragging !== scene.id ? "drag-over" : ""}`}
          >
            <SceneThumbnail
              scene={scene}
              doc={doc}
              index={i}
              onPreview={() => onPreview(i)}
              renderNode={renderNode}
            />
            <div className="journey-scene-footer">
              <button
                className="journey-drag-handle"
                draggable={false}
                aria-label={`${i + 1}번 장면 순서 이동`}
                title="드래그하여 순서 변경 · Alt+↑↓"
                onKeyDown={(e) => {
                  if (e.altKey && ["ArrowUp", "ArrowDown"].includes(e.key)) {
                    e.preventDefault();
                    e.stopPropagation();
                    const delta = e.key === "ArrowUp" ? -1 : 1;
                    if (i + delta >= 0 && i + delta < scenes.length)
                      onMove(i, delta);
                  }
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  dragPoint.current = { x: e.clientX, y: e.clientY };
                  sceneDrag.current = { id: scene.id, over: scene.id };
                  setDragging(scene.id);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!sceneDrag.current) return;
                  dragPoint.current = { x: e.clientX, y: e.clientY };
                  const hit = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>("[data-scene-id]")?.dataset.sceneId;
                  if (hit) {
                    sceneDrag.current.over = hit;
                    setOver(hit);
                  }
                }}
                onPointerUp={() => {
                  if (sceneDrag.current) {
                    move(sceneDrag.current.id, sceneDrag.current.over);
                    sceneDrag.current = null;
                    dragPoint.current = null;
                  }
                }}
                onPointerCancel={() => {
                  sceneDrag.current = null;
                  dragPoint.current = null;
                  setDragging(null);
                  setOver(null);
                }}
              >
                <GripVertical size={15} />
              </button>
              <input
                aria-label={`${i + 1}번 장면 이름`}
                value={scene.title}
                maxLength={100}
                onFocus={onRenameStart}
                onChange={(e) => onRename(scene.id, e.target.value)}
              />
              <button
                className="journey-script-button"
                aria-label={`${i + 1}번 장면 스크립트`}
                aria-expanded={scriptId === scene.id}
                data-has-script={!!scene.script?.trim()}
                data-tooltip={
                  scene.script?.trim()
                    ? "발표 스크립트 편집"
                    : "발표 스크립트 작성"
                }
                onClick={() =>
                  setScriptId(scriptId === scene.id ? null : scene.id)
                }
              >
                <ScrollText size={14} />
              </button>
              <button
                className="journey-delete-scene"
                title="장면 삭제"
                aria-label={`${i + 1}번 장면 삭제`}
                onClick={() => onDelete(scene.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
            {scriptId === scene.id && (
              <div className="journey-script-editor">
                <label>
                  발표 스크립트
                  <textarea
                    aria-label={`${i + 1}번 장면 발표 스크립트`}
                    value={scene.script || ""}
                    placeholder="이 장면에서 할 말과 강조할 내용을 적어 주세요."
                    maxLength={20_000}
                    rows={5}
                    onFocus={onRenameStart}
                    onChange={(event) =>
                      onScriptChange(scene.id, event.target.value)
                    }
                  />
                </label>
              </div>
            )}
          </article>
        ))}
      </div>
      {!scenes.length && (
        <div className="journey-empty">
          <Presentation size={27} />
          <p>
            첫 장면을 저장해
            <br />
            생각의 여정을 설계해 보세요.
          </p>
        </div>
      )}
    </div>
  );
}
