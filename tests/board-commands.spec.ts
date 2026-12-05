import { expect, test } from "@playwright/test";
import { createBoardCommands } from "../src/lib/board-commands";
import { createBoardIndex, orderedLayerItems } from "../src/lib/board-layers";
import type { Doc, Item } from "../src/lib/board-types";

const item = (id: string, layerId = "default", groupId?: string): Item => ({
  id,
  layerId,
  groupId,
  type: "rect",
  x: 0,
  y: 0,
  w: 100,
  h: 80,
  text: id,
  color: "#ffffff",
});
function fixture(): Doc {
  return {
    title: "commands",
    layers: [
      { id: "default", name: "기본", visibility: "visible", locked: false },
      { id: "locked", name: "잠금", visibility: "visible", locked: true },
      { id: "hidden", name: "숨김", visibility: "hidden", locked: false },
    ],
    nodes: [
      item("editable"),
      item("locked", "locked"),
      item("group-peer", "default", "g"),
      item("group-hidden", "hidden", "g"),
    ],
    edges: [
      { id: "protected", from: "locked", to: "editable", color: "#000000" },
    ],
  };
}
function commands(insertionLayerId: string | undefined = "default") {
  const docRef = { current: fixture() };
  const history: Doc[] = [],
    notices: string[] = [];
  const api = createBoardCommands({
    docRef,
    setDoc: (update) => {
      docRef.current =
        typeof update === "function" ? update(docRef.current) : update;
    },
    record: () => {
      history.push(structuredClone(docRef.current));
    },
    activeLayerId: "default",
    insertionLayerId,
    notify: (message) => notices.push(message),
  });
  return { ...api, docRef, history, notices };
}

test("commands and live updates protect locked groups and connections while sharing one undo entry", () => {
  const api = commands();
  const update = (doc: Doc) => ({
    ...doc,
    nodes: doc.nodes.map((node) => ({ ...node, x: node.x + 10 })),
    edges: [],
  });
  expect(api.commit(update)).toBe(true);
  api.updateDocument(update);
  expect(api.docRef.current.nodes.map((node) => [node.id, node.x])).toEqual([
    ["editable", 20],
    ["locked", 0],
    ["group-peer", 0],
    ["group-hidden", 0],
  ]);
  expect(api.docRef.current.edges.map((edge) => edge.id)).toEqual([
    "protected",
  ]);
  expect(api.history).toHaveLength(1);
  expect(api.history[0].nodes[0].x).toBe(0);
});

test("blocked insertions leave document and history intact; replacements bypass editing protection", () => {
  const api = commands();
  const blocked = createBoardCommands({
    docRef: api.docRef,
    setDoc: () => {
      throw Error("must not update");
    },
    record: () => {
      throw Error("must not record");
    },
    activeLayerId: "locked",
    notify: (message) => api.notices.push(message),
  });
  expect(
    blocked.commit((doc) => ({ ...doc, nodes: [...doc.nodes, item("new")] })),
  ).toBe(false);
  expect(api.notices).toHaveLength(1);
  api.updateDocument({ title: "replacement", nodes: [], edges: [] }, "replace");
  expect(api.docRef.current.nodes).toEqual([]);
});

test("node updates disable automatic fit for manual dimensions and route additions to the active layer", () => {
  const api = commands();
  api.docRef.current.nodes[0].autoFit = "both";
  api.updateNode("editable", { w: 240 }, false);
  expect(api.docRef.current.nodes[0]).toMatchObject({
    w: 240,
    autoFit: undefined,
  });
  api.commit((doc) => ({
    ...doc,
    nodes: [...doc.nodes, item("new", "locked")],
  }));
  expect(api.docRef.current.nodes.at(-1)?.layerId).toBe("default");
});

test("document index accounts for hidden group peers and preserves frame and layer order", () => {
  const doc = fixture();
  doc.nodes.push({ ...item("frame"), type: "frame" });
  const index = createBoardIndex(doc);
  expect([...index.editableIds]).toEqual(["editable", "frame"]);
  expect(index.nodesById.get("locked")).toBe(doc.nodes[1]);
  expect(orderedLayerItems(doc, index).map((node) => node.id)).toEqual([
    "frame",
    "editable",
    "group-peer",
    "locked",
    "group-hidden",
  ]);
});
