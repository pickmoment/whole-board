import type { Dispatch, RefObject, SetStateAction } from "react";
import { applyLayerEdit, isItemEditable } from "./board-layers";
import type { Doc, Item } from "./board-types";

type EditMode = "edit" | "layers" | "replace";
const INSERTION_BLOCKED =
  "요소를 추가하려면 레이어의 잠금을 해제하고 표시해 주세요.";

/** Commands record once; live updates belong to an already-recorded edit. */
export function createBoardCommands({
  docRef,
  setDoc,
  record,
  activeLayerId,
  insertionLayerId,
  notify,
}: {
  docRef: RefObject<Doc>;
  setDoc: Dispatch<SetStateAction<Doc>>;
  record: () => void;
  activeLayerId: string;
  insertionLayerId?: string;
  notify: (message: string) => void;
}) {
  const resolve = (before: Doc, after: Doc, mode: EditMode) => {
    if (mode !== "edit") return after;
    const previousIds = new Set(before.nodes.map((node) => node.id));
    if (
      !insertionLayerId &&
      after.nodes.some((node) => !previousIds.has(node.id))
    )
      return null;
    return applyLayerEdit(before, after, insertionLayerId ?? activeLayerId);
  };
  const commit = (update: (doc: Doc) => Doc, mode: EditMode = "edit") => {
    const before = docRef.current;
    const after = resolve(before, update(before), mode);
    if (!after) {
      notify(INSERTION_BLOCKED);
      return false;
    }
    record();
    setDoc(after);
    return true;
  };
  const updateDocument = (
    update: SetStateAction<Doc>,
    mode: EditMode = "edit",
  ) => {
    setDoc(
      (before) =>
        resolve(
          before,
          typeof update === "function" ? update(before) : update,
          mode,
        ) ?? before,
    );
  };
  const updateNode = (id: string, patch: Partial<Item>, history = true) => {
    const node = docRef.current.nodes.find((entry) => entry.id === id);
    if (!node || !isItemEditable(docRef.current, node)) return;
    if (("w" in patch || "h" in patch) && !("autoFit" in patch))
      patch = { ...patch, autoFit: undefined };
    const update = (doc: Doc) => ({
      ...doc,
      nodes: doc.nodes.map((node) =>
        node.id === id ? { ...node, ...patch } : node,
      ),
    });
    if (history) commit(update);
    else updateDocument(update);
  };
  return { commit, updateDocument, updateNode };
}
