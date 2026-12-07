import {
  ArrowUpRight,
  Box,
  Check,
  CircleHelp,
  LayoutGrid,
  LockKeyhole,
  Pencil,
  Plus,
  Shapes,
  Trash2,
} from "lucide-react";
import React from "react";
import type { Doc, Item, StoredBoard } from "../lib/board-types";
import type { AIReview } from "../lib/editor-types";
import { type Panel } from "../lib/editor-types";
import {
  ASSET_SELECTION_TYPE,
  readSavedAssets,
  type SavedAsset,
} from "../lib/saved-assets";
import { SavedAssetIcon } from "./SavedAssetIcon";

type Props = {
  aiPreview: AIReview | null;
  contentEditorId: string | null;
  newChart: boolean;
  editingNode: Item | undefined;
  fit: (nodes?: Item[]) => void;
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
  openPanel: (p: Panel) => void;
  boards: StoredBoard[];
  setBoardModal: React.Dispatch<React.SetStateAction<boolean>>;
  setDraftTitle: React.Dispatch<React.SetStateAction<string>>;
  activeBoardId: string;
  setPanel: React.Dispatch<React.SetStateAction<Panel>>;
  activateBoard: (id: string, entries?: StoredBoard[]) => boolean;
  doc: Doc;
  setDeleteBoardId: React.Dispatch<React.SetStateAction<string | null>>;
  assetDropActive: boolean;
  saveSelectionAsset: () => void;
  savedAssets: SavedAsset[];
  selected: string[];
  addSavedAsset: (asset: SavedAsset) => void;
  setRenameAssetId: React.Dispatch<React.SetStateAction<string | null>>;
  storeAssets: (assets: SavedAsset[]) => boolean;
  notify: (s: string) => void;
  setHelp: React.Dispatch<React.SetStateAction<boolean>>;
};

