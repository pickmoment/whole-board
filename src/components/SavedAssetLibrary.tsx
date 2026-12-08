import { SavedAssetIcon } from "./SavedAssetIcon";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Search, Trash2 } from "lucide-react";
import type { Item } from "../lib/board-types";
import type { SavedAsset } from "../lib/saved-assets";
import { selectionBounds } from "../lib/selection-geometry";
import { SceneThumbnail } from "./SceneThumbnail";
export function SavedAssetLibrary({
  assets,
  editingId,
  selectedCount,
  onSave,
  onInsert,
  onRename,
  onDelete,
  renderNode,
}: {
  assets: SavedAsset[];
  editingId?: string | null;
  selectedCount: number;
  onSave: () => void;
  onInsert: (asset: SavedAsset) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  renderNode: (item: Item) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editingId) return;
    const input = grid.current?.querySelector<HTMLInputElement>(
      `[data-asset-name-id="${CSS.escape(editingId)}"]`,
    );
    input?.focus();
    input?.select();
  }, [editingId]);
  return (
    <>
      <p className="panel-description">
        선택한 항목과 연결선을 보관하고, 어떤 보드에서든 다시 사용하세요.
      </p>
      <button
        className="primary-button full-width"
        disabled={!selectedCount}
        onClick={onSave}
      >
        선택 항목 저장 {selectedCount ? `(${selectedCount}개)` : ""}
      </button>
      <div className="search-box">
        <Search size={15} />
        <input
          aria-label="내 보관함 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="저장한 항목 검색"
        />
      </div>
      <div className="saved-assets-grid" ref={grid}>
        {assets
          .filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
          .map((asset, index) => {
            const bounds = selectionBounds(asset.doc.nodes)!;
            return (
              <div className="saved-asset-card" key={asset.id}>
                <SceneThumbnail
                  label={`${asset.name} 보드에 추가`}
                  scene={{
                    id: asset.id,
                    title: asset.name,
                    x: bounds.x - 12,
                    y: bounds.y - 12,
                    w: bounds.w + 24,
                    h: bounds.h + 24,
                  }}
                  doc={asset.doc}
                  index={index}
                  onPreview={() => onInsert(asset)}
                  renderNode={renderNode}
                />
                <div className="saved-asset-caption">
                  <SavedAssetIcon asset={asset} />
                  <input
                    data-asset-name-id={asset.id}
                    aria-label={`${asset.name} 항목 이름`}
                    maxLength={80}
                    value={asset.name}
                    onChange={(e) => onRename(asset.id, e.target.value)}
                  />
                  <button
                    title="보관함에서 삭제"
                    aria-label={`${asset.name} 보관함에서 삭제`}
                    onClick={() => onDelete(asset.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <small>
                  {asset.doc.nodes.length}개 항목 · {asset.doc.edges.length}개
                  연결선
                </small>
              </div>
            );
          })}
      </div>
      {!assets.length && (
        <p className="asset-empty">
          보드에서 항목을 선택한 뒤 저장 버튼으로 보관하세요. 왼쪽 ‘내 보관함’에
          선택 항목을 끌어 놓아도 됩니다.
        </p>
      )}
    </>
  );
}
