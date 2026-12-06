import { TextareaEditor } from "./TextareaEditor";
import {
  activeJourney,
  boardJourneys,
  journeyScenes,
  updateJourneyScenes,
  withJourneys,
} from "../lib/presentation";
import type { LucideIcon } from "lucide-react";
import {
  Check,
  Circle,
  Code2,
  Diamond,
  Triangle,
  ArrowBigRight,
  LayoutGrid,
  MoveUpRight,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import React from "react";
import type { createBoardCommands } from "../lib/board-commands";
import { mermaidDefault, templates } from "../lib/board-templates";
import type { Doc, Item, Kind, StoredBoard } from "../lib/board-types";
import { boardPalette as palette } from "../lib/colors";
import { type Panel, type Tool } from "../lib/editor-types";
import { uid } from "../lib/id";
import { readSavedAssets, type SavedAsset } from "../lib/saved-assets";
import type { Bounds } from "../lib/selection-geometry";
import type { PathAnchor } from "../lib/vector-path";
import { AssetLibrary } from "./AssetLibrary";
import { NodeContent } from "./BoardNodeContent";
import { MathPanel } from "./DeferredContent";
import { MermaidView } from "./MermaidView";
import { PresentationJourney } from "./PresentationJourney";
import { SavedAssetLibrary } from "./SavedAssetLibrary";
import { TemplatePreview } from "./TemplatePreview";

type Props = {
  panel:
    | "templates"
    | "saved-assets"
    | "icons"
    | "shapes"
    | "math"
    | "mermaid"
    | "boards"
    | "journey"
    | null;
  presentation: boolean;
  journeyPanelRef: React.RefObject<HTMLElement | null>;
  journeyPosition: { x: number; y: number };
  canvasRef: React.RefObject<HTMLDivElement | null>;
  journeyMove: React.RefObject<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>;
  setJourneyPosition: React.Dispatch<
    React.SetStateAction<{ x: number; y: number }>
  >;
  setJourneyOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setPanel: React.Dispatch<React.SetStateAction<Panel>>;
  doc: Doc;
  sceneIndex: number;
  sceneRegionMode: boolean;
  setSceneRegionMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSceneRegion: React.Dispatch<React.SetStateAction<Bounds | null>>;
  setPathDraft: React.Dispatch<React.SetStateAction<PathAnchor[]>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  viewportScene: () => { x: number; y: number; w: number; h: number };
  commit: ReturnType<typeof createBoardCommands>["commit"];
  setSceneIndex: React.Dispatch<React.SetStateAction<number>>;
  showScene: (index: number) => void;
  record: () => void;
  updateDocument: ReturnType<typeof createBoardCommands>["updateDocument"];
  startPresentation: (withJourney?: boolean) => void;
  boards: StoredBoard[];
  activeBoardId: string;
  activateBoard: (id: string, entries?: StoredBoard[]) => boolean;
  setDeleteBoardId: React.Dispatch<React.SetStateAction<string | null>>;
  setDraftTitle: React.Dispatch<React.SetStateAction<string>>;
  setBoardModal: React.Dispatch<React.SetStateAction<boolean>>;
  renameAssetId: string | null;
  savedAssets: SavedAsset[];
  selected: string[];
  saveSelectionAsset: () => void;
  addSavedAsset: (asset: SavedAsset) => void;
  storeAssets: (assets: SavedAsset[]) => boolean;
  search: string;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  templateFilter: string;
  setTemplateFilter: React.Dispatch<React.SetStateAction<string>>;
  addTemplate: (id: string) => void;
  color: string;
  setColor: React.Dispatch<React.SetStateAction<string>>;
  addNode: (
    type: Kind,
    extra?: Partial<Item>,
    position?: { x: number; y: number },
  ) => Item;
  notify: (s: string) => void;
  mathInput: string;
  setMathInput: React.Dispatch<React.SetStateAction<string>>;
  setMermaidInput: React.Dispatch<React.SetStateAction<string>>;
  mermaidInput: string;
};

export function BoardLibraryPanel({
  panel,
  presentation,
  journeyPanelRef,
  journeyPosition,
  canvasRef,
  journeyMove,
  setJourneyPosition,
  setJourneyOpen,
  setPanel,
  doc,
  sceneIndex,
  sceneRegionMode,
  setSceneRegionMode,
  setSceneRegion,
  setPathDraft,
  setTool,
  setSelected,
  viewportScene,
  commit,
  setSceneIndex,
  showScene,
  record,
  updateDocument,
  startPresentation,
  boards,
  activeBoardId,
  activateBoard,
  setDeleteBoardId,
  setDraftTitle,
  setBoardModal,
  renameAssetId,
  savedAssets,
  selected,
  saveSelectionAsset,
  addSavedAsset,
  storeAssets,
  search,
  setSearch,
  templateFilter,
  setTemplateFilter,
  addTemplate,
  color,
  setColor,
  addNode,
  notify,
  mathInput,
  setMathInput,
  setMermaidInput,
  mermaidInput,
}: Props) {
  return (
    <>
      {panel && !presentation && (
        <section
          ref={journeyPanelRef}
          style={
            panel === "journey"
              ? {
                  left: journeyPosition.x,
                  top: journeyPosition.y,
                  bottom: "auto",
                  maxHeight: Math.min(
                    720,
                    Math.max(
                      180,
                      (canvasRef.current?.clientHeight || 800) -
                        journeyPosition.y -
                        12,
                    ),
                  ),
                }
              : undefined
          }
          className={"library-panel canvas-overlay panel-" + panel}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className={
              "panel-header" +
              (panel === "journey" ? " journey-move-handle" : "")
            }
            onPointerDown={(e) => {
              if (
                panel !== "journey" ||
                e.button !== 0 ||
                (e.target as Element).closest("button")
              )
                return;
              e.preventDefault();
              e.stopPropagation();
              journeyMove.current = {
                x: e.clientX,
                y: e.clientY,
                left: journeyPosition.x,
                top: journeyPosition.y,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const m = journeyMove.current,
                canvas = canvasRef.current,
                el = journeyPanelRef.current;
              if (!m || !canvas || !el) return;
              e.stopPropagation();
              setJourneyPosition({
                x: Math.max(
                  12,
                  Math.min(
                    canvas.clientWidth - el.offsetWidth - 12,
                    m.left + e.clientX - m.x,
                  ),
                ),
                y: Math.max(
                  12,
                  Math.min(canvas.clientHeight - 192, m.top + e.clientY - m.y),
                ),
              });
            }}
            onPointerUp={(e) => {
              if (journeyMove.current) {
                e.stopPropagation();
                journeyMove.current = null;
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => {
              journeyMove.current = null;
            }}
          >
            <div>
              {panel !== "journey" && (
                <span className="eyebrow">YOUR NEXT POSSIBILITY</span>
              )}
              <h2>
                {panel === "templates"
                  ? "시작을 도와줄 템플릿"
                  : panel === "saved-assets"
                    ? "내 에셋"
                    : panel === "icons"
                      ? "생각을 표현하는 모양"
                      : panel === "math"
                        ? "수식과 그래프"
                        : panel === "mermaid"
                          ? "코드로 그리는 다이어그램"
                          : panel === "journey"
                            ? "발표 여정"
                            : panel === "boards"
                              ? "나의 보드"
                              : "기본 도형"}
              </h2>
            </div>
            <button
              className="icon-button"
              title="닫기"
              onClick={() => {
                if (panel === "journey") setJourneyOpen(false);
                setPanel(null);
              }}
            >
              <X size={18} />
            </button>
          </div>
          {panel === "journey" && (
            <PresentationJourney
              key={activeJourney(doc)?.id || "empty"}
              scenes={journeyScenes(doc)}
              journeys={boardJourneys(doc)}
              activeJourneyId={activeJourney(doc)?.id}
              onSelectJourney={(id) => {
                commit((d) => withJourneys(d, boardJourneys(d), id));
              }}
              onAddJourney={(duplicate) => {
                const id = uid();
                commit((d) => {
                  const journeys = boardJourneys(d),
                    active = activeJourney(d);
                  return withJourneys(
                    d,
                    [
                      ...journeys,
                      {
                        id,
                        title:
                          duplicate && active
                            ? `${active.title.slice(0, 94)} 복사본`
                            : `발표 여정 ${journeys.length + 1}`,
                        scenes:
                          duplicate && active
                            ? active.scenes.map((scene) => ({
                                ...scene,
                                id: uid(),
                              }))
                            : [],
                      },
                    ],
                    id,
                  );
                });
              }}
              onRenameJourney={(title) =>
                updateDocument((d) => {
                  const active = activeJourney(d);
                  if (!active) return d;
                  return withJourneys(
                    d,
                    boardJourneys(d).map((journey) =>
                      journey.id === active.id
                        ? { ...journey, title }
                        : journey,
                    ),
                    active.id,
                  );
                })
              }
              onDeleteJourney={() =>
                commit((d) => {
                  const journeys = boardJourneys(d).filter(
                    (journey) => journey.id !== activeJourney(d)?.id,
                  );
                  return withJourneys(d, journeys, journeys[0]?.id);
                })
              }
              doc={doc}
              renderNode={(node) => (
                <NodeContent
                  node={node}
                  defaultFont={doc.font}
                  defaultFontSize={doc.fontSize}
                  boardColor={doc.background?.color}
                  onTaskToggle={() => {}}
                />
              )}
              current={sceneIndex}
              regionMode={sceneRegionMode}
              onRegionCapture={() => {
                setSceneRegionMode((v) => !v);
                setSceneRegion(null);
                setPathDraft([]);
                setTool("select");
                setSelected([]);
              }}
              onCapture={() => {
                const scene = {
                  id: uid(),
                  title: `장면 ${journeyScenes(doc).length + 1}`,
                  ...viewportScene(),
                };
                commit((d) =>
                  updateJourneyScenes(d, [...journeyScenes(d), scene]),
                );
                setSceneIndex(journeyScenes(doc).length);
              }}
              onPreview={showScene}
              onRenameStart={record}
              onRename={(id, title) =>
                updateDocument((d) =>
                  updateJourneyScenes(
                    d,
                    journeyScenes(d).map((s) =>
                      s.id === id ? { ...s, title } : s,
                    ),
                  ),
                )
              }
              onMove={(index, delta) => {
                const scenes = [...journeyScenes(doc)];
                const [moved] = scenes.splice(index, 1);
                scenes.splice(index + delta, 0, moved);
                commit((d) => updateJourneyScenes(d, scenes));
                setSceneIndex(index + delta);
              }}
              onDelete={(id) =>
                commit((d) =>
                  updateJourneyScenes(
                    d,
                    journeyScenes(d).filter((s) => s.id !== id),
                  ),
                )
              }
              onStart={() => startPresentation(true)}
            />
          )}
          {panel === "boards" && (
            <div className="saved-boards-panel">
              <p className="panel-description">
                {boards.length}개의 보드 · 이 브라우저에 저장됨
              </p>
              {boards.map((board) => (
                <div className="saved-board-row" key={board.id}>
                  <button
                    className={board.id === activeBoardId ? "active" : ""}
                    onClick={() => {
                      if (board.id === activeBoardId) setPanel(null);
                      else activateBoard(board.id);
                    }}
                  >
                    <LayoutGrid size={18} />
                    <span>
                      {board.id === activeBoardId ? doc.title : board.doc.title}
                      <small>
                        {
                          (board.id === activeBoardId ? doc : board.doc).nodes
                            .length
                        }
                        개의 요소
                      </small>
                    </span>
                    {board.id === activeBoardId && <Check size={14} />}
                  </button>
                  <button
                    className="delete-board-button"
                    title="보드 삭제"
                    aria-label={`${board.id === activeBoardId ? doc.title : board.doc.title} 보드 삭제`}
                    onClick={() => setDeleteBoardId(board.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button
                className="create-board-action"
                onClick={() => {
                  setPanel(null);
                  setDraftTitle("새로운 생각");
                  setBoardModal(true);
                }}
              >
                <Plus size={16} />새 보드 만들기
              </button>
            </div>
          )}
          {panel === "saved-assets" && (
            <SavedAssetLibrary
              editingId={renameAssetId}
              assets={savedAssets}
              selectedCount={selected.length}
              onSave={saveSelectionAsset}
              onInsert={addSavedAsset}
              onRename={(id, name) =>
                storeAssets(
                  readSavedAssets().map((a) =>
                    a.id === id ? { ...a, name } : a,
                  ),
                )
              }
              onDelete={(id) =>
                storeAssets(readSavedAssets().filter((a) => a.id !== id))
              }
              renderNode={(node) => (
                <NodeContent
                  node={node}
                  defaultFont={doc.font}
                  defaultFontSize={doc.fontSize}
                  boardColor={doc.background?.color}
                  onTaskToggle={() => {}}
                />
              )}
            />
          )}
          {panel === "templates" && (
            <>
              <p className="panel-description">
                빈 캔버스가 막막할 때, 좋은 출발점이 되어 줄게요.
              </p>
              <div className="search-box">
                <Search size={16} />
                <input
                  placeholder="템플릿 검색"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <kbd>⌕</kbd>
              </div>
              <div className="filter-tabs">
                {["전체", "아이디어", "계획", "분석"].map((f) => (
                  <button
                    className={templateFilter === f ? "active" : ""}
                    key={f}
                    onClick={() => setTemplateFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="template-grid">
                {templates
                  .filter(
                    (t) =>
                      (templateFilter === "전체" ||
                        t.category === templateFilter) &&
                      (t.name + t.desc).includes(search),
                  )
                  .map((t) => (
                    <button
                      className="template-card"
                      key={t.id}
                      onClick={() => addTemplate(t.id)}
                    >
                      <div
                        className={"template-preview preview-" + t.id}
                        style={{ background: t.color }}
                      >
                        <TemplatePreview id={t.id} />
                        <span className="template-add">
                          <Plus size={17} />
                        </span>
                      </div>
                      <strong>{t.name}</strong>
                      <span>{t.desc}</span>
                    </button>
                  ))}
              </div>
              <p className="panel-hint">
                <Plus size={13} />
                템플릿을 선택하면 현재 보드에 추가됩니다.
              </p>
            </>
          )}
          {panel === "icons" && (
            <AssetLibrary
              onOpenSaved={() => setPanel("saved-assets")}
              colors={palette.slice(1, 7)}
              color={color}
              onColor={setColor}
              onAdd={(asset, label) => {
                addNode("icon", {
                  ...asset,
                  text: "",
                  color: asset.emoji ? "#ffffff" : (asset.color ?? color),
                });
                notify(label + " 에셋을 추가했어요.");
              }}
            />
          )}
          {panel === "shapes" && (
            <>
              <p className="panel-description">
                모양을 한 번 선택하면 보드 중앙에 추가됩니다.
              </p>
              <div className="shape-grid">
                {(
                  [
                    { id: "rect", icon: Square, label: "사각형" },
                    { id: "ellipse", icon: Circle, label: "원" },
                    { id: "diamond", icon: Diamond, label: "마름모" },
                    { id: "triangle", icon: Triangle, label: "삼각형" },
                    { id: "arrow", icon: ArrowBigRight, label: "화살표" },
                  ] as { id: Kind; icon: LucideIcon; label: string }[]
                ).map((s) => (
                  <button
                    key={s.id}
                    aria-label={s.label + " 추가"}
                    title={s.label + " 추가"}
                    onClick={() => {
                      addNode(s.id);
                      setPanel(null);
                    }}
                  >
                    <s.icon size={30} strokeWidth={1.3} />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
              <p className="field-label">채우기 색상</p>
              <div className="color-palette">
                {palette.map((c) => (
                  <button
                    key={c}
                    style={{ background: c }}
                    title={c}
                    className={color === c ? "chosen" : ""}
                    onClick={() => setColor(c)}
                  >
                    {color === c && <Check size={14} />}
                  </button>
                ))}
              </div>
              <p className="panel-hint">
                <MoveUpRight size={13} />C 키로 요소 사이를 연결할 수 있어요.
              </p>
            </>
          )}
          {panel === "math" && (
            <MathPanel
              mathInput={mathInput}
              setMathInput={setMathInput}
              onAdd={(type, text) => {
                addNode(type, { text });
                setPanel(null);
              }}
            />
          )}
          {panel === "mermaid" && (
            <>
              <p className="panel-description">
                구조는 코드로, 아이디어는 한눈에.
              </p>
              <div className="example-chips">
                {["플로차트", "시퀀스", "마인드맵"].map((s, i) => (
                  <button
                    key={s}
                    onClick={() =>
                      setMermaidInput(
                        [
                          mermaidDefault,
                          "sequenceDiagram\n  사용자->>앱: 아이디어 기록\n  앱->>브라우저: 자동 저장\n  브라우저-->>사용자: 저장 완료",
                          "mindmap\n  root((새로운 생각))\n    발견\n      관찰\n      질문\n    연결\n    실행",
                        ][i],
                      )
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
              <TextareaEditor
                className="code-editor"
                aria-label="Mermaid 코드"
                value={mermaidInput}
                onValueChange={setMermaidInput}
                spellCheck={false}
              />
              <div className="mermaid-preview">
                <MermaidView
                  source={mermaidInput}
                  font={doc.font}
                  fontSize={doc.fontSize}
                />
              </div>
              <button
                className="primary-button full-width"
                onClick={() => {
                  addNode("mermaid", { text: mermaidInput });
                  setPanel(null);
                }}
              >
                <Plus size={15} />
                다이어그램 추가
              </button>
              <p className="panel-hint">
                <Code2 size={13} />
                Mermaid 문법으로 자유롭게 표현하세요.
              </p>
            </>
          )}
        </section>
      )}
    </>
  );
}
