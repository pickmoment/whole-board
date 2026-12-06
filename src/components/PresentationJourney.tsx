import { useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Plus,
  Presentation,
  Trash2,
  Scan,
  GripVertical,
  Copy,
  Monitor,
} from "lucide-react";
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
  onMove,
  onDelete,
  onStart,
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
  onMove: (index: number, delta: number) => void;
  onDelete: (id: string) => void;
  onStart: () => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null),
    [over, setOver] = useState<string | null>(null),
    touchDrag = useRef<{ id: string; over: string } | null>(null);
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
      <div className="journey-manager">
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
          <div className="journey-capture-actions">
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
            <button
              className="primary-button"
              aria-label={`${scenes.length}개 장면으로 발표 시작`}
              title="발표 시작"
              disabled={!scenes.length}
              onClick={onStart}
            >
              <Presentation size={14} />
            </button>
          </div>
        </div>
      </div>
      {regionMode && (
        <p className="journey-region-hint" role="status">
          보드 위에서 원하는 범위를 드래그하세요. Esc로 영역 지정을 취소합니다.
        </p>
      )}
      <div className="journey-scenes">
        {scenes.map((scene, i) => (
          <article
            key={scene.id}
            data-scene-id={scene.id}
            className={`journey-scene ${i === current ? "active " : ""}${dragging === scene.id ? "dragging " : ""}${over === scene.id && dragging !== scene.id ? "drag-over" : ""}`}
            onDragOver={(e) => {
              if (
                !dragging &&
                !e.dataTransfer.types.includes(
                  "application/x-whole-board-scene",
                )
              )
                return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setOver(scene.id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const id =
                e.dataTransfer.getData("application/x-whole-board-scene") ||
                dragging;
              if (id) move(id, scene.id);
            }}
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
                draggable
                aria-label={`${i + 1}번 장면 순서 이동`}
                title="드래그하여 순서 변경 · Alt+↑↓"
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    "application/x-whole-board-scene",
                    scene.id,
                  );
                  e.dataTransfer.effectAllowed = "move";
                  setDragging(scene.id);
                }}
                onDragEnd={() => {
                  setDragging(null);
                  setOver(null);
                }}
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
                  if (e.pointerType !== "touch") return;
                  e.preventDefault();
                  touchDrag.current = { id: scene.id, over: scene.id };
                  setDragging(scene.id);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!touchDrag.current) return;
                  const hit = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>("[data-scene-id]")?.dataset.sceneId;
                  if (hit) {
                    touchDrag.current.over = hit;
                    setOver(hit);
                  }
                }}
                onPointerUp={() => {
                  if (touchDrag.current) {
                    move(touchDrag.current.id, touchDrag.current.over);
                    touchDrag.current = null;
                  }
                }}
                onPointerCancel={() => {
                  touchDrag.current = null;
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
                className="journey-delete-scene"
                title="장면 삭제"
                aria-label={`${i + 1}번 장면 삭제`}
                onClick={() => onDelete(scene.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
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
      {!!scenes.length && (
        <p className="panel-hint">발표: ← → · Space · Home/End · Esc 종료</p>
      )}
    </div>
  );
}
