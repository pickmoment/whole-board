import { useEffect, useRef, useState } from "react";
import type { Doc, StoredBoard, View } from "../lib/board-types";
import { readWorkspace, writeWorkspace } from "../lib/workspace-storage";

export function useWorkspace(fallback: Doc, notify: (message: string) => void) {
  const [initialWorkspace] = useState(() => readWorkspace(fallback));
  const initialBoard = initialWorkspace.boards.find(
    (board) => board.id === initialWorkspace.activeId,
  )!;
  const [boards, setBoards] = useState(initialWorkspace.boards);
  const [activeBoardId, setActiveBoardId] = useState(initialWorkspace.activeId);
  const [doc, setDoc] = useState(initialBoard.doc);
  const [view, setView] = useState<View>(
    initialBoard.view || { x: 0, y: 0, zoom: 1 },
  );
  const boardsRef = useRef(boards);
  const activeBoardRef = useRef(activeBoardId);
  const docRef = useRef(doc);
  const viewRef = useRef(view);
  boardsRef.current = boards;
  activeBoardRef.current = activeBoardId;
  docRef.current = doc;
  viewRef.current = view;

  const replaceBoards = (entries: StoredBoard[]) => {
    boardsRef.current = entries;
    setBoards(entries);
  };
  const persistWorkspace = (entries: StoredBoard[], activeId: string) => {
    try {
      writeWorkspace(entries, activeId);
      return true;
    } catch {
      notify("저장 공간이 부족합니다. JSON 파일로 백업해 주세요.");
      return false;
    }
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      const entries = boardsRef.current.map((board) =>
        board.id === activeBoardId ? { ...board, doc, view } : board,
      );
      if (persistWorkspace(entries, activeBoardId)) replaceBoards(entries);
    }, 500);
    return () => clearTimeout(timer);
  }, [doc, view, activeBoardId]);

  const activate = (id: string, entries = boardsRef.current) => {
    const flushed = entries.map((board) =>
      board.id === activeBoardId
        ? { ...board, doc: docRef.current, view: viewRef.current }
        : board,
    );
    const next = flushed.find((board) => board.id === id);
    if (!next || !persistWorkspace(flushed, id)) return false;
    replaceBoards(flushed);
    setActiveBoardId(id);
    setDoc(next.doc);
    setView(next.view || { x: 0, y: 0, zoom: 1 });
    return true;
  };
  const reorderBoards = (fromId: string, toId: string) => {
    const current = boardsRef.current;
    const from = current.findIndex((board) => board.id === fromId);
    const to = current.findIndex((board) => board.id === toId);
    if (from < 0 || to < 0 || from === to) return false;
    // Flush pending edits without switching boards or resetting board history.
    const entries = current.map((board) =>
      board.id === activeBoardRef.current
        ? { ...board, doc: docRef.current, view: viewRef.current }
        : board,
    );
    const [moved] = entries.splice(from, 1);
    entries.splice(to, 0, moved);
    if (!persistWorkspace(entries, activeBoardRef.current)) return false;
    replaceBoards(entries);
    return true;
  };
  return {
    boards,
    boardsRef,
    activeBoardId,
    activeBoardRef,
    initialBoard,
    doc,
    setDoc,
    docRef,
    view,
    setView,
    viewRef,
    persistWorkspace,
    replaceBoards,
    reorderBoards,
    activate,
  };
}
