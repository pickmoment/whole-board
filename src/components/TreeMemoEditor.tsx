import { useState } from "react";
import { MindMapEditor } from "./MindMap";
import { TreeMemo } from "./TreeMemo";

/** The outline is the main editor; source mode also supports bulk pasting. */
export function TreeMemoEditor({
  text,
  onTextChange,
  onEditStart,
  sourceLabel,
}: {
  text: string;
  onTextChange: (text: string) => void;
  onEditStart: () => void;
  sourceLabel: string;
}) {
  const [sourceMode, setSourceMode] = useState(false);
  return (
    <div className="tree-memo-editor">
      <div
        className="tree-memo-editor-toolbar"
        aria-label="트리 메모 편집 방식"
      >
        <button
          type="button"
          aria-pressed={!sourceMode}
          onClick={() => setSourceMode(false)}
        >
          트리 편집
        </button>
        <button
          type="button"
          aria-pressed={sourceMode}
          onClick={() => setSourceMode(true)}
        >
          원문 편집
        </button>
      </div>
      {sourceMode ? (
        <MindMapEditor
          autoFocus
          className="code-editor mindmap-editor"
          aria-label={sourceLabel}
          value={text}
          onFocus={onEditStart}
          onTextChange={onTextChange}
        />
      ) : (
        <TreeMemo
          text={text}
          onEditStart={onEditStart}
          onTextChange={onTextChange}
        />
      )}
    </div>
  );
}