export function BoardSidebar({
  aiPreview,
  contentEditorId,
  newChart,
  editingNode,
  fit,
  panel,
  openPanel,
  boards,
  setBoardModal,
  setDraftTitle,
  activeBoardId,
  setPanel,
  activateBoard,
  doc,
  setDeleteBoardId,
  assetDropActive,
  saveSelectionAsset,
  savedAssets,
  selected,
  addSavedAsset,
  setRenameAssetId,
  storeAssets,
  notify,
  setHelp,
}: Props) {
  return (
    <>
      <aside
        className="sidebar"
        aria-label="워크스페이스"
        inert={
          !!aiPreview ||
          !!contentEditorId ||
          newChart ||
          panel === "math" ||
          panel === "mermaid" ||
          ["canvas", "mermaid", "chart", "math", "graph", "flashcard"].includes(
            editingNode?.type ?? "",
          )
        }
      >
        <a
          title="Whole Board — 모든 생각을 펼치는 하나의 보드"
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            fit();
          }}
        >
          <span className="brand-symbol">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>
            Whole Board<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="workspace-switch">
          <span className="workspace-symbol">S</span>
          <div>
            <strong>나의 생각 공간</strong>
            <span>개인 워크스페이스</span>
          </div>
          <LockKeyhole size={13} />
        </div>
        <div className="side-nav">
          <button
            className={
              !panel || panel === "boards" ? "nav-button active" : "nav-button"
            }
            data-panel-trigger
            aria-expanded={panel === "boards"}
            onClick={() => openPanel("boards")}
          >
            <LayoutGrid size={17} />
            <span>나의 보드</span>
            <span className="nav-count">{boards.length}</span>
          </button>
          <button
            className={"nav-button " + (panel === "templates" ? "active" : "")}
            data-panel-trigger
            aria-expanded={panel === "templates"}
            onClick={() => openPanel("templates")}
          >
            <Shapes size={17} />
            <span>템플릿 라이브러리</span>
          </button>
        </div>
        <div className="side-section-label">
          저장된 보드
          <button
            className="tiny-button"
            title="새 보드 만들기"
            aria-label="새 보드 만들기"
            onClick={() => {
              setBoardModal(true);
              setDraftTitle("새로운 생각");
            }}
          >
            <Plus size={15} />
          </button>
        </div>
        <div className="board-list" aria-label="저장된 보드">
          {boards.map((board) => (
            <div className="saved-board-row" key={board.id}>
              <button
                className={
                  "board-nav " + (board.id === activeBoardId ? "active" : "")
                }
                aria-current={board.id === activeBoardId ? "page" : undefined}
                title={board.id === activeBoardId ? doc.title : board.doc.title}
                onClick={() => {
                  if (board.id === activeBoardId) {
                    setPanel(null);
                    fit();
                  } else activateBoard(board.id);
                }}
              >
                <span className="board-preview">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  {board.id === activeBoardId ? doc.title : board.doc.title}
                </span>
                {board.id === activeBoardId && <Check size={13} />}
              </button>
              <button
                className="delete-board-button"
                aria-label={`${board.id === activeBoardId ? doc.title : board.doc.title} 보드 삭제`}
                title="보드 삭제"
                onClick={() => setDeleteBoardId(board.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <section
          className={
            "sidebar-assets" + (assetDropActive ? " asset-drop-active" : "")
          }
          aria-label="내 에셋 보관함"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(ASSET_SELECTION_TYPE)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          }}
          onDrop={(e) => {
            if (e.dataTransfer.types.includes(ASSET_SELECTION_TYPE)) {
              e.preventDefault();
              saveSelectionAsset();
            }
          }}
        >
          <div className="sidebar-assets-heading">
            <button
              data-panel-trigger
              onClick={() => openPanel("saved-assets")}
            >
              <Box size={13} />내 에셋 <span>{savedAssets.length}</span>
            </button>
            <button
              disabled={!selected.length}
              title="선택 항목을 내 에셋에 저장"
              aria-label="선택 항목을 내 에셋에 저장"
              onClick={saveSelectionAsset}
            >
              저장
            </button>
          </div>
          {savedAssets.slice(0, 5).map((asset) => (
            <div className="sidebar-asset-row" key={asset.id}>
              <button
                className="sidebar-asset"
                title={`${asset.name} 에셋 추가`}
                onClick={() => addSavedAsset(asset)}
              >
                <SavedAssetIcon asset={asset} />
                <span>{asset.name || "이름 없는 에셋"}</span>
              </button>
              <button
                className="sidebar-asset-rename"
                aria-label={`${asset.name} 에셋 이름 수정`}
                title="에셋 이름 수정"
                data-panel-trigger
                onClick={() => {
                  setPanel("saved-assets");
                  setRenameAssetId(asset.id);
                }}
              >
                <Pencil size={12} />
              </button>
              <button
                className="sidebar-asset-delete"
                aria-label={`${asset.name} 에셋 삭제`}
                title="에셋 삭제"
                onClick={() =>
                  storeAssets(
                    readSavedAssets().filter((item) => item.id !== asset.id),
                  )
                }
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          {(!savedAssets.length || !!selected.length) && (
            <p>
              {assetDropActive
                ? "놓아서 내 에셋에 저장"
                : "선택 항목을 끌어 놓거나 저장"}
            </p>
          )}
          {savedAssets.length > 5 && (
            <button
              className="sidebar-assets-more"
              data-panel-trigger
              onClick={() => openPanel("saved-assets")}
            >
              모두 보기
            </button>
          )}
        </section>
        <div className="sidebar-bottom">
          <button
            className="storage-info"
            onClick={() =>
              notify(
                "서버 없이 동작합니다. 보드는 이 브라우저에 저장되며 JSON으로 백업할 수 있어요.",
              )
            }
          >
            <span className="status-dot" />
            <span>이 기기에 안전하게 저장</span>
            <CircleHelp size={13} />
          </button>
          <button
            className="sidebar-footer"
            title="도움말"
            onClick={() => setHelp(true)}
          >
            <span>
              <CircleHelp size={14} />
              도움말 · 단축키
            </span>
            <span>
              <ArrowUpRight size={13} />
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
