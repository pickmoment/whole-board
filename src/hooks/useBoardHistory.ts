import {
  useCallback,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { createBoardHistory } from "../lib/board-history";
import type { Doc } from "../lib/board-types";

/** One immutable document version per command or continuous editing gesture. */
export function useBoardHistory(
  doc: RefObject<Doc>,
  setDoc: Dispatch<SetStateAction<Doc>>,
) {
  const [history] = useState(createBoardHistory);
  const [, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((version) => version + 1), []);
  const record = useCallback(() => {
    history.record(doc.current);
    changed();
  }, [history, doc, changed]);
  const travel = useCallback(
    (direction: "undo" | "redo") => {
      const next = history[direction](doc.current);
      if (!next) return false;
      setDoc(next);
      changed();
      return true;
    },
    [history, doc, setDoc, changed],
  );
  const undo = useCallback(() => travel("undo"), [travel]);
  const redo = useCallback(() => travel("redo"), [travel]);
  const reset = useCallback(() => {
    history.reset();
    changed();
  }, [history, changed]);
  const capture = useCallback(() => {
    const restore = history.capture();
    return () => {
      restore();
      changed();
    };
  }, [history, changed]);
  const discard = useCallback(() => {
    history.discard();
    changed();
  }, [history, changed]);
  return {
    record,
    reset,
    capture,
    discard,
    undo,
    redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  };
}
