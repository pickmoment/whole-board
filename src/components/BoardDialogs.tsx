import { isMultilineCalculation } from "../lib/math-calculation";
import { readMathWorksheet } from "../lib/math-worksheet";
import { MathEditor } from "./MathEditor";
import { NewItemDialog } from "./NewItemDialog";
import {
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "../lib/board-defaults";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Check,
  Cloud,
  CloudDownload,
  Copy,
  Keyboard,
  LayoutGrid,
  Link,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import React from "react";
import type { createBoardCommands } from "../lib/board-commands";
import type { Doc, Item, Kind, StoredBoard } from "../lib/board-types";
import { paintColor, textBackgroundInk } from "../lib/colors";
import { type Tool } from "../lib/editor-types";
import { fontFamily } from "../lib/fonts";
import {
  ChartEditor,
  CodeItemEditor,
  ItemContentEditor,
} from "./DeferredContent";
import { JavaScriptCanvas } from "./JavaScriptCanvas";
import { MermaidView } from "./MermaidView";
import { MindMap } from "./MindMap";
import { TreeMemoEditor } from "./TreeMemoEditor";

type Props = {
  creationType: "math" | "mermaid" | null;
  closeCreation: () => void;
  help: boolean;
  setHelp: React.Dispatch<React.SetStateAction<boolean>>;
  toolItems: {
    id: Tool | "shape";
    icon: LucideIcon;
    label: string;
    key: string;
  }[];
  deleteBoardId: string | null;
  activeBoardId: string;
  doc: Doc;
  boards: StoredBoard[];
  setDeleteBoardId: React.Dispatch<React.SetStateAction<string | null>>;
  deleteBoard: () => void;
  shareOpen: boolean;
  setShareOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shareInputRef: React.RefObject<HTMLTextAreaElement | null>;
  shareUrl: string;
  shareBusy: boolean;
  copyShareUrl: () => Promise<void>;
  boardModal: boolean;
  setBoardModal: React.Dispatch<React.SetStateAction<boolean>>;
  draftTitle: string;
  setDraftTitle: React.Dispatch<React.SetStateAction<string>>;
  createBoard: () => void;
  onImportDrive: () => void;
  newChart: boolean;
  editingNode: Item | undefined;
  setNewChart: React.Dispatch<React.SetStateAction<boolean>>;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  addNode: (
    type: Kind,
    extra?: Partial<Item>,
    position?: { x: number; y: number },
  ) => Item;
  updateNode: ReturnType<typeof createBoardCommands>["updateNode"];
  contentEditorNode: Item | undefined;
  closeContentEditor: () => void;
  editingTreeMemo: boolean;
  record: () => void;
};

export function BoardDialogs({
  creationType,
  closeCreation,
  help,
  setHelp,
  toolItems,
  deleteBoardId,
  activeBoardId,
  doc,
  boards,
  setDeleteBoardId,
  deleteBoard,
  shareOpen,
  setShareOpen,
  shareInputRef,
  shareUrl,
  shareBusy,
  copyShareUrl,
  boardModal,
  setBoardModal,
  draftTitle,
  setDraftTitle,
  createBoard,
  onImportDrive,
  newChart,
  editingNode,
  setNewChart,
  setEditing,
  addNode,
  updateNode,
  contentEditorNode: requestedContentEditorNode,
  closeContentEditor: closeRequestedContentEditor,
  editingTreeMemo,
  record,
}: Props) {
  const contentEditorNode =
    requestedContentEditorNode ??
    (editingNode?.type === "flashcard" ? editingNode : undefined);
  const closeContentEditor = () => {
    closeRequestedContentEditor();
    if (editingNode?.type === "flashcard") setEditing(null);
  };
  return (
    <>
      {creationType && (
        <NewItemDialog
          key={creationType}
          kind={creationType}
          doc={doc}
          onClose={closeCreation}
          onAdd={(type, text) => {
            addNode(type, {
              text,
              color: "#ffffff",
              ...(type === "math" &&
              (readMathWorksheet(text) || isMultilineCalculation(text))
                ? { autoFit: "both" }
                : {}),
            });
            closeCreation();
          }}
        />
      )}
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(false)}>
          <div className="help-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close icon-button"
              title="닫기"
              onClick={() => setHelp(false)}
            >
              <X size={20} />
            </button>
            <span className="modal-symbol">
              <Keyboard size={25} />
            </span>
            <span className="eyebrow">LESS CLICKING, MORE THINKING</span>
            <h2>생각의 속도로, 자유롭게.</h2>
            <p>자주 쓰는 단축키를 알아두면 더 편리해요.</p>
            <div className="shortcut-grid">
              {[
                ...toolItems.map((t) => [t.label, t.key]),
                ["이동하기", "Space + 드래그"],
                ["영역 선택", "선택 도구 + 드래그"],
                ["실행 취소", "⌘ / Ctrl + Z"],
                ["복제", "⌘ / Ctrl + D"],
                ["복사 / 붙여넣기", "⌘ / Ctrl + C / V"],
                ["잘라내기", "⌘ / Ctrl + X"],
                ["그룹화", "⌘ / Ctrl + G"],
                ["그룹 해제", "⌘ / Ctrl + Shift + G"],
                ["전체 선택", "⌘ / Ctrl + A"],
                ["선택 추가", "Shift + 클릭"],
                ["요소 삭제", "Delete"],
                ["선택 항목 속성 열기 / 닫기", "I"],
                ["북마크 목록 열기 / 닫기", "1"],
                ["화면 맞춤 (선택 우선)", "0"],
                ["전체 보드 맞춤", "Shift + 0"],
                ["확대", "+ 또는 ="],
                ["축소", "-"],
                ["마우스로 확대 / 축소", "⌘ / Ctrl + 스크롤"],
                ["선택 해제 / 닫기", "Esc"],
                ["현재 날짜 입력", "!날짜 + 공백 / Enter / Tab"],
                ["현재 시간 입력", "!시간 + 공백 / Enter / Tab"],
                ["현재 날짜와 시간 입력", "!현재 + 공백 / Enter / Tab"],
              ].map(([label, key]) => (
                <div key={label}>
                  <span>{label}</span>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </div>
            <section className="help-tool-guide" aria-label="도구 사용법">
              <h3>도구 사용법</h3>
              <dl>
                {[
                  [
                    "항목 추가",
                    "빈 공간을 더블클릭하거나 도구를 선택해 보드를 클릭하세요.",
                  ],
                  ["영역 선택", "선택 도구로 빈 공간을 드래그하세요."],
                  ["화면 이동", "Space를 누른 채 드래그하세요."],
                  ["텍스트·노트", "도구를 선택한 뒤 원하는 위치를 클릭하세요."],
                  ["자유 그리기", "펜 도구로 보드를 드래그하세요."],
                  ["연결선", "연결할 두 항목을 차례로 클릭하세요."],
                  [
                    "벡터 패스",
                    "클릭하면 직선, 드래그하면 곡선이 됩니다. Enter로 완료하세요.",
                  ],
                ].map(([label, description]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{description}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <div className="help-note">
              <Cloud size={18} />
              <p>
                모든 기록은 이 브라우저에 자동 저장됩니다.
                <br />
                기기를 옮기거나 브라우저 데이터를 지우기 전 JSON으로 백업하세요.
              </p>
            </div>
            <button
              className="primary-button full-width"
              onClick={() => setHelp(false)}
            >
              이제 생각을 펼쳐 볼까요? <ArrowRight size={15} />
            </button>
            <p className="panel-hint">
              <a
                href="./licenses/fonts/index.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                글꼴 저작권·라이선스
              </a>
            </p>
          </div>
        </div>
      )}
      {deleteBoardId &&
        (() => {
          const target =
            deleteBoardId === activeBoardId
              ? doc
              : boards.find((b) => b.id === deleteBoardId)?.doc;
          if (!target) return null;
          return (
            <div
              className="modal-backdrop"
              onClick={() => setDeleteBoardId(null)}
            >
              <div
                className="delete-board-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-board-title"
                aria-describedby="delete-board-description delete-board-warning"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="modal-close icon-button"
                  aria-label="보드 삭제 창 닫기"
                  onClick={() => setDeleteBoardId(null)}
                >
                  <X size={19} />
                </button>
                <div className="delete-board-heading">
                  <span className="delete-board-mark" aria-hidden="true">
                    <Trash2 size={21} strokeWidth={1.7} />
                  </span>
                  <div>
                    <h2 id="delete-board-title">보드를 삭제할까요?</h2>
                    <p id="delete-board-description">
                      보드 안의 콘텐츠도 함께 삭제됩니다.
                    </p>
                  </div>
                </div>
                <div className="delete-board-summary">
                  <LayoutGrid size={20} strokeWidth={1.6} aria-hidden="true" />
                  <div>
                    <strong>{target.title || "제목 없는 보드"}</strong>
                    <span>
                      {target.nodes.length}개의 항목 · {target.edges.length}개의
                      연결선
                    </span>
                  </div>
                </div>
                <p id="delete-board-warning" className="delete-board-warning">
                  삭제한 보드는 복구할 수 없어요.
                  <span>보관이 필요하면 먼저 JSON으로 내보내 주세요.</span>
                </p>
                <div className="delete-board-actions">
                  <button
                    className="secondary-button"
                    autoFocus
                    onClick={() => setDeleteBoardId(null)}
                  >
                    취소
                  </button>
                  <button
                    className="delete-board-confirm"
                    onClick={deleteBoard}
                  >
                    보드 삭제
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {shareOpen && (
        <div className="modal-backdrop" onClick={() => setShareOpen(false)}>
          <div
            className="new-board-modal share-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="공유 창 닫기"
              onClick={() => setShareOpen(false)}
            >
              <X size={19} />
            </button>
            <span className="modal-symbol">
              <Link size={25} />
            </span>
            <h2 id="share-title">URL로 보드 공유</h2>
            <p>
              현재 보드의 사본을 링크에 담았습니다. 링크를 열면 새 보드로 가져와
              편집할 수 있습니다.
            </p>
            <textarea
              ref={shareInputRef}
              aria-label="보드 공유 URL"
              readOnly
              value={shareUrl}
              placeholder={shareBusy ? "공유 URL을 만드는 중…" : ""}
              onFocus={(e) => e.target.select()}
            />
            <button
              className="primary-button full-width"
              disabled={!shareUrl || shareBusy}
              onClick={copyShareUrl}
            >
              <Copy size={15} />
              URL 복사
            </button>
            <p className="share-note">
              복사 시점의 내용이며 이후 수정은 반영되지 않습니다. 링크를 가진
              사람은 보드 내용을 볼 수 있습니다.
            </p>
            {shareUrl.length > 8000 && (
              <p className="share-warning">
                링크가 길어 일부 메신저에서 잘릴 수 있습니다. 큰 보드는 JSON
                파일 공유를 권장합니다.
              </p>
            )}
            {/^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(location.hostname) && (
              <p className="share-warning">
                현재는 로컬 주소입니다. 다른 기기에서 열려면 앱을 접근 가능한 웹
                주소에 배포한 뒤 링크를 만들어 주세요.
              </p>
            )}
          </div>
        </div>
      )}
      {boardModal && (
        <div className="modal-backdrop" onClick={() => setBoardModal(false)}>
          <div
            className="new-board-modal create-board-modal"
            role="dialog"
            aria-modal="true"
            aria-label="새 보드 만들기"
            aria-describedby="new-board-description"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              title="닫기"
              aria-label="새 보드 창 닫기"
              onClick={() => setBoardModal(false)}
            >
              <X size={19} />
            </button>
            <div className="new-board-heading">
              <span className="new-board-mark">
                <LayoutGrid size={21} />
              </span>
              <h2>새 보드 만들기</h2>
            </div>
            <p id="new-board-description">
              생각을 펼칠 새로운 공간을 만들어 보세요.
            </p>
            <form
              className="new-board-form"
              onSubmit={(event) => {
                event.preventDefault();
                createBoard();
              }}
            >
              <label htmlFor="new-board-name">보드 이름</label>
              <input
                id="new-board-name"
                className="formula-input"
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="예: 여행 계획, 아이디어 노트"
              />
              <button type="submit" className="primary-button full-width">
                <Plus size={16} />새 보드 시작
              </button>
            </form>
            <div className="new-board-divider">
              <span>또는 저장된 보드 가져오기</span>
            </div>
            <button
              className="new-board-drive-choice"
              aria-label="Google Drive에서 가져오기"
              onClick={onImportDrive}
            >
              <span className="new-board-drive-icon">
                <CloudDownload size={20} />
              </span>
              <span className="new-board-drive-copy">
                <strong>Google Drive에서 가져오기</strong>
                <span>저장한 보드를 불러옵니다</span>
              </span>
              <ArrowRight size={16} />
            </button>
            <p className="new-board-autosave">
              <Check size={13} />이 브라우저에 자동 저장됩니다
            </p>
          </div>
        </div>
      )}
      {(newChart || editingNode?.type === "chart") && (
        <ChartEditor
          fontSize={
            (newChart ? undefined : editingNode?.fontSize) ??
            doc.fontSize ??
            DEFAULT_BOARD_FONT_SIZE
          }
          fontFamily={fontFamily(
            (newChart ? undefined : editingNode?.font) || doc.font,
          )}
          lineHeight={
            (newChart ? undefined : editingNode?.lineHeight) ??
            doc.lineHeight ??
            DEFAULT_BOARD_LINE_HEIGHT
          }
          key={newChart ? "new-chart" : editingNode!.id}
          text={newChart ? undefined : editingNode!.text}
          background={
            newChart
              ? "#ffffff"
              : paintColor(editingNode!.color, editingNode!.opacity)
          }
          ink={
            newChart
              ? undefined
              : textBackgroundInk(
                  { ...editingNode!, textBackground: true },
                  doc.background?.color,
                )
          }
          onClose={() => {
            setNewChart(false);
            setEditing(null);
          }}
          onApply={(text) => {
            if (newChart) addNode("chart", { text, color: "#ffffff" });
            else if (editingNode && text !== editingNode.text)
              updateNode(editingNode.id, { text });
            setNewChart(false);
            setEditing(null);
          }}
        />
      )}
      {contentEditorNode && (
        <ItemContentEditor
          key={contentEditorNode.id}
          item={contentEditorNode}
          fontFamily={fontFamily(contentEditorNode.font || doc.font)}
          fontSize={
            contentEditorNode.fontSize ??
            doc.fontSize ??
            DEFAULT_BOARD_FONT_SIZE
          }
          lineHeight={
            contentEditorNode.lineHeight ??
            doc.lineHeight ??
            DEFAULT_BOARD_LINE_HEIGHT
          }
          onClose={closeContentEditor}
          onApply={(text, richText) => {
            updateNode(contentEditorNode.id, { text, richText });
            closeContentEditor();
          }}
        />
      )}
      {editingNode &&
        (editingNode.type === "canvas" || editingNode.type === "mermaid") && (
          <CodeItemEditor
            key={editingNode.id}
            code={editingNode.text}
            kind={editingNode.type}
            renderPreview={(code) =>
              editingNode.type === "canvas" ? (
                <JavaScriptCanvas code={code} />
              ) : (
                <MermaidView
                  source={code}
                  font={editingNode.font || doc.font}
                  fontSize={editingNode.fontSize ?? doc.fontSize}
                />
              )
            }
            onClose={() => setEditing(null)}
            onApply={(text) => {
              if (text !== editingNode.text)
                updateNode(editingNode.id, { text });
              setEditing(null);
            }}
          />
        )}
      {editingNode && ["math", "graph"].includes(editingNode.type) && (
        <MathEditor
          key={editingNode.id}
          value={editingNode.text}
          editing
          onClose={() => setEditing(null)}
          onApply={(type, text) => {
            if (type !== editingNode.type || text !== editingNode.text)
              updateNode(editingNode.id, {
                type,
                text,
                ...(type === "graph"
                  ? { autoFit: undefined }
                  : (readMathWorksheet(text) || isMultilineCalculation(text)) &&
                      !(
                        readMathWorksheet(editingNode.text) ||
                        isMultilineCalculation(editingNode.text)
                      )
                    ? { autoFit: "both" }
                    : {}),
              });
            setEditing(null);
          }}
        />
      )}
      {editingNode && (editingNode.type === "mindmap" || editingTreeMemo) && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div
            className={`edit-code-modal tree-editor-modal${editingTreeMemo ? " tree-editor-only" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="트리 메모 크게 편집"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                e.preventDefault();
                setEditing(null);
              }
            }}
          >
            <div className="panel-header">
              <h2>마인드맵 · 트리 메모 편집</h2>
              <button
                className="icon-button"
                title="닫기"
                onClick={() => setEditing(null)}
              >
                <X size={19} />
              </button>
            </div>
            <TreeMemoEditor
              key={editingNode.id}
              sourceLabel="마인드맵 트리 메모 편집"
              text={editingNode.text}
              onEditStart={record}
              onTextChange={(text) =>
                updateNode(editingNode.id, { text }, false)
              }
            />
            {!editingTreeMemo && (
              <div className="edit-preview">
                <MindMap
                  text={editingNode.text}
                  color={editingNode.color}
                  font={editingNode.font || doc.font}
                  fontSize={editingNode.fontSize ?? doc.fontSize}
                />
              </div>
            )}
            {(editingNode.type === "mindmap" || editingTreeMemo) && (
              <p className="panel-hint">
                항목을 클릭해 바로 입력하세요. Enter: 다음 항목 · Tab /
                Shift+Tab: 단계 변경 · Shift+↑/↓: 가지 이동 · ⌘/Ctrl+Enter: 입력
                완료. 화살표로 접거나 펼칠 수 있습니다. 들여쓴 메모를 한 번에
                붙여 넣으려면 원문 편집을 사용하세요.
              </p>
            )}
            <button
              className="primary-button full-width"
              onClick={() => setEditing(null)}
            >
              <Check size={16} />
              완료
            </button>
          </div>
        </div>
      )}
    </>
  );
}
