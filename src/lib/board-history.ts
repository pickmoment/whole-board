import type { Doc } from "./board-types";

export const HISTORY_LIMIT = 50;

/**
 * Board state is immutable: keep document versions and share unchanged entities
 * instead of cloning every node, edge and text on each editing gesture.
 */
export function createBoardHistory() {
  let undoStack: Doc[] = [];
  let redoStack: Doc[] = [];
  const travel = (source: Doc[], target: Doc[], current: Doc) => {
    const next = source.pop();
    if (next) target.push(current);
    return next;
  };
  return {
    record(doc: Doc) {
      undoStack = [...undoStack.slice(-(HISTORY_LIMIT - 1)), doc];
      redoStack = [];
    },
    undo: (current: Doc) => travel(undoStack, redoStack, current),
    redo: (current: Doc) => travel(redoStack, undoStack, current),
    reset() {
      undoStack = [];
      redoStack = [];
    },
    capture() {
      const undo = [...undoStack],
        redo = [...redoStack];
      return () => {
        undoStack = [...undo];
        redoStack = [...redo];
      };
    },
    discard() {
      undoStack.pop();
    },
    get canUndo() {
      return undoStack.length > 0;
    },
    get canRedo() {
      return redoStack.length > 0;
    },
  };
}
