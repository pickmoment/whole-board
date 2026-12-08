import { ReorderableBoardList } from "./ReorderableBoardList";
import {
  Box,
  CircleHelp,
  Cloud,
  LayoutGrid,
  FileText,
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

import type { DriveRegistrations } from "../lib/drive-settings";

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
  reorderBoards: (fromId: string, toId: string) => boolean;
  driveRegistrations: DriveRegistrations;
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
  reorderBoards,
  driveRegistrations,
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
        <button
          className="sidebar-create-board"
          title="새 보드 만들기"
          aria-label="새 보드 만들기"
          onClick={() => {
            setBoardModal(true);
            setDraftTitle("새로운 생각");
          }}
        >
          <Plus size={17} />
          <span>새 보드</span>
        </button>
        <div className="side-section-label sidebar-boards-heading">
          <button
            data-panel-trigger
            aria-label="모든 보드 보기"
            title="모든 보드 보기"
            aria-expanded={panel === "boards"}
            onClick={() => openPanel("boards")}
          >
            <span>보드</span>
            <span className="sidebar-board-count">{boards.length}</span>
            <LayoutGrid size={13} aria-hidden="true" />
          </button>
        </div>
        <ReorderableBoardList
          className="board-list"
          boards={boards}
          onReorder={reorderBoards}
          titleFor={(board) =>
            board.id === activeBoardId ? doc.title : board.doc.title
          }
        >
          {(board) => (
            <>
              <button
                data-board-order-target
                aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                draggable={false}
                className={
                  "board-nav " + (board.id === activeBoardId ? "active" : "")
                }
                aria-current={board.id === activeBoardId ? "page" : undefined}
                title={board.id === activeBoardId ? doc.title : board.doc.title}
                aria-label={
                  board.id === activeBoardId ? doc.title : board.doc.title
                }
                onClick={() => {
                  if (board.id === activeBoardId) {
                    setPanel(null);
                    fit();
                  } else activateBoard(board.id);
                }}
              >
                <span className="board-preview">
                  {driveRegistrations[board.id] ? (
                    <Cloud
                      size={16}
                      role="img"
                      aria-label="Google Drive 연결됨"
                    >
                      <title>Google Drive 연결됨</title>
                    </Cloud>
                  ) : (
                    <FileText size={16} aria-hidden="true" />
                  )}
                </span>
                <span>
                  {board.id === activeBoardId ? doc.title : board.doc.title}
                </span>
              </button>
              <button
                className="delete-board-button"
                aria-label={`${board.id === activeBoardId ? doc.title : board.doc.title} 보드 삭제`}
                title="보드 삭제"
                onClick={() => setDeleteBoardId(board.id)}
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </ReorderableBoardList>
        <nav className="side-nav sidebar-library-nav" aria-label="라이브러리">
          <button
            className={"nav-button " + (panel === "templates" ? "active" : "")}
            data-panel-trigger
            aria-label="템플릿 라이브러리"
            aria-expanded={panel === "templates"}
            onClick={() => openPanel("templates")}
          >
            <Shapes size={17} />
            <span>템플릿</span>
          </button>
        </nav>
        <section
          className={
            "sidebar-assets" + (assetDropActive ? " asset-drop-active" : "")
          }
          aria-label="내 보관함"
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
              className={panel === "saved-assets" ? "active" : undefined}
              data-panel-trigger
              aria-label="내 보관함"
              aria-expanded={panel === "saved-assets"}
              onClick={() => openPanel("saved-assets")}
            >
              <Box size={17} />내 보관함{" "}
              {savedAssets.length > 0 && <span>{savedAssets.length}</span>}
            </button>
            {selected.length > 0 && (
              <button
                title="선택 항목을 내 보관함에 저장"
                aria-label="선택 항목을 내 보관함에 저장"
                onClick={saveSelectionAsset}
              >
                저장
              </button>
            )}
          </div>
          {savedAssets.slice(0, 5).map((asset) => (
            <div className="sidebar-asset-row" key={asset.id}>
              <button
                className="sidebar-asset"
                title={`${asset.name} 보드에 추가`}
                onClick={() => addSavedAsset(asset)}
              >
                <SavedAssetIcon asset={asset} />
                <span>{asset.name || "이름 없는 항목"}</span>
              </button>
              <button
                className="sidebar-asset-rename"
                aria-label={`${asset.name} 항목 이름 수정`}
                title="항목 이름 수정"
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
                aria-label={`${asset.name} 보관함에서 삭제`}
                title="보관함에서 삭제"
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
          {(assetDropActive || !!selected.length) && (
            <p>
              {assetDropActive
                ? "놓아서 내 보관함에 저장"
                : "선택 항목을 끌어 놓거나 저장하세요"}
            </p>
          )}
          {savedAssets.length > 5 && (
            <button
              className="sidebar-assets-more"
              data-panel-trigger
              aria-label="보관함 모두 보기"
              aria-expanded={panel === "saved-assets"}
              onClick={() => openPanel("saved-assets")}
            >
              모두 보기
            </button>
          )}
        </section>
        <div className="sidebar-bottom">
          <button
            className="sidebar-footer"
            title="도움말"
            onClick={() => setHelp(true)}
          >
            <span>
              <CircleHelp size={16} />
              도움말 · 단축키
            </span>
            <kbd>?</kbd>
          </button>
          <span className="sidebar-local-status">
            <span className="status-dot" />
            브라우저에 자동 저장
          </span>
        </div>
      </aside>
    </>
  );
}
