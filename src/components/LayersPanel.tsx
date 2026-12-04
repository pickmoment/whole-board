import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ScanEye,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Merge,
  LockKeyhole,
  Scan,
  Plus,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import type { BoardLayer, Doc } from "../lib/board-types";
import {
  boardLayers,
  itemLayer,
  layerDisplayOpacity,
  layerViewState,
  layerOpacityChange,
  cycleLayerVisibility,
} from "../lib/board-layers";

function LayerName({
  layer,
  onActivate,
  onRename,
}: {
  layer: BoardLayer;
  onActivate: () => void;
  onRename: (name: string) => void;
}) {
  const [draft, setDraft] = useState(layer.name);
  const cancelled = useRef(false);
  useEffect(() => setDraft(layer.name), [layer.name]);
  return (
    <input
      aria-label={`${layer.name} 이름`}
      value={draft}
      maxLength={100}
      onFocus={() => {
        cancelled.current = false;
        onActivate();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (cancelled.current) return;
        const name = draft.trim() || layer.name;
        setDraft(name);
        if (name !== layer.name) onRename(name);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.stopPropagation();
          cancelled.current = true;
          setDraft(layer.name);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function LayerOpacity({
  layer,
  onStart,
  onChange,
}: {
  layer: BoardLayer;
  onStart: () => void;
  onChange: (id: string, patch: Partial<BoardLayer>, history?: boolean) => void;
}) {
  const pointerEditing = useRef(false);
  const opacity = Math.round(layerDisplayOpacity(layer) * 100);
  const state = layerViewState(layer);
  const next = cycleLayerVisibility(layer);
  const nextAction =
    state === "hidden"
      ? "이전 불투명도로 보기"
      : next.visibility === "hidden"
        ? "숨기기"
        : next.opacity === 1
          ? "선명하게 보기"
          : "흐리게 보기";
  return (
    <div
      className="layer-opacity-control"
      role="group"
      aria-label={`${layer.name} 보기 상태`}
    >
      <button
        className="layer-visibility-toggle"
        aria-label={`${layer.name} 보기 상태 전환`}
        title={nextAction}
        aria-pressed={
          state === "hidden" ? false : state === "dimmed" ? "mixed" : true
        }
        data-visibility-state={state}
        onClick={() => onChange(layer.id, next)}
      >
        {state === "hidden" ? (
          <EyeOff size={15} aria-hidden="true" />
        ) : (
          <Eye
            size={15}
            opacity={state === "dimmed" ? 0.4 : 1}
            aria-hidden="true"
          />
        )}
      </button>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={opacity}
        aria-label={`${layer.name} 불투명도`}
        onPointerDown={() => {
          pointerEditing.current = true;
          onStart();
        }}
        onPointerUp={() => {
          pointerEditing.current = false;
        }}
        onPointerCancel={() => {
          pointerEditing.current = false;
        }}
        onLostPointerCapture={() => {
          pointerEditing.current = false;
        }}
        onBlur={() => {
          pointerEditing.current = false;
        }}
        onChange={(e) =>
          onChange(
            layer.id,
            layerOpacityChange(layer, Number(e.target.value) / 100),
            !pointerEditing.current,
          )
        }
      />
    </div>
  );
}

export function LayersPanel({
  doc,
  activeId,
  selectedCount,
  onActivate,
  onAdd,
  onChange,
  onChangeStart,
  onSolo,
  onUnlockOnly,
  onReorder,
  onDelete,
  onMergeDown,
  onMoveSelection,
  onClose,
}: {
  doc: Doc;
  activeId: string;
  selectedCount: number;
  onActivate: (id: string) => void;
  onAdd: () => void;
  onChange: (id: string, patch: Partial<BoardLayer>, history?: boolean) => void;
  onChangeStart: () => void;
  onSolo: (id: string) => void;
  onUnlockOnly: (id: string) => void;
  onReorder: (id: string, targetId: string) => void;
  onDelete: (id: string) => void;
  onMergeDown: (id: string) => void;
  onMoveSelection: (id: string) => void;
  onClose: () => void;
}) {
  const layers = boardLayers(doc);
  const move = useRef<{
    id: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const finishMove = () => {
    move.current = null;
    setDraggingId(null);
    setDropId(null);
  };
  return (
    <section
      className="layers-panel canvas-overlay"
      aria-label="레이어 관리"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <header>
        <strong>
          <Layers size={16} /> 레이어 <small>{layers.length}</small>
        </strong>
        <button aria-label="레이어 패널 닫기" onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <p className="layers-hint">선택한 레이어에 새 요소가 추가됩니다.</p>
      <div className="layers-list">
        {[...layers].reverse().map((layer) => {
          const count = doc.nodes.filter(
            (node) => itemLayer(doc, node).id === layer.id,
          ).length;
          const index = layers.findIndex((entry) => entry.id === layer.id);
          return (
            <div
              key={layer.id}
              className={`layer-row ${activeId === layer.id ? "is-active" : ""} ${draggingId === layer.id ? "is-dragging" : ""} ${dropId === layer.id ? "is-drop-target" : ""}`}
              data-layer-id={layer.id}
            >
              <div className="layer-row-heading">
                <button
                  className="layer-activate layer-drag-handle"
                  aria-label={`${layer.name} 선택`}
                  aria-pressed={activeId === layer.id}
                  title="드래그로 순서 변경 · Alt+↑↓"
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    suppressClick.current = false;
                    onActivate(layer.id);
                    move.current = {
                      id: layer.id,
                      x: e.clientX,
                      y: e.clientY,
                      moved: false,
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const current = move.current;
                    if (!current) return;
                    if (
                      !current.moved &&
                      Math.hypot(e.clientX - current.x, e.clientY - current.y) <
                        5
                    )
                      return;
                    current.moved = true;
                    setDraggingId(current.id);
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>(".layer-row")?.dataset.layerId;
                    setDropId(target && target !== current.id ? target : null);
                    const panel =
                      e.currentTarget.closest<HTMLElement>(".layers-panel");
                    if (panel) {
                      const box = panel.getBoundingClientRect();
                      if (e.clientY < box.top + 32) panel.scrollTop -= 12;
                      else if (e.clientY > box.bottom - 32)
                        panel.scrollTop += 12;
                    }
                  }}
                  onPointerUp={(e) => {
                    const current = move.current;
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>(".layer-row")?.dataset.layerId;
                    suppressClick.current = !!current?.moved;
                    if (current?.moved && target && target !== current.id)
                      onReorder(current.id, target);
                    finishMove();
                  }}
                  onPointerCancel={finishMove}
                  onLostPointerCapture={finishMove}
                  onClick={() => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    onActivate(layer.id);
                  }}
                  onKeyDown={(e) => {
                    if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key))
                      return;
                    e.preventDefault();
                    e.stopPropagation();
                    const target =
                      layers[index + (e.key === "ArrowUp" ? 1 : -1)];
                    if (target) onReorder(layer.id, target.id);
                  }}
                >
                  <GripVertical size={16} />
                </button>
                <LayerName
                  layer={layer}
                  onActivate={() => onActivate(layer.id)}
                  onRename={(name) => onChange(layer.id, { name })}
                />
                <small>{count}</small>
                <button
                  className="layer-lock-button"
                  aria-label={`${layer.name} ${layer.locked ? "잠금 해제" : "잠금"}`}
                  title={layer.locked ? "잠금 해제" : "잠금"}
                  aria-pressed={layer.locked}
                  onClick={() => onChange(layer.id, { locked: !layer.locked })}
                >
                  {layer.locked ? (
                    <LockKeyhole size={15} />
                  ) : (
                    <Unlock size={15} />
                  )}
                </button>
                <button
                  aria-label={`${layer.name}만 잠금 해제`}
                  title="이 레이어만 열기 · 나머지 레이어 잠금"
                  onClick={() => onUnlockOnly(layer.id)}
                >
                  <Scan size={15} aria-hidden="true">
                    <rect x="7" y="11" width="10" height="7" rx="1.5" />
                    <path d="M9 11V8a3 3 0 0 1 5.6-1.5" />
                  </Scan>
                </button>
                <button
                  aria-label={`${layer.name}만 보기`}
                  title="이 레이어만 보기"
                  onClick={() => onSolo(layer.id)}
                >
                  <ScanEye size={15} />
                </button>
              </div>
              <div className="layer-row-controls">
                <LayerOpacity
                  layer={layer}
                  onStart={onChangeStart}
                  onChange={onChange}
                />
                {selectedCount > 0 && (
                  <button
                    className="layer-move-selection"
                    aria-label={`선택한 ${selectedCount}개를 이 레이어로 이동`}
                    title={`선택한 ${selectedCount}개를 이 레이어로 이동`}
                    disabled={layer.locked || layerDisplayOpacity(layer) === 0}
                    onClick={() => onMoveSelection(layer.id)}
                  >
                    <ArrowDownToLine size={14} />
                  </button>
                )}
                <button
                  aria-label={`${layer.name} 아래 레이어와 통합`}
                  title="아래 레이어와 통합 · 아래 레이어의 보기 설정 적용"
                  disabled={
                    index === 0 || layer.locked || layers[index - 1]?.locked
                  }
                  onClick={() => onMergeDown(layer.id)}
                >
                  <Merge size={14} />
                </button>
                <button
                  aria-label={`${layer.name} 삭제`}
                  title={`레이어와 요소 ${count}개 삭제 · 실행 취소 가능`}
                  disabled={layers.length === 1 || layer.locked}
                  onClick={() => onDelete(layer.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button
        className="layer-add"
        disabled={layers.length >= 100}
        onClick={onAdd}
      >
        <Plus size={15} /> 레이어 추가
      </button>
      <p className="layers-hint">
        불투명도 0%는 숨김, 100%는 선명하게 보기입니다. 중간값으로 흐리게 볼 수
        있어요.
      </p>
    </section>
  );
}
