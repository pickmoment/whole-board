import { journeyScenes, updateJourneyScenes } from "../lib/presentation";
import type React from "react";
import type { createBoardCommands } from "../lib/board-commands";
import { isItemEditable } from "../lib/board-layers";
import type {
  BoardLayer,
  Doc,
  Edge,
  Item,
  Kind,
  View,
} from "../lib/board-types";
import type { DrawingStyle } from "../lib/drawing-presets";
import type { EdgeStyle } from "../lib/editor-types";
import { resizeCorners, type BoardDrag, type Tool } from "../lib/editor-types";
import { uid } from "../lib/id";
import type { Bounds, Port } from "../lib/selection-geometry";
import {
  connectionPoint,
  itemBounds,
  itemRotation,
  normalizeAngle,
  rotateSelection,
  scaleSelection,
} from "../lib/selection-geometry";
import type { PathAnchor } from "../lib/vector-path";
import { normalizePathItem, worldToPathPoint } from "../lib/vector-path";

type Props = {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  viewRef: React.RefObject<View>;
  docRef: React.RefObject<Doc>;
  setConnectionPreview: React.Dispatch<
    React.SetStateAction<{ x: number; y: number } | null>
  >;
  setConnectionTarget: React.Dispatch<
    React.SetStateAction<{ id: string; port: Port } | null>
  >;
  setEdgeStyle: React.Dispatch<React.SetStateAction<EdgeStyle>>;
  activeEdge: Edge | undefined;
  commit: ReturnType<typeof createBoardCommands>["commit"];
  edgeStyle: EdgeStyle;
  setConnectFrom: React.Dispatch<React.SetStateAction<string | null>>;
  setConnectFromPort: React.Dispatch<React.SetStateAction<Port | undefined>>;
  setTool: React.Dispatch<React.SetStateAction<Tool>>;
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
  connectFrom: string | null;
  connectFromPort: Port | undefined;
  expandEditableSelection: (nodes: Item[], ids: string[]) => string[];
  presentation: boolean;
  setSceneTransition: React.Dispatch<React.SetStateAction<boolean>>;
  drag: React.RefObject<BoardDrag | null>;
  setEdgeSelection: React.Dispatch<
    React.SetStateAction<{ id: string; x: number; y: number } | null>
  >;
  sceneRegionMode: boolean;
  setEditing: React.Dispatch<React.SetStateAction<string | null>>;
  setSceneRegion: React.Dispatch<React.SetStateAction<Bounds | null>>;
  tool: Tool;
  spaceRef: React.RefObject<boolean>;
  view: View;
  insertionLayer: BoardLayer | undefined;
  notify: (s: string) => void;
  pathDraftRef: React.RefObject<PathAnchor[]>;
  setPathDraft: React.Dispatch<React.SetStateAction<PathAnchor[]>>;
  record: () => void;
  updateDocument: ReturnType<typeof createBoardCommands>["updateDocument"];
  drawingStyle: DrawingStyle;
  setInspectorVisible: React.Dispatch<React.SetStateAction<boolean>>;
  selected: string[];
  addNode: (
    type: Kind,
    extra?: Partial<Item>,
    position?: { x: number; y: number },
  ) => Item;
  setMarquee: React.Dispatch<
    React.SetStateAction<{ x: number; y: number; w: number; h: number } | null>
  >;
  setView: React.Dispatch<React.SetStateAction<View>>;
  setAssetDropActive: React.Dispatch<React.SetStateAction<boolean>>;
  saveAssetFrom: (source: Doc, ids: string[]) => void;
  discardHistory: () => void;
  suppressDoubleClick: React.RefObject<boolean>;
  setSceneIndex: React.Dispatch<React.SetStateAction<number>>;
  setSceneRegionMode: React.Dispatch<React.SetStateAction<boolean>>;
};

