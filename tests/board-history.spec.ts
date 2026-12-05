import { expect, test } from "@playwright/test";
import { createBoardHistory, HISTORY_LIMIT } from "../src/lib/board-history";
import type { Doc } from "../src/lib/board-types";

const fixture = (): Doc => ({
  title: "initial",
  nodes: [
    {
      id: "a",
      type: "pen",
      x: 10,
      y: 20,
      w: 100,
      h: 80,
      text: "",
      color: "#ffffff",
      points: [
        [0, 0],
        [20, 30],
      ],
    },
  ],
  edges: [],
  layers: [
    { id: "default", name: "기본", visibility: "visible", locked: false },
  ],
});

test("undo and redo preserve geometry, nested drawings and document metadata across immutable edits", () => {
  const history = createBoardHistory();
  const first = fixture();
  Object.freeze(first.nodes[0].points![0]);
  Object.freeze(first.nodes[0].points);
  Object.freeze(first.nodes[0]);
  Object.freeze(first.nodes);
  Object.freeze(first);
  history.record(first);
  const second = {
    ...first,
    title: "second",
    nodes: first.nodes.map((node) => ({
      ...node,
      x: 120,
      points: [
        [0, 0],
        [40, 60],
      ],
    })),
  };
  history.record(second);
  const third = {
    ...second,
    background: {
      color: "#ffffff",
      pattern: "none" as const,
      patternColor: "#000000",
      spacing: 20,
    },
  };
  expect(history.undo(third)).toEqual(second);
  expect(history.undo(second)).toEqual(first);
  expect(history.redo(first)).toEqual(second);
  expect(history.redo(second)).toEqual(third);
  expect(history.canRedo).toBe(false);
});

test("history caps at 50 edits and a new edit clears the redo branch", () => {
  const history = createBoardHistory();
  let current = fixture();
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) {
    history.record(current);
    current = { ...current, title: `edit ${i + 1}` };
  }
  const latest = current;
  let steps = 0;
  while (history.canUndo) {
    current = history.undo(current)!;
    steps++;
  }
  expect(steps).toBe(HISTORY_LIMIT);
  expect(current.title).toBe("edit 5");
  while (history.canRedo) current = history.redo(current)!;
  expect(current).toBe(latest);
  current = history.undo(current)!;
  history.record(current);
  expect(history.canRedo).toBe(false);
  history.reset();
  expect(history.canUndo).toBe(false);
});

test("gesture cancellation restores both undo and redo while discard removes only the abandoned edit", () => {
  const history = createBoardHistory();
  const first = fixture(),
    second = { ...first, title: "second" },
    third = { ...first, title: "third" };
  history.record(first);
  history.record(second);
  expect(history.undo(third)).toBe(second);
  const restore = history.capture();
  history.record(second);
  expect(history.canRedo).toBe(false);
  restore();
  expect(history.redo(second)).toBe(third);
  history.discard();
  expect(history.undo(third)).toBe(first);
  expect(history.undo(first)).toBeUndefined();
});

test("50 metadata edits retain only one copy of 2000 unchanged item objects", () => {
  const history = createBoardHistory();
  let current: Doc = {
    ...fixture(),
    nodes: Array.from({ length: 2000 }, (_, i) => ({
      ...fixture().nodes[0],
      id: `node-${i}`,
    })),
  };
  const originals = new Set(current.nodes);
  for (let i = 0; i < HISTORY_LIMIT; i++) {
    history.record(current);
    current = { ...current, title: `version ${i}`, nodes: [...current.nodes] };
  }
  const retained = new Set(current.nodes);
  while (history.canUndo) {
    current = history.undo(current)!;
    current.nodes.forEach((node) => retained.add(node));
  }
  expect(retained.size).toBe(2000);
  expect([...retained].every((node) => originals.has(node))).toBe(true);
});
