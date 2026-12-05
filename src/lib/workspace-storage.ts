import { validDoc } from "./board-document";
import type { Doc, StoredBoard, Workspace } from "./board-types";

function readSaved(fallback: Doc): Doc {
  try {
    const s = JSON.parse(localStorage.getItem("thoughtspace-board") || "null");
    if (s && validDoc(s)) return s;
  } catch {}
  return fallback;
}
export function readWorkspace(fallback: Doc): Workspace {
  try {
    const data = JSON.parse(
      localStorage.getItem("whole-board-workspace") || "null",
    );
    if (
      data &&
      Array.isArray(data.boards) &&
      data.boards.length &&
      data.boards.every(
        (b: StoredBoard) => typeof b.id === "string" && validDoc(b.doc),
      ) &&
      data.boards.some((b: StoredBoard) => b.id === data.activeId)
    )
      return data;
  } catch {}
  const id = crypto.randomUUID();
  return { activeId: id, boards: [{ id, doc: readSaved(fallback) }] };
}
export function writeWorkspace(entries: StoredBoard[], activeId: string) {
  localStorage.setItem(
    "whole-board-workspace",
    JSON.stringify({ activeId, boards: entries }),
  );
  // Keep the active-document key readable for older backups.
  try {
    localStorage.setItem(
      "thoughtspace-board",
      JSON.stringify(entries.find((board) => board.id === activeId)!.doc),
    );
  } catch {}
}