export function useBoardPointer({
  canvasRef,
  viewRef,
  docRef,
  setConnectionPreview,
  setConnectionTarget,
  setEdgeStyle,
  activeEdge,
  commit,
  edgeStyle,
  setConnectFrom,
  setConnectFromPort,
  setTool,
  setSelected,
  connectFrom,
  connectFromPort,
  expandEditableSelection,
  presentation,
  setSceneTransition,
  drag,
  setEdgeSelection,
  sceneRegionMode,
  setEditing,
  setSceneRegion,
  tool,
  spaceRef,
  view,
  insertionLayer,
  notify,
  pathDraftRef,
  setPathDraft,
  record,
  updateDocument,
  drawingStyle,
  setInspectorVisible,
  selected,
  addNode,
  setMarquee,
  setView,
  setAssetDropActive,
  saveAssetFrom,
  discardHistory,
  suppressDoubleClick,
  setSceneIndex,
  setSceneRegionMode,
}: Props) {
  const toWorld = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - viewRef.current.x) / viewRef.current.zoom,
      y: (e.clientY - r.top - viewRef.current.y) / viewRef.current.zoom,
    };
  };
  const findConnectionTarget = (e: React.PointerEvent, source: string) => {
    const point = toWorld(e);
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const explicit = hit?.closest<HTMLElement>("[data-connection-port]");
    const hitId =
      explicit?.dataset.nodeId || hit?.closest(".board-node")?.id.slice(5);
    let best: { id: string; port: Port } | null = null;
    let distance = Infinity;
    for (const node of docRef.current.nodes) {
      if (node.id === source || !isItemEditable(docRef.current, node)) continue;
      for (const port of ["top", "right", "bottom", "left"] as Port[]) {
        const p = connectionPoint(node, port);
        const d = Math.hypot(point.x - p.x, point.y - p.y);
        if (
          explicit?.dataset.nodeId === node.id &&
          explicit.dataset.connectionPort === port
        )
          return { id: node.id, port };
        if (
          (node.id === hitId || d <= 18 / viewRef.current.zoom) &&
          d < distance
        ) {
          distance = d;
          best = { id: node.id, port };
        }
      }
    }
    return best;
  };
  const previewConnection = (e: React.PointerEvent, source: string) => {
    setConnectionPreview(toWorld(e));
    setConnectionTarget(findConnectionTarget(e, source));
  };
  const updateEdgeStyle = (patch: Partial<EdgeStyle>) => {
    setEdgeStyle((style) => ({ ...style, ...patch }));
    if (activeEdge)
      commit((d) => ({
        ...d,
        edges: d.edges.map((edge) =>
          edge.id === activeEdge.id ? { ...edge, ...patch } : edge,
        ),
      }));
  };
  const finishConnection = (
    from: string,
    to: string,
    fromPort?: Port,
    toPort?: Port,
  ) => {
    if (from === to) return;
    commit((d) => ({
      ...d,
      edges: [
        ...d.edges,
        { id: uid(), from, to, fromPort, toPort, ...edgeStyle },
      ],
    }));
    setConnectFrom(null);
    setConnectFromPort(undefined);
    setConnectionPreview(null);
    setTool("select");
    setSelected([]);
  };
  const chooseConnectionPoint = (id: string, port?: Port) => {
    if (connectFrom && connectFrom !== id) {
      finishConnection(connectFrom, id, connectFromPort, port);
      return;
    }
    setConnectFrom(id);
    setConnectFromPort(port);
    setTool("connect");
    setSelected(expandEditableSelection(docRef.current.nodes, [id]));
  };

  const pointerDown = (e: React.PointerEvent, id?: string) => {
    // Interactive frames own their pointer input; capturing it here prevents iframe interaction.
    if (e.target instanceof HTMLIFrameElement) {
      e.stopPropagation();
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;
    if (presentation) {
      e.preventDefault();
      setSceneTransition(false);
      drag.current = {
        type: "pan",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...viewRef.current },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    setEdgeSelection(null);
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest(".ai-panel")
    )
      document.activeElement.blur();
    if (sceneRegionMode) {
      e.preventDefault();
      e.stopPropagation();
      window.getSelection()?.removeAllRanges();
      const p = toWorld(e);
      setSelected([]);
      setEditing(null);
      setSceneRegion({ ...p, w: 0, h: 0 });
      drag.current = {
        type: "scene-region",
        startX: p.x,
        startY: p.y,
        view: { ...viewRef.current },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if ((e.target as HTMLElement).closest("textarea")) return;
    if (id) e.stopPropagation();
    if (tool === "hand" || spaceRef.current || e.button === 1) {
      e.preventDefault();
      drag.current = {
        type: "pan",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: [],
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (["path", "pen", "text", "sticky"].includes(tool) && !insertionLayer) {
      notify("요소를 추가하려면 레이어의 잠금을 해제하고 표시해 주세요.");
      return;
    }
    if (
      id &&
      !docRef.current.nodes.some(
        (node) => node.id === id && isItemEditable(docRef.current, node),
      )
    )
      return;
    if (tool === "path") {
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      const point = toWorld(e),
        last = pathDraftRef.current.at(-1);
      const duplicate =
        last &&
        Math.hypot(point.x - last.x, point.y - last.y) <
          2 / viewRef.current.zoom;
      const index = duplicate
        ? pathDraftRef.current.length - 1
        : pathDraftRef.current.length;
      if (!duplicate) setPathDraft((p) => [...p, point]);
      drag.current = {
        type: "path-anchor",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: [],
        pointIndex: index,
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "pen") {
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      setSelected([]);
      setEditing(null);
      const p = toWorld(e),
        id = uid();
      record();
      updateDocument((d) => ({
        ...d,
        nodes: [
          ...d.nodes,
          {
            id,
            type: "pen",
            layerId: insertionLayer!.id,
            ...p,
            w: 1,
            h: 1,
            text: "",
            ...drawingStyle,
            points: [[0, 0]],
          },
        ],
      }));
      drag.current = {
        type: "pen",
        startX: p.x,
        startY: p.y,
        view: { ...view },
        nodes: [],
        id,
      };
      canvasRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (id) {
      setInspectorVisible(true);
      if (tool === "connect") {
        const target = connectFrom
          ? findConnectionTarget(e, connectFrom)
          : null;
        chooseConnectionPoint(id, target?.id === id ? target.port : undefined);
        return;
      }
      const members = expandEditableSelection(docRef.current.nodes, [id]);
      const memberIds = new Set(members);
      const ids = e.shiftKey
        ? selected.includes(id)
          ? selected.filter((item) => !memberIds.has(item))
          : expandEditableSelection(docRef.current.nodes, [
              ...selected,
              ...members,
            ])
        : selected.includes(id)
          ? expandEditableSelection(docRef.current.nodes, selected)
          : members;
      setSelected(ids);
      drag.current = {
        type: "node",
        startX: e.clientX,
        startY: e.clientY,
        view: { ...view },
        nodes: structuredClone(docRef.current.nodes),
        ids,
      };
      // Capturing on the canvas retargets click/dblclick to the background.
      // Keep node gestures on the node; move/up still bubble to the canvas.
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (!e.shiftKey) setSelected([]);
    setEditing(null);
    if (tool === "text" || tool === "sticky") {
      e.preventDefault();
      const n = addNode(tool, {}, toWorld(e));
      if (tool === "text") setEditing(n.id);
      return;
    }
    if (tool === "connect") {
      setConnectFrom(null);
      return;
    }
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    drag.current = {
      type: "marquee",
      startX: e.clientX,
      startY: e.clientY,
      view: { ...view },
      nodes: docRef.current.nodes,
      ids: e.shiftKey ? selected : [],
    };
    canvasRef.current?.setPointerCapture(e.pointerId);
  };
  const pointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) {
      if (tool === "connect" && connectFrom) previewConnection(e, connectFrom);
      return;
    }
    if (d.type === "scene-region") {
      const p = toWorld(e);
      d.moved = true;
      setSceneRegion({
        x: Math.min(p.x, d.startX),
        y: Math.min(p.y, d.startY),
        w: Math.abs(p.x - d.startX),
        h: Math.abs(p.y - d.startY),
      });
      return;
    }
    if (d.type === "connect") {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4)
        d.moved = true;
      if (d.id) previewConnection(e, d.id);
      return;
    }
    if (d.type === "path-anchor" && d.pointIndex !== undefined) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 3) return;
      const p = toWorld(e);
      d.moved = true;
      setPathDraft((points) =>
        points.map((a, i) =>
          i === d.pointIndex
            ? { ...a, out: p, in: { x: 2 * a.x - p.x, y: 2 * a.y - p.y } }
            : a,
        ),
      );
      return;
    }
    if (d.type === "path-edit" && d.id && d.pointIndex !== undefined) {
      const original = d.nodes.find((n) => n.id === d.id);
      if (!original?.path) return;
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const p = worldToPathPoint(original, toWorld(e));
      const path = original.path.map((a, i) => {
        if (i !== d.pointIndex) return a;
        if (d.pathPart === "anchor") {
          const dx = p.x - a.x,
            dy = p.y - a.y;
          return {
            ...a,
            x: p.x,
            y: p.y,
            ...(a.in ? { in: { x: a.in.x + dx, y: a.in.y + dy } } : {}),
            ...(a.out ? { out: { x: a.out.x + dx, y: a.out.y + dy } } : {}),
          };
        }
        const other = d.pathPart === "in" ? "out" : "in";
        return {
          ...a,
          [d.pathPart!]: p,
          ...(e.altKey
            ? {}
            : { [other]: { x: 2 * a.x - p.x, y: 2 * a.y - p.y } }),
        };
      });
      updateDocument((current) => ({
        ...current,
        nodes: current.nodes.map((n) => (n.id === d.id ? { ...n, path } : n)),
      }));
      return;
    }
    if (d.type === "marquee") {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4
      )
        return;
      d.moved = true;
      const bounds = canvasRef.current!.getBoundingClientRect();
      const sx = (d.startX - bounds.left - d.view.x) / d.view.zoom;
      const sy = (d.startY - bounds.top - d.view.y) / d.view.zoom;
      const p = toWorld(e);
      const box = {
        x: Math.min(sx, p.x),
        y: Math.min(sy, p.y),
        w: Math.abs(p.x - sx),
        h: Math.abs(p.y - sy),
      };
      setMarquee(box);
      const hits = d.nodes
        .filter((n) => {
          const b = itemBounds(n);
          return (
            isItemEditable(docRef.current, n) &&
            b.x < box.x + box.w &&
            b.x + b.w > box.x &&
            b.y < box.y + box.h &&
            b.y + b.h > box.y
          );
        })
        .map((n) => n.id);
      setSelected(
        expandEditableSelection(d.nodes, [...(d.ids || []), ...hits]),
      );
      return;
    }
    if (d.type === "pan") {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4)
        d.moved = true;
      setView({
        ...d.view,
        x: d.view.x + e.clientX - d.startX,
        y: d.view.y + e.clientY - d.startY,
      });
      return;
    }
    if (d.type === "rotate" && d.pivot && d.ids && d.startAngle !== undefined) {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const point = toWorld(e);
      let degrees = normalizeAngle(
        ((Math.atan2(point.y - d.pivot.y, point.x - d.pivot.x) - d.startAngle) *
          180) /
          Math.PI,
      );
      if (e.shiftKey) {
        const base =
          d.ids.length === 1
            ? itemRotation(d.nodes.find((n) => n.id === d.ids![0])!)
            : 0;
        degrees = Math.round((base + degrees) / 15) * 15 - base;
      }
      updateDocument((current) => ({
        ...current,
        nodes: rotateSelection(d.nodes, d.ids!, d.pivot!, degrees),
      }));
      return;
    }
    if (d.type === "group-resize" && d.bounds && d.ids) {
      if (
        !d.moved &&
        Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 2
      )
        return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const multiplier = e.altKey ? 2 : 1;
      const corner =
        resizeCorners.find((corner) => corner.id === d.corner) ||
        resizeCorners[3];
      const dx =
          ((e.clientX - d.startX) / d.view.zoom) * multiplier * corner.sx,
        dy = ((e.clientY - d.startY) / d.view.zoom) * multiplier * corner.sy;
      const { w, h } = d.bounds;
      const factor = Math.max(
        0.05,
        ((w + dx) * w + (h + dy) * h) / (w * w + h * h),
      );
      const origin = e.altKey
        ? { ...d.bounds, x: d.bounds.x + w / 2, y: d.bounds.y + h / 2 }
        : {
            ...d.bounds,
            x: d.bounds.x + (corner.sx < 0 ? w : 0),
            y: d.bounds.y + (corner.sy < 0 ? h : 0),
          };
      const scaled = scaleSelection(d.nodes, d.ids, origin, factor).map((n) =>
        d.ids!.includes(n.id) ? { ...n, autoFit: undefined } : n,
      );
      updateDocument((current) => ({ ...current, nodes: scaled }));
      return;
    }
    if (d.type === "resize") {
      const original = d.nodes.find((n) => n.id === d.id);
      if (!original) return;
      if (!d.moved) {
        record();
        d.moved = true;
      }
      const dx = (e.clientX - d.startX) / d.view.zoom,
        dy = (e.clientY - d.startY) / d.view.zoom,
        r = (itemRotation(original) * Math.PI) / 180;
      const corner =
        resizeCorners.find((corner) => corner.id === d.corner) ||
        resizeCorners[3];
      let localDx = (dx * Math.cos(r) + dy * Math.sin(r)) * corner.sx,
        localDy = (-dx * Math.sin(r) + dy * Math.cos(r)) * corner.sy;
      if (e.metaKey || e.ctrlKey) {
        if (!d.resizeAxis && Math.hypot(dx, dy) * d.view.zoom >= 2)
          d.resizeAxis = Math.abs(localDx) >= Math.abs(localDy) ? "x" : "y";
        if (d.resizeAxis === "x") localDy = 0;
        else if (d.resizeAxis === "y") localDx = 0;
        else localDx = localDy = 0;
      } else d.resizeAxis = undefined;
      if (e.altKey) {
        localDx *= 2;
        localDy *= 2;
      }
      let w = Math.max(40, original.w + localDx),
        h = Math.max(30, original.h + localDy);
      if (d.resizeAxis === "x") h = original.h;
      if (d.resizeAxis === "y") w = original.w;
      // An explicit axis constraint takes precedence over aspect locking.
      if (e.shiftKey && !(e.metaKey || e.ctrlKey)) {
        const factor = Math.max(
          40 / original.w,
          30 / original.h,
          ((original.w + localDx) * original.w +
            (original.h + localDy) * original.h) /
            (original.w * original.w + original.h * original.h),
        );
        w = original.w * factor;
        h = original.h * factor;
      }
      const dw = e.altKey ? 0 : (corner.sx * (w - original.w)) / 2,
        dh = e.altKey ? 0 : (corner.sy * (h - original.h)) / 2;
      const x =
        original.x +
        original.w / 2 +
        dw * Math.cos(r) -
        dh * Math.sin(r) -
        w / 2;
      const y =
        original.y +
        original.h / 2 +
        dw * Math.sin(r) +
        dh * Math.cos(r) -
        h / 2;
      const fx = w / original.w,
        fy = h / original.h;
      const scalePoint = (point: { x: number; y: number }) => ({
        x: point.x * fx,
        y: point.y * fy,
      });
      const drawing =
        original.type === "path"
          ? {
              path: original.path?.map((point) => ({
                ...point,
                ...scalePoint(point),
                ...(point.in ? { in: scalePoint(point.in) } : {}),
                ...(point.out ? { out: scalePoint(point.out) } : {}),
              })),
            }
          : original.type === "pen"
            ? { points: original.points?.map(([px, py]) => [px * fx, py * fy]) }
            : {};
      updateDocument((v) => ({
        ...v,
        nodes: v.nodes.map((n) =>
          n.id === d.id
            ? { ...n, ...drawing, w, h, x, y, autoFit: undefined }
            : n,
        ),
      }));
      return;
    }
    if (d.type === "node") {
      setAssetDropActive(
        !!document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".sidebar-assets"),
      );
      const dx = (e.clientX - d.startX) / view.zoom,
        dy = (e.clientY - d.startY) / view.zoom;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > 3) {
        record();
        d.moved = true;
      }
      if (d.moved)
        updateDocument((v) => ({
          ...v,
          nodes: v.nodes.map((n) => {
            const start = d.nodes.find((a) => a.id === n.id);
            return d.ids?.includes(n.id) && start
              ? { ...n, x: start.x + dx, y: start.y + dy }
              : n;
          }),
        }));
      return;
    }
    if (d.type === "pen") {
      const p = toWorld(e);
      updateDocument((v) => ({
        ...v,
        nodes: v.nodes.map((n) =>
          n.id === d.id
            ? {
                ...n,
                points: [...(n.points || []), [p.x - d.startX, p.y - d.startY]],
                w: Math.max(n.w, p.x - d.startX, 1),
                h: Math.max(n.h, p.y - d.startY, 1),
              }
            : n,
        ),
      }));
    }
  };
  const pointerUp = (e: React.PointerEvent) => {
    const current = drag.current;
    setAssetDropActive(false);
    if (
      current?.type === "node" &&
      current.moved &&
      e.type !== "pointercancel" &&
      document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest(".sidebar-assets")
    ) {
      saveAssetFrom(
        { ...docRef.current, nodes: current.nodes },
        current.ids || [],
      );
      updateDocument((doc) => ({
        ...doc,
        nodes: doc.nodes.map((n) =>
          current.ids?.includes(n.id)
            ? current.nodes.find((original) => original.id === n.id) || n
            : n,
        ),
      }));
      discardHistory();
    }
    suppressDoubleClick.current = !!current?.moved;
    if (current?.type === "scene-region") {
      const p = toWorld(e),
        bounds = {
          x: Math.min(p.x, current.startX),
          y: Math.min(p.y, current.startY),
          w: Math.abs(p.x - current.startX),
          h: Math.abs(p.y - current.startY),
        };
      if (
        e.type !== "pointercancel" &&
        bounds.w * current.view.zoom >= 12 &&
        bounds.h * current.view.zoom >= 12
      ) {
        const count = journeyScenes(docRef.current).length;
        if (count < 100) {
          const scene = { id: uid(), title: `장면 ${count + 1}`, ...bounds };
          commit((d) => updateJourneyScenes(d, [...journeyScenes(d), scene]));
          setSceneIndex(count);
          notify("지정한 영역을 발표 장면으로 저장했어요.");
        }
        setSceneRegionMode(false);
      } else if (e.type !== "pointercancel")
        notify("가로·세로 12px 이상의 영역을 드래그해 주세요.");
      setSceneRegion(null);
    }
    if (current?.type === "connect" && current.moved && current.id) {
      const target =
        e.type === "pointercancel" ? null : findConnectionTarget(e, current.id);
      if (target)
        finishConnection(current.id, target.id, current.port, target.port);
      else {
        setConnectFrom(null);
        setConnectFromPort(undefined);
        setConnectionPreview(null);
        setTool("select");
      }
    }
    if (current?.type === "path-edit" && current.moved)
      updateDocument((d) => ({
        ...d,
        nodes: d.nodes.map((n) =>
          n.id === current.id ? normalizePathItem(n) : n,
        ),
      }));
    if (current?.type === "pen") {
      updateDocument((d) => ({
        ...d,
        nodes: d.nodes.map((n) => {
          if (n.id !== current.id || !n.points?.length) return n;
          const xs = n.points.map((p) => p[0]),
            ys = n.points.map((p) => p[1]),
            minX = Math.min(...xs),
            minY = Math.min(...ys);
          return {
            ...n,
            x: n.x + minX,
            y: n.y + minY,
            w: Math.max(3, Math.max(...xs) - minX),
            h: Math.max(3, Math.max(...ys) - minY),
            points: n.points.map((p) => [p[0] - minX, p[1] - minY]),
          };
        }),
      }));
    }
    drag.current = null;
    setMarquee(null);
    const captureTarget = e.target;
    if (
      captureTarget instanceof Element &&
      captureTarget.hasPointerCapture(e.pointerId)
    )
      captureTarget.releasePointerCapture(e.pointerId);
  };

  return {
    pointerDown,
    pointerMove,
    pointerUp,
    toWorld,
    chooseConnectionPoint,
    updateEdgeStyle,
  };
}
