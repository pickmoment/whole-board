import {
  DEFAULT_BOARD_FONT,
  DEFAULT_BOARD_FONT_SIZE,
  DEFAULT_BOARD_LINE_HEIGHT,
} from "./lib/board-defaults";
import { useOverlayMetrics } from "./hooks/useOverlayMetrics";
import { useBoardTransfer } from "./hooks/useBoardTransfer";
import { usePresentation } from "./hooks/usePresentation";
import { usePresenterWindow } from "./hooks/usePresenterWindow";
import { useLayerActions } from "./hooks/useLayerActions";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownToLine,
  Bookmark,
  BookOpen,
  ListTodo,
  CalendarDays,
  Box,
  Check,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
  Code2,
  Copy,
  Download,
  Expand,
  FileJson,
  Group,
  Hand,
  Image,
  Layers,
  LayoutGrid,
  Link,
  Maximize,
  Menu,
  Minimize,
  Minus,
  MonitorPlay,
  MousePointer2,
  MoveUpRight,
  Network,
  PanelLeftClose,
  Pencil,
  PenTool,
  Plus,
  Presentation,
  Redo2,
  RotateCw,
  Search,
  Shapes,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  StickyNote,
  Table2,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Upload,
  Workflow,
  X,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { AIBoardPreview } from "./components/AIBoardPreview";
import { BackgroundSettings } from "./components/BackgroundSettings";
import { BoardDialogs } from "./components/BoardDialogs";
import { BoardInspector } from "./components/BoardInspector";
import { InstantTooltips } from "./components/InstantTooltips";
import { PresentationControls } from "./components/PresentationControls";
import { BoardLibraryPanel } from "./components/BoardLibraryPanel";
import { NodeContent } from "./components/BoardNodeContent";
import { BoardSearch } from "./components/BoardSearch";
import { BookmarksPanel } from "./components/BookmarksPanel";
import { BoardSidebar } from "./components/BoardSidebar";
import { BoardSurface } from "./components/BoardSurface";
import { AIAssistant } from "./components/DeferredContent";
import { DrawingPresets } from "./components/DrawingPresets";
import { FontOptions } from "./components/FontOptions";
import { CANVAS_EXAMPLE } from "./components/JavaScriptCanvas";
import { LayersPanel } from "./components/LayersPanel";
import { NumberInput } from "./components/NumberInput";
import { useAutoFit } from "./hooks/useAutoFit";
import { useBoardClipboard } from "./hooks/useBoardClipboard";
import { useBoardHistory } from "./hooks/useBoardHistory";
import { useBoardKeyboard } from "./hooks/useBoardKeyboard";
import { useBoardPointer } from "./hooks/useBoardPointer";
import { useBoardTouch } from "./hooks/useBoardTouch";
import { useCanvasWheel } from "./hooks/useCanvasWheel";
import { useModifiedTextLinks } from "./hooks/useModifiedTextLinks";
import { useOutsideDismiss } from "./hooks/useOutsideDismiss";
import { useWorkspace } from "./hooks/useWorkspace";
import { mergeAIProposal } from "./lib/ai-merge";
import { arrowHeads, type ArrowHead } from "./lib/arrowheads";
import { backgroundStyle } from "./lib/board-background";
import { createBoardCommands } from "./lib/board-commands";
import { validDoc } from "./lib/board-document";
import {
  bookmarkItems,
  bookmarkTitle,
  sameBookmarkTarget,
  BOOKMARK_LIMIT,
} from "./lib/board-bookmarks";
import {
  applyLayerEdit,
  boardLayers,
  createBoardIndex,
  isItemEditable,
  isItemVisible,
  layerDisplayOpacity,
} from "./lib/board-layers";
import type { SearchType } from "./lib/board-search";
import { initialDoc, mermaidDefault, templateDoc } from "./lib/board-templates";
import { chartError, readChart, type ChartSpec } from "./lib/chart";
import {
  DRAWING_KEY,
  drawingStyleOnly,
  readDrawingSettings,
} from "./lib/drawing-presets";
import { DEFAULT_EDGE_STYLE } from "./lib/edge-style";
import type { AIReview, EdgeStyle } from "./lib/editor-types";
import {
  type BoardDrag,
  type Panel,
  type Tool,
  type TouchGesture,
} from "./lib/editor-types";
import type { FontId } from "./lib/fonts";
import { ensureWebFont, WEB_FONTS } from "./lib/fonts";
import { expandGroupSelection, groupItems, ungroupItems } from "./lib/grouping";
import { uid } from "./lib/id";
import { inspectorPlacement } from "./lib/inspector-placement";
import { createCalendar, writeCalendar } from "./lib/calendar";
import { DEFAULT_TODO } from "./lib/todo";
import { DEFAULT_FLASHCARD } from "./lib/flashcard";
import { parseMindMap } from "./lib/mindmap";
import { journeyScenes, sceneView } from "./lib/presentation";
import {
  ASSET_SELECTION_TYPE,
  ASSETS_KEY,
  createSavedAsset,
  insertSavedAsset,
  readSavedAssets,
  writeSavedAssets,
  type SavedAsset,
} from "./lib/saved-assets";
import type { Port } from "./lib/selection-geometry";
import {
  itemBounds,
  rotateSelection,
  selectionBounds,
} from "./lib/selection-geometry";
import { installTextDateShortcuts } from "./lib/text-date-shortcuts";
import { installInputModality } from "./lib/input-modality";
import { measureTextFit } from "./lib/text-fit";
import type { PathAnchor } from "./lib/vector-path";
import { normalizeAnchors } from "./lib/vector-path";
import "./styles.css";
import { useDriveBackup } from "./hooks/useDriveBackup";
import { GoogleDriveDialog } from "./components/GoogleDriveDialog";
import { Cloud, CloudUpload, LoaderCircle, RefreshCw } from "lucide-react";

import type {
  Doc,
  Edge,
  Item,
  Kind,
  StoredBoard,
  BoardBookmark,
  BookmarkTarget,
} from "./lib/board-types";
function App() {
  useEffect(installTextDateShortcuts, []);
  useEffect(() => installInputModality(), []);
  const { modifier: linkModifier, ...textLinkHandlers } =
    useModifiedTextLinks();
  const [aiEnabled, setAiEnabled] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get("ai") === "true",
  );
  const [toast, setToast] = useState("");
  const [driveOpen, setDriveOpen] = useState(false);
  const [driveReloading, setDriveReloading] = useState(false);
  const [driveTab, setDriveTab] = useState<"backup" | "restore" | "reload">(
    "backup",
  );
  const {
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
    activate: activateWorkspaceBoard,
  } = useWorkspace(initialDoc, setToast);
  const docIndex = useMemo(() => createBoardIndex(doc), [doc]);
  const [savedAssets, setSavedAssets] = useState(readSavedAssets);
  const [assetDropActive, setAssetDropActive] = useState(false);
  const [renameAssetId, setRenameAssetId] = useState<string | null>(null);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === ASSETS_KEY) setSavedAssets(readSavedAssets());
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  const [tool, setTool] = useState<Tool>("select");
  const [activePanel, setPanel] = useState<Panel>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const panel = activePanel ?? (journeyOpen ? "journey" : null);
  const [journeyPosition, setJourneyPosition] = useState({ x: 12, y: 56 });
  const journeyPanelRef = useRef<HTMLElement>(null);
  const journeyMove = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const [rawSelected, setSelected] = useState<string[]>([]);
  const selected = useMemo(
    () => rawSelected.filter((id) => docIndex.editableIds.has(id)),
    [rawSelected, docIndex],
  );
  const [layersOpen, setLayersOpen] = useState(false);
  const [boardSearchOpen, setBoardSearchOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const closeBookmarks = () => {
    setBookmarksOpen(false);
    canvasRef.current
      ?.querySelector<HTMLButtonElement>(".bookmarks-trigger")
      ?.focus({ preventScroll: true });
  };
  const toggleBookmarks = () => {
    if (bookmarksOpen) closeBookmarks();
    else {
      setBookmarksOpen(true);
      setBoardSearchOpen(false);
      setLayersOpen(false);
    }
  };
  const [boardQuery, setBoardQuery] = useState("");
  const [boardSearchTypes, setBoardSearchTypes] = useState<SearchType[]>([]);
  const closeBoardSearch = () => {
    setBoardSearchOpen(false);
    canvasRef.current?.focus({ preventScroll: true });
  };
  const [chosenLayerId, setChosenLayerId] = useState("default");
  const layers = boardLayers(doc);
  const activeLayer =
    layers.find((layer) => layer.id === chosenLayerId) ?? layers[0];
  const insertionLayer =
    !activeLayer.locked && layerDisplayOpacity(activeLayer) > 0
      ? activeLayer
      : undefined;
  const expandEditableSelection = (nodes: Item[], ids: string[]) => {
    const index = createBoardIndex(docRef.current);
    return expandGroupSelection(
      nodes.filter((node) => index.editableIds.has(node.id)),
      ids,
    );
  };
  const [inspectorVisible, setInspectorVisible] = useState(true);
  const [inspectorAutoOpen, setInspectorAutoOpen] = useState(() => {
    try {
      return (
        localStorage.getItem("whole-board-inspector-auto-open") !== "false"
      );
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "whole-board-inspector-auto-open",
        String(inspectorAutoOpen),
      );
    } catch {}
  }, [inspectorAutoOpen]);
  const [fullscreen, setFullscreen] = useState(
    () => !!document.fullscreenElement,
  );
  useEffect(() => {
    const changed = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const [search, setSearch] = useState("");
  const [templateFilter, setTemplateFilter] = useState("전체");
  const [color, setColor] = useState("#e1ebdd");
  const [newChart, setNewChart] = useState(false);
  const [pathDraft, setPathDraft] = useState<PathAnchor[]>([]);
  const pathDraftRef = useRef(pathDraft);
  pathDraftRef.current = pathDraft;
  const [edgeStyle, setEdgeStyle] = useState<EdgeStyle>(DEFAULT_EDGE_STYLE);
  const [edgeSelection, setEdgeSelection] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const activeEdge = doc.edges.find((e) => e.id === edgeSelection?.id);
  const [connectionTarget, setConnectionTarget] = useState<{
    id: string;
    port: Port;
  } | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [connectFromPort, setConnectFromPort] = useState<Port | undefined>();
  const [connectionPreview, setConnectionPreview] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const selectionMenuRef = useRef<HTMLDivElement>(null);
  const pasteSequence = useRef({ text: "", count: 0 });
  const [drawingSettings, setDrawingSettings] = useState(readDrawingSettings);
  const drawingStyle = drawingSettings.style;
  const [toolbarCollapsed, setToolbarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("whole-board-toolbar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "whole-board-toolbar-collapsed",
        String(toolbarCollapsed),
      );
    } catch {}
  }, [toolbarCollapsed]);
  useEffect(() => {
    try {
      localStorage.setItem(DRAWING_KEY, JSON.stringify(drawingSettings));
    } catch {}
  }, [drawingSettings]);
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [contentEditorId, setContentEditorId] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<AIReview | null>(null);
  const aiPreviewResult = useMemo(() => {
    if (!aiPreview) return null;
    const result = mergeAIProposal(aiPreview.proposal, aiPreview.original, doc);
    return { ...result, doc: applyLayerEdit(doc, result.doc, activeLayer.id) };
  }, [aiPreview, doc, activeLayer.id]);
  const [boardModal, setBoardModal] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  useEffect(() => {
    const changed = () => {
      const enabled =
        new URLSearchParams(window.location.hash.slice(1)).get("ai") === "true";
      setAiEnabled(enabled);
      if (!enabled) {
        setAiOpen(false);
        setAiPreview(null);
      }
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const [deleteBoardId, setDeleteBoardId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const boardHistory = useBoardHistory(docRef, setDoc);
  const {
    record,
    reset: resetHistory,
    capture: captureHistory,
    discard: discardHistory,
  } = boardHistory;
  const drag = useRef<BoardDrag | null>(null);
  const touchGesture = useRef<TouchGesture>({
    points: new Map(),
    pinching: false,
    start: null,
    restore: null,
  });
  const suppressTouchClick = useRef(false);
  const spaceRef = useRef(false);
  const suppressDoubleClick = useRef(false);
  const {
    presentation,
    setPresentation,
    presentationJourney,
    sceneTransition,
    setSceneTransition,
    sceneIndex,
    setSceneIndex,
    sceneRegionMode,
    setSceneRegionMode,
    sceneRegion,
    setSceneRegion,
    viewportScene,
    showScene,
    startPresentation,
    exitPresentation,
  } = usePresentation({
    doc,
    docRef,
    viewRef,
    canvasRef,
    drag,
    activeBoardId,
    setView,
    fit: () => fit(),
    resetEditorInteraction: () => resetEditorInteraction(),
  });
  useAutoFit(doc, setDoc, editing, !aiPreview && !presentation);
  useOutsideDismiss(
    !!panel && !["journey", "math", "mermaid"].includes(panel),
    ".library-panel,[data-panel-trigger]",
    () => setPanel(null),
  );
  useOutsideDismiss(
    bookmarksOpen,
    ".bookmarks-panel,.bookmarks-trigger,[data-bookmark-trigger]",
    () => setBookmarksOpen(false),
  );
  useOutsideDismiss(typographyOpen, ".typography-control", () =>
    setTypographyOpen(false),
  );
  useOutsideDismiss(
    selected.length === 1 && inspectorVisible,
    ".inspector,.inspector-controls,.board-node,.rotation-overlay,.ai-panel,.ai-launcher,.ai-board-review,.tree-memo-touch-toolbar,.item-content-backdrop,.edit-code-modal,.math-create-dialog",
    () => setInspectorVisible(false),
  );
  useEffect(() => {
    setInspectorVisible(inspectorAutoOpen);
  }, [rawSelected, edgeSelection?.id, inspectorAutoOpen]);
  const notify = useCallback((s: string) => {
    setToast(s);
  }, []);
  const { openPresenter } = usePresenterWindow({
    doc,
    sceneIndex,
    presentation,
    presentationJourney,
    showScene,
    notify,
  });
  const startJourneyPresentation = (withPresenter: boolean) => {
    startPresentation(true);
    if (withPresenter) openPresenter(0);
  };
  const closeContentEditor = () => {
    setContentEditorId(null);
    setInspectorVisible(true);
    requestAnimationFrame(() =>
      canvasRef.current
        ?.querySelector<HTMLButtonElement>(".inspector-content-launcher")
        ?.focus(),
    );
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else notify("이 브라우저는 전체 화면 보기를 지원하지 않습니다.");
    } catch {
      notify("전체 화면으로 전환하지 못했습니다. 다시 시도해 주세요.");
    }
  };
  const { commit, updateDocument, updateNode } = useMemo(
    () =>
      createBoardCommands({
        docRef,
        setDoc,
        record,
        activeLayerId: activeLayer.id,
        insertionLayerId: insertionLayer?.id,
        notify,
      }),
    [docRef, setDoc, record, activeLayer.id, insertionLayer?.id, notify],
  );
  const resetSelectionInteraction = () => {
    setSelected([]);
    setEditing(null);
    setEdgeSelection(null);
    setConnectFrom(null);
    setConnectFromPort(undefined);
    setConnectionPreview(null);
    setConnectionTarget(null);
    drag.current = null;
  };
  const resetEditorInteraction = () => {
    resetSelectionInteraction();
    setPathDraft([]);
    setPanel(null);
    setTool("select");
    setMarquee(null);
  };
  const {
    changeLayer,
    showOnlyLayer,
    unlockOnlyLayer,
    addLayer,
    reorderLayer,
    deleteLayer,
    mergeLayerDown,
    moveSelectionToLayer,
  } = useLayerActions({
    doc,
    docRef,
    layers,
    selected,
    commit,
    updateDocument,
    setChosenLayerId,
    resetSelectionInteraction,
    expandEditableSelection,
  });
  const undo = () => {
    if (boardHistory.undo()) setSelected([]);
  };
  const redo = () => {
    if (boardHistory.redo()) setSelected([]);
  };
  const activateBoard = (id: string, entries = boardsRef.current) => {
    if (!activateWorkspaceBoard(id, entries)) return false;
    setAiPreview(null);
    setBookmarksOpen(false);
    setChosenLayerId("default");
    setBoardQuery("");
    setBoardSearchTypes([]);
    resetEditorInteraction();
    resetHistory();
    return true;
  };
  const {
    shareOpen,
    setShareOpen,
    shareUrl,
    shareBusy,
    shareInputRef,
    exportOpen,
    setExportOpen,
    fileRef,
    exportUrl,
    copyShareUrl,
    exportJson,
    exportSvg,
    exportJourneyHtml,
    journeyExportBusy,
    importJson,
  } = useBoardTransfer({
    docRef,
    canvasRef,
    boardsRef,
    commit,
    activateBoard,
    notify,
    fit: (nodes) => fit(nodes),
    resetAfterImport: () => {
      setChosenLayerId("default");
      resetEditorInteraction();
    },
  });
  useOutsideDismiss(exportOpen, ".export-wrap", () => setExportOpen(false));
  const drive = useDriveBackup({
    boards,
    activeBoardId,
    doc,
    view,
    notify,
    onRestore: (backup) => {
      const restored: StoredBoard = {
        id: backup.boardId,
        doc: backup.doc,
        view: backup.view,
      };
      const entries = boardsRef.current.map((board) =>
        board.id === activeBoardRef.current
          ? { ...board, doc: docRef.current, view: viewRef.current }
          : board,
      );
      const next = entries.some((board) => board.id === restored.id)
        ? entries.map((board) => (board.id === restored.id ? restored : board))
        : [...entries, restored];
      if (!persistWorkspace(next, restored.id)) return false;
      if (restored.id !== activeBoardRef.current)
        return activateBoard(restored.id, next);
      replaceBoards(next);
      if (!commit(() => backup.doc, "replace")) return false;
      setView(backup.view ?? { x: 0, y: 0, zoom: 1 });
      setAiPreview(null);
      setChosenLayerId("default");
      resetEditorInteraction();
      return true;
    },
  });
  const openDrive = () => {
    setExportOpen(false);
    setDriveTab("backup");
    setDriveOpen(true);
  };
  const openDriveRestore = () => {
    setBoardModal(false);
    setExportOpen(false);
    setDriveTab("restore");
    setDriveOpen(true);
  };
  const driveLinked = !!drive.registrations[activeBoardId];
  const driveSaving = drive.statuses[activeBoardId]?.phase === "saving";
  const driveSaveDisabled =
    drive.busy || drive.connecting || (driveLinked && !drive.needsBackup);
  const saveToDrive = async () => {
    if (!driveLinked || !drive.connected) {
      openDrive();
      return;
    }
    if (!(await drive.backupCurrent())) openDrive();
  };
  const reloadFromDrive = async () => {
    const id = activeBoardId;
    if (!drive.connected || drive.needsBackup) {
      setDriveTab("reload");
      setDriveOpen(true);
      return;
    }
    setDriveReloading(true);
    try {
      if (!(await drive.reloadCurrent()) && activeBoardRef.current === id) {
        setDriveTab("reload");
        setDriveOpen(true);
      }
    } finally {
      setDriveReloading(false);
    }
  };
  const deleteBoard = () => {
    if (!deleteBoardId) return;
    let remaining = boardsRef.current.filter((b) => b.id !== deleteBoardId);
    if (!remaining.length)
      remaining = [
        { id: uid(), doc: { title: "새로운 생각", nodes: [], edges: [] } },
      ];
    if (deleteBoardId === activeBoardId) {
      if (!activateBoard(remaining[0].id, remaining)) return;
    } else {
      remaining = remaining.map((b) =>
        b.id === activeBoardId
          ? { ...b, doc: docRef.current, view: viewRef.current }
          : b,
      );
      if (!persistWorkspace(remaining, activeBoardId)) return;
      replaceBoards(remaining);
    }
    setDeleteBoardId(null);
    notify("보드를 삭제했어요.");
  };
  const createBoard = () => {
    const entry: StoredBoard = {
      id: uid(),
      doc: {
        title: draftTitle.trim() || "제목 없는 보드",
        nodes: [],
        edges: [],
      },
    };
    if (!activateBoard(entry.id, [...boardsRef.current, entry])) return;
    setBoardModal(false);
    notify("새 보드를 만들었어요. 왼쪽 목록에서 보드를 전환할 수 있어요.");
  };
  useEffect(() => {
    if (tool !== "connect") {
      setConnectFrom(null);
      setConnectFromPort(undefined);
      setConnectionPreview(null);
      setConnectionTarget(null);
    }
  }, [tool, activeBoardId]);
  useEffect(() => {
    if (!connectFrom) setConnectionTarget(null);
  }, [connectFrom]);
  useEffect(() => {
    if (tool === "connect" || selected.length) setEdgeSelection(null);
  }, [tool, selected]);
  useEffect(() => {
    if (!edgeSelection) return;
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest(
          ".edge-inspector,.edge-hit,.edge-label,.edge-label-editor,.inspector-controls",
        )
      )
        setEdgeSelection(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [edgeSelection]);

  useEffect(() => {
    ensureWebFont(doc.font || DEFAULT_BOARD_FONT);
    doc.nodes.forEach((n) => {
      if (n.font) ensureWebFont(n.font);
    });
  }, [doc.font, doc.nodes]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  const groupSelected = () => {
    const ids = expandEditableSelection(docRef.current.nodes, selected);
    if (ids.length < 2) return;
    const members = docRef.current.nodes.filter((n) => ids.includes(n.id));
    if (
      members[0].groupId &&
      members.every((n) => n.groupId === members[0].groupId)
    )
      return;
    const groupId = uid();
    commit((d) => ({ ...d, nodes: groupItems(d.nodes, ids, groupId) }));
    setSelected(ids);
    notify(ids.length + "개의 항목을 그룹으로 묶었어요.");
  };
  const ungroupSelected = () => {
    if (!docRef.current.nodes.some((n) => selected.includes(n.id) && n.groupId))
      return;
    commit((d) => ({ ...d, nodes: ungroupItems(d.nodes, selected) }));
    notify("그룹을 해제했어요.");
  };
  const removeSelected = () => {
    if (activeEdge) {
      commit((d) => ({
        ...d,
        edges: d.edges.filter((e) => e.id !== activeEdge.id),
      }));
      setEdgeSelection(null);
      return;
    }
    if (!selected.length) return;
    const ids = new Set(
      expandEditableSelection(docRef.current.nodes, selected),
    );
    commit((d) => ({
      ...d,
      nodes: d.nodes.filter((n) => !ids.has(n.id)),
      edges: d.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to)),
    }));
    setSelected([]);
  };
  const duplicate = () => {
    const ids = expandEditableSelection(docRef.current.nodes, selected);
    if (!ids.length) return;
    const nodeIds = new Map(ids.map((id) => [id, uid()]));
    const groupIds = new Map<string, string>();
    const copies = docRef.current.nodes
      .filter((n) => nodeIds.has(n.id))
      .map((n) => {
        if (n.groupId && !groupIds.has(n.groupId))
          groupIds.set(n.groupId, uid());
        return {
          ...structuredClone(n),
          id: nodeIds.get(n.id)!,
          groupId: n.groupId ? groupIds.get(n.groupId) : undefined,
          x: n.x + 28,
          y: n.y + 28,
        };
      });
    const edges = docRef.current.edges
      .filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to))
      .map((e) => ({
        ...e,
        id: uid(),
        from: nodeIds.get(e.from)!,
        to: nodeIds.get(e.to)!,
      }));
    commit((d) => ({
      ...d,
      nodes: [...d.nodes, ...copies],
      edges: [...d.edges, ...edges],
    }));
    setSelected(copies.map((n) => n.id));
  };
  const fit = (
    nodes = docRef.current.nodes.filter((node) =>
      isItemVisible(docRef.current, node),
    ),
  ) => {
    if (!nodes.length) {
      setView({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const el = canvasRef.current;
    if (!el) return;
    const bounds = selectionBounds(nodes)!;
    const minX = bounds.x,
      minY = bounds.y,
      maxX = bounds.x + bounds.w,
      maxY = bounds.y + bounds.h;
    const z = Math.max(
      0.15,
      Math.min(
        1.2,
        (el.clientWidth - 140) / (maxX - minX),
        (el.clientHeight - 140) / (maxY - minY),
      ),
    );
    setView({
      zoom: z,
      x: (el.clientWidth - (maxX - minX) * z) / 2 - minX * z,
      y: (el.clientHeight - (maxY - minY) * z) / 2 - minY * z,
    });
  };
  const fitViewport = (all = false) => {
    const visible = docRef.current.nodes.filter((node) =>
      isItemVisible(docRef.current, node),
    );
    const targets = all
      ? []
      : visible.filter((node) => selected.includes(node.id));
    fit(targets.length ? targets : visible);
  };
  const clampZoom = (zoom: number) => {
    const scene =
      presentation && presentationJourney
        ? journeyScenes(docRef.current)[sceneIndex]
        : null;
    const canvas = canvasRef.current;
    if (!scene || !canvas) return Math.max(0.15, Math.min(3, zoom));
    const base =
      scene && canvas
        ? sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight })
            .zoom
        : 1;
    return Math.max(
      Math.min(0.15, base / 10),
      Math.min(Math.max(3, base * 10), zoom),
    );
  };
  const zoomTo = (zoom: number) => {
    setSceneTransition(false);
    const el = canvasRef.current;
    if (!el) return;
    setView((v) => {
      const z = clampZoom(zoom);
      return {
        zoom: z,
        x: el.clientWidth / 2 - ((el.clientWidth / 2 - v.x) * z) / v.zoom,
        y: el.clientHeight / 2 - ((el.clientHeight / 2 - v.y) * z) / v.zoom,
      };
    });
  };
  const center = () => {
    const el = canvasRef.current;
    return {
      x:
        ((el?.clientWidth || 1000) / 2 - viewRef.current.x) /
        viewRef.current.zoom,
      y:
        ((el?.clientHeight || 700) / 2 - viewRef.current.y) /
        viewRef.current.zoom,
    };
  };
  const addNode = (
    type: Kind,
    extra: Partial<Item> = {},
    position?: { x: number; y: number },
  ) => {
    const p = position || center();
    const size =
      type === "calendar"
        ? { w: 480, h: 660 }
        : ["flashcard", "todo"].includes(type)
          ? { w: 360, h: 280 }
          : type === "chart"
            ? { w: 600, h: 360 }
            : type === "mindmap"
              ? { w: 900, h: 500 }
              : type === "embed"
                ? { w: 560, h: 350 }
                : type === "graph"
                  ? { w: 320, h: 250 }
                  : type === "mermaid"
                    ? { w: 440, h: 255 }
                    : type === "math"
                      ? { w: 300, h: 160 }
                      : type === "icon"
                        ? { w: 100, h: 100 }
                        : type === "text"
                          ? { w: 280, h: 70 }
                          : type === "sticky"
                            ? { w: 210, h: 180 }
                            : type === "triangle"
                              ? { w: 200, h: 180 }
                              : type === "arrow"
                                ? { w: 240, h: 120 }
                                : type === "ellipse"
                                  ? { w: 140, h: 140 }
                                  : { w: 200, h: 110 };
    const n: Item = {
      id: uid(),
      type,
      x: p.x - size.w / 2,
      y: p.y - size.h / 2,
      ...size,
      ...(["rect", "ellipse", "diamond", "triangle", "arrow"].includes(type)
        ? { textAlign: "center" as const, verticalAlign: "middle" as const }
        : {}),
      text:
        type === "text"
          ? "새로운 생각을 적어 보세요"
          : type === "sticky"
            ? "떠오르는 생각을\n자유롭게 적어 보세요."
            : type === "math"
              ? "2 + 3 * 4"
              : type === "graph"
                ? "sin(x)"
                : type === "mermaid"
                  ? mermaidDefault
                  : type === "icon"
                    ? ""
                    : "새로운 아이디어",
      color:
        type === "sticky"
          ? "#f5e7a4"
          : type === "graph" ||
              type === "math" ||
              type === "mermaid" ||
              type === "chart" ||
              type === "text"
            ? "#ffffff"
            : color,
      ...extra,
    };
    commit((d) => ({ ...d, nodes: [...d.nodes, n] }));
    setSelected([n.id]);
    setTool("select");
    return n;
  };
  const storeAssets = (assets: SavedAsset[]) => {
    try {
      writeSavedAssets(assets);
      setSavedAssets(assets);
      return true;
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "항목을 보관하지 못했어요.",
      );
      return false;
    }
  };
  const saveAssetFrom = (source: Doc, ids: string[]) => {
    try {
      const asset = createSavedAsset(source, ids);
      if (storeAssets([asset, ...readSavedAssets()]))
        notify("선택 항목을 내 보관함에 저장했어요.");
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "항목을 보관하지 못했어요.",
      );
    }
  };
  const saveSelectionAsset = () => saveAssetFrom(docRef.current, selected);
  const addSavedAsset = (asset: SavedAsset) => {
    try {
      const result = insertSavedAsset(asset, docRef.current, center());
      commit(() => result.doc);
      setSelected(result.ids);
      setEditing(null);
      setTool("select");
      setPanel(null);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "보관한 항목을 불러오지 못했어요.",
      );
    }
  };
  const assetDrag = (event: React.DragEvent) => {
    event.dataTransfer.setData(ASSET_SELECTION_TYPE, "selection");
    event.dataTransfer.effectAllowed = "copy";
  };
  const completePath = (closed = false) => {
    const points = pathDraftRef.current;
    if (points.length < 2) {
      setPathDraft([]);
      return;
    }
    const n: Item = {
      id: uid(),
      type: "path",
      text: "",
      ...drawingStyle,
      ...normalizeAnchors(points),
      closed,
    };
    commit((d) => ({ ...d, nodes: [...d.nodes, n] }));
    setSelected([n.id]);
    setPathDraft([]);
  };
  useEffect(() => {
    if (tool !== "path" && pathDraftRef.current.length) completePath(false);
  }, [tool]);
  const changeNodeType = (id: string, type: Kind) => {
    const original = docRef.current.nodes.find((n) => n.id === id);
    const allowed = [
      "text",
      "sticky",
      "rect",
      "ellipse",
      "diamond",
      "triangle",
      "arrow",
    ];
    if (
      !original ||
      !allowed.includes(type) ||
      !allowed.includes(original.type) ||
      original.type === type
    )
      return;
    const minimum =
      type === "sticky"
        ? { w: 180, h: 150 }
        : type === "ellipse"
          ? { w: 140, h: 100 }
          : ["diamond", "triangle", "arrow"].includes(type)
            ? { w: 160, h: 110 }
            : type === "rect"
              ? { w: 140, h: 100 }
              : { w: 40, h: 30 };
    const w = Math.max(original.w, minimum.w),
      h = Math.max(original.h, minimum.h);
    updateNode(id, {
      type,
      autoFit: original.autoFit,
      w,
      h,
      x: original.x + (original.w - w) / 2,
      y: original.y + (original.h - h) / 2,
      color:
        type === "sticky" && original.color === "#ffffff"
          ? "#f5e7a4"
          : original.color,
    });
  };
  const convertSheet = (node: Item) => {
    try {
      const sheet = readChart(node.text);
      const next: ChartSpec =
        sheet.type === "table"
          ? { ...sheet, type: sheet.lastChartType ?? "bar" }
          : { ...sheet, type: "table", lastChartType: sheet.type };
      const error = chartError(next);
      if (error) {
        notify(error);
        return;
      }
      updateNode(node.id, { text: JSON.stringify(next) });
    } catch {
      notify("데이터 시트 편집에서 데이터를 확인해 주세요.");
    }
  };
  const convertMindMap = (node: Item) => {
    if (node.type === "mindmap") {
      const next: Item = {
        ...node,
        type: "text",
        variant: "tree",
        textBackground: true,
        w: 360,
        h: 220,
        autoFit: "height",
        color: "#ffffff",
        scale: 1,
      };
      updateNode(node.id, next);
      requestAnimationFrame(() => fit([next]));
      return;
    }
    try {
      parseMindMap(node.text);
      const next = {
        ...node,
        type: "mindmap",
        variant: undefined,
        richText: undefined,
        autoFit: undefined,
        scale: 1,
        w: 900,
        h: 500,
        color: "#e1ebdd",
      } as Item;
      updateNode(node.id, next);
      requestAnimationFrame(() => fit([next]));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "메모의 들여쓰기를 확인해 주세요.",
      );
    }
  };
  useEffect(() => {
    if (panel !== "journey" || presentation) {
      setSceneRegionMode(false);
      setSceneRegion(null);
      if (drag.current?.type === "scene-region") drag.current = null;
    }
  }, [panel, presentation, activeBoardId]);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || panel !== "journey" || presentation) return;
    const clamp = () => {
      const width = journeyPanelRef.current?.offsetWidth || 336;
      setJourneyPosition((p) => {
        const x = Math.max(12, Math.min(canvas.clientWidth - width - 12, p.x)),
          y = Math.max(12, Math.min(canvas.clientHeight - 192, p.y));
        return x === p.x && y === p.y ? p : { x, y };
      });
    };
    clamp();
    const observer = new ResizeObserver(clamp);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [panel, presentation]);
  useBoardKeyboard({
    contentEditorId,
    newChart,
    aiPreview,
    setAiPreview,
    presentation,
    exitPresentation,
    presentationJourney,
    doc,
    showScene,
    sceneIndex,
    fit,
    zoomTo,
    viewRef,
    sceneRegionMode,
    drag,
    setSceneRegionMode,
    setSceneRegion,
    setPathDraft,
    setMarquee,
    setPanel,
    setSelected,
    setEdgeSelection,
    setEditing,
    setConnectFrom,
    setPresentation,
    setTool,
    setHelp,
    setLayersOpen,
    setBoardSearchOpen,
    setBookmarksOpen,
    setExportOpen,
    setShareOpen,
    setTypographyOpen,
    setBoardModal,
    setDeleteBoardId,
    deleteBoardId,
    editing,
    boardModal,
    shareOpen,
    help,
    tool,
    completePath,
    pathDraft,
    spaceRef,
    redo,
    undo,
    docRef,
    ungroupSelected,
    groupSelected,
    duplicate,
    removeSelected,
    fitViewport,
    toggleBookmarks,
    toggleInspector: () => {
      if (!(activeNode || activeEdge) || ["connect", "path"].includes(tool))
        return;
      setInspectorVisible(!selectionInspectorOpen);
      setPanel(null);
      setJourneyOpen(false);
    },
  });
  useBoardClipboard({
    contentEditorId,
    newChart,
    aiPreview,
    deleteBoardId,
    shareOpen,
    boardModal,
    editing,
    selected,
    presentation,
    docRef,
    pasteSequence,
    removeSelected,
    notify,
    commit,
    setSelected,
    setTool,
    panel,
    setPanel,
    activeBoardRef,
    center,
    canvasRef,
    viewRef,
    fit,
  });
  useCanvasWheel({
    canvasRef,
    drag,
    setSceneTransition,
    setView,
    clampZoom,
  });
  useEffect(() => {
    const t = setTimeout(() => {
      const el = canvasRef.current;
      if (el && el.clientWidth < 1150 && !initialBoard.view) fit();
    }, 80);
    return () => clearTimeout(t);
  }, []);
  const { touchDownCapture, touchMoveCapture, touchUpCapture } = useBoardTouch({
    touchGesture,
    viewRef,
    suppressTouchClick,
    docRef,
    captureHistory,
    selected,
    pathDraftRef,
    editing,
    connectFrom,
    connectFromPort,
    updateDocument,
    setSelected,
    setEditing,
    setPathDraft,
    setConnectFrom,
    setConnectFromPort,
    setTool,
    tool,
    suppressDoubleClick,
    drag,
    setMarquee,
    setSceneRegion,
    setConnectionPreview,
    setAssetDropActive,
    setSceneTransition,
    canvasRef,
    clampZoom,
    setView,
  });
  const {
    pointerDown,
    pointerMove,
    pointerUp,
    toWorld,
    chooseConnectionPoint,
    updateEdgeStyle,
  } = useBoardPointer({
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
    inspectorAutoOpen,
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
  });
  const fitSelectedText = (
    mode: "both" | "height" | "width" = "both",
    ids = selected,
  ) => {
    const patches = new Map<
      string,
      {
        w: number;
        h: number;
        x: number;
        y: number;
        autoFit: "both" | "height" | "width";
      }
    >();
    for (const node of docRef.current.nodes.filter((n) => ids.includes(n.id))) {
      const size =
        measureTextFit(node, mode) ??
        (node.type === "mermaid" ? { w: node.w, h: node.h } : null);
      if (size)
        patches.set(node.id, {
          ...size,
          x: mode !== "both" ? node.x : node.x + (node.w - size.w) / 2,
          y: mode !== "both" ? node.y : node.y + (node.h - size.h) / 2,
          autoFit: mode,
        });
    }
    if (patches.size)
      commit((d) => ({
        ...d,
        nodes: d.nodes.map((n) => ({ ...n, ...patches.get(n.id) })),
      }));
  };
  const rotateSelected = (degrees: number) => {
    const bounds = selectionBounds(
      docRef.current.nodes.filter((n) => selected.includes(n.id)),
    );
    if (!bounds) return;
    commit((d) => ({
      ...d,
      nodes: rotateSelection(
        d.nodes,
        selected,
        { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 },
        degrees,
      ),
    }));
  };
  const openPanel = (p: Panel) => {
    if (p === "journey") {
      setJourneyOpen(true);
      setPanel("journey");
    } else setPanel(panel === p ? null : p);
    setSearch("");
    setSelected([]);
    setExportOpen(false);
  };
  const addTemplate = (id: string) => {
    const p = center();
    const t = templateDoc(id, p.x - 350, p.y - 260);
    commit((d) => ({
      ...d,
      nodes: [...d.nodes, ...t.nodes],
      edges: [...d.edges, ...t.edges],
    }));
    setPanel(null);
    setTool("select");
    setSelected(t.nodes.map((n) => n.id));
    setTimeout(() => fit(t.nodes), 0);
    notify("템플릿 전체를 선택했어요. 드래그해 함께 옮겨 보세요.");
  };
  const selectedItems = doc.nodes.filter((n) => selected.includes(n.id));
  const selectedGroupIds = new Set(
    selectedItems.flatMap((n) => (n.groupId ? [n.groupId] : [])),
  );
  const onlyGroupId =
    selectedGroupIds.size === 1 ? [...selectedGroupIds][0] : undefined;
  const isSingleGroup =
    selectedItems.length > 1 &&
    !!onlyGroupId &&
    selectedItems.every((n) => n.groupId === onlyGroupId) &&
    doc.nodes.filter((n) => n.groupId === onlyGroupId).length ===
      selectedItems.length;
  const groupBounds =
    selectedItems.length > 1 ? selectionBounds(selectedItems) : null;
  const activeNode =
    selected.length === 1 ? docIndex.nodesById.get(selected[0]) : null;
  const selectionInspectorOpen =
    !!(activeNode || activeEdge) &&
    inspectorVisible &&
    !panel &&
    !editing &&
    !contentEditorId &&
    !marquee &&
    !["connect", "path"].includes(tool);
  const bookmarkTarget: BookmarkTarget | null =
    isSingleGroup && onlyGroupId
      ? { type: "group", id: onlyGroupId }
      : activeNode
        ? { type: "item", id: activeNode.id }
        : selectedItems.length > 1
          ? { type: "selection", itemIds: selectedItems.map((item) => item.id) }
          : null;
  const selectedBookmark = bookmarkTarget
    ? doc.bookmarks?.find((bookmark) =>
        sameBookmarkTarget(bookmark.target, bookmarkTarget),
      )
    : undefined;
  const toggleBookmark = () => {
    if (!bookmarkTarget) return;
    if (selectedBookmark) {
      commit((d) => ({
        ...d,
        bookmarks: (d.bookmarks ?? []).filter(
          (bookmark) => bookmark.id !== selectedBookmark.id,
        ),
      }));
      notify("북마크를 해제했어요.");
    } else {
      if ((docRef.current.bookmarks?.length ?? 0) >= BOOKMARK_LIMIT) {
        notify(`북마크는 최대 ${BOOKMARK_LIMIT}개까지 저장할 수 있어요.`);
        return;
      }
      const bookmark: BoardBookmark = {
        id: uid(),
        title: bookmarkTitle(
          bookmarkItems(docRef.current, bookmarkTarget),
          bookmarkTarget,
        ),
        target: bookmarkTarget,
      };
      commit((d) => ({ ...d, bookmarks: [...(d.bookmarks ?? []), bookmark] }));
      notify(
        bookmarkTarget.type === "group"
          ? "그룹을 북마크에 추가했어요."
          : bookmarkTarget.type === "selection"
            ? `${selectedItems.length}개 선택 항목을 북마크에 추가했어요.`
            : "항목을 북마크에 추가했어요.",
      );
    }
  };
  const jumpToBookmark = (bookmark: BoardBookmark) => {
    const items = bookmarkItems(docRef.current, bookmark.target).filter(
      (item) => isItemVisible(docRef.current, item),
    );
    if (!items.length) {
      notify("북마크 대상을 찾을 수 없거나 레이어가 숨겨져 있어요.");
      return;
    }
    setTool("select");
    setEditing(null);
    setPathDraft([]);
    setEdgeSelection(null);
    setConnectFrom(null);
    setSelected(
      (presentation ? [] : items)
        .filter((item) => isItemEditable(docRef.current, item))
        .map((item) => item.id),
    );
    setSceneTransition(false);
    fit(items);
    setBookmarksOpen(false);
    canvasRef.current?.focus({ preventScroll: true });
  };
  const activeSheet = useMemo(() => {
    try {
      return activeNode?.type === "chart" ? readChart(activeNode.text) : null;
    } catch {
      return null;
    }
  }, [activeNode?.type, activeNode?.text]);
  const activeTreeMemo =
    activeNode?.type === "text" && activeNode.variant === "tree";
  const contentEditorNode = docIndex.nodesById.get(contentEditorId ?? "");
  const editingNode = docIndex.nodesById.get(editing ?? "");
  const editingTreeMemo =
    editingNode?.type === "text" && editingNode.variant === "tree";
  const inspectorMetrics = useOverlayMetrics(
    inspectorRef,
    canvasRef,
    { w: 232, h: 540, canvasW: 1200, canvasH: 800 },
    [activeNode?.id, inspectorVisible, panel, editing, contentEditorId, tool],
    true,
  );
  const selectionMenuMetrics = useOverlayMetrics(
    selectionMenuRef,
    canvasRef,
    { w: 500, h: 42, canvasW: 1200, canvasH: 800 },
    [selected.length, isSingleGroup, sidebar],
  );
  const selectionMenuPosition = groupBounds
    ? inspectorPlacement(
        {
          x: view.x + groupBounds.x * view.zoom,
          y: view.y + groupBounds.y * view.zoom - 58,
          w: groupBounds.w * view.zoom,
          h: groupBounds.h * view.zoom,
        },
        {
          w: selectionMenuMetrics.canvasW,
          h: Math.max(80, selectionMenuMetrics.canvasH - 58),
        },
        selectionMenuMetrics,
        doc.nodes
          .filter((n) => !selected.includes(n.id))
          .map((n) => {
            const b = itemBounds(n);
            return {
              x: view.x + b.x * view.zoom,
              y: view.y + b.y * view.zoom - 58,
              w: b.w * view.zoom,
              h: b.h * view.zoom,
              weight: n.type === "frame" ? 0.1 : 1,
            };
          }),
      )
    : null;
  const inspectorAnchor = activeNode ? itemBounds(activeNode) : null;
  // Keep the phone's two tool rows and canvas utilities above the properties.
  // On short viewports, preserve enough room to scroll the properties instead.
  const compactInspectorTop = Math.min(
    toolbarCollapsed ? 118 : 170,
    Math.max(12, inspectorMetrics.canvasH - 132),
  );
  const inspectorPosition = inspectorAnchor
    ? inspectorMetrics.canvasW <= 680
      ? {
          x: Math.max(12, inspectorMetrics.canvasW - inspectorMetrics.w - 12),
          y: compactInspectorTop,
          h: Math.max(1, inspectorMetrics.canvasH - compactInspectorTop - 12),
        }
      : inspectorPlacement(
          {
            x: view.x + inspectorAnchor.x * view.zoom,
            y: view.y + inspectorAnchor.y * view.zoom,
            w: inspectorAnchor.w * view.zoom,
            h: inspectorAnchor.h * view.zoom,
          },
          { w: inspectorMetrics.canvasW, h: inspectorMetrics.canvasH },
          inspectorMetrics,
          doc.nodes
            .filter((n) => n.id !== activeNode?.id)
            .map((n) => {
              const b = itemBounds(n);
              return {
                x: view.x + b.x * view.zoom,
                y: view.y + b.y * view.zoom,
                w: b.w * view.zoom,
                h: b.h * view.zoom,
                weight: n.type === "frame" ? 0.1 : n.type === "text" ? 0.3 : 1,
              };
            }),
        )
    : null;
  const toolItems: {
    id: Tool | "shape";
    icon: LucideIcon;
    label: string;
    key: string;
  }[] = [
    { id: "select", icon: MousePointer2, label: "선택", key: "V" },
    { id: "hand", icon: Hand, label: "이동", key: "H" },
    { id: "text", icon: Type, label: "텍스트", key: "T" },
    { id: "sticky", icon: StickyNote, label: "스티키 노트", key: "N" },
    { id: "shape", icon: Shapes, label: "도형", key: "S" },
    { id: "connect", icon: MoveUpRight, label: "연결선", key: "C" },
    { id: "pen", icon: Pencil, label: "펜", key: "P" },
    { id: "path", icon: PenTool, label: "패스", key: "B" },
  ];
  const activeToolbarTool =
    [
      { id: "shapes", icon: Shapes, label: "도형" },
      { id: "icons", icon: Sticker, label: "아이콘·이모지" },
      { id: "math", icon: Sigma, label: "수식과 그래프" },
      { id: "mermaid", icon: Workflow, label: "Mermaid 다이어그램" },
    ].find((item) => item.id === panel) ??
    toolItems.find((item) => item.id === tool) ??
    toolItems[0];
  const ActiveToolbarIcon = activeToolbarTool.icon;
  return (
    <div
      className={
        "app " +
        (toolbarCollapsed ? "toolbar-collapsed " : "") +
        (!sidebar ? "sidebar-hidden " : "") +
        (presentation ? "presentation" : "")
      }
      {...textLinkHandlers}
    >
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => importJson(e.target.files?.[0])}
      />
      {!presentation && (
        <>
          <BoardSidebar
            aiPreview={aiPreview}
            contentEditorId={contentEditorId}
            newChart={newChart}
            editingNode={editingNode}
            fit={fit}
            panel={panel}
            openPanel={openPanel}
            boards={boards}
            reorderBoards={reorderBoards}
            driveRegistrations={drive.registrations}
            setBoardModal={setBoardModal}
            setDraftTitle={setDraftTitle}
            activeBoardId={activeBoardId}
            setPanel={setPanel}
            activateBoard={activateBoard}
            doc={doc}
            setDeleteBoardId={setDeleteBoardId}
            assetDropActive={assetDropActive}
            saveSelectionAsset={saveSelectionAsset}
            savedAssets={savedAssets}
            selected={selected}
            addSavedAsset={addSavedAsset}
            setRenameAssetId={setRenameAssetId}
            storeAssets={storeAssets}
            setHelp={setHelp}
          />
        </>
      )}
      <main
        className="main"
        inert={
          !!contentEditorId ||
          newChart ||
          panel === "math" ||
          panel === "mermaid" ||
          ["canvas", "mermaid", "chart", "math", "graph", "flashcard"].includes(
            editingNode?.type ?? "",
          )
        }
      >
        {!presentation && (
          <section className="board-header">
            <div className="board-heading" inert={!!aiPreview}>
              <div className="board-title-row">
                <button
                  className="collapse-button"
                  title={sidebar ? "사이드바 접기" : "사이드바 펼치기"}
                  aria-expanded={sidebar}
                  onClick={() => setSidebar(!sidebar)}
                >
                  {sidebar ? <PanelLeftClose size={18} /> : <Menu size={18} />}
                </button>
                <input
                  aria-label="보드 이름"
                  value={doc.title}
                  onFocus={() => record()}
                  onChange={(e) =>
                    updateDocument((d) => ({ ...d, title: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="board-actions">
              <div className="board-action-controls" inert={!!aiPreview}>
                <BackgroundSettings
                  value={doc.background}
                  onStart={record}
                  onChange={(background, history = true) => {
                    if (history) commit((d) => ({ ...d, background }));
                    else updateDocument((d) => ({ ...d, background }));
                  }}
                />
                <div className="typography-control">
                  <button
                    className="board-font-picker"
                    title="보드 기본 글자 설정"
                    aria-expanded={typographyOpen}
                    onClick={() => setTypographyOpen(!typographyOpen)}
                  >
                    <Type size={14} />
                    <span>
                      {
                        WEB_FONTS.find(
                          (f) => f.id === (doc.font || DEFAULT_BOARD_FONT),
                        )?.label
                      }
                    </span>
                    <ChevronDown size={11} />
                  </button>
                  {typographyOpen && (
                    <div className="typography-menu">
                      <strong>보드 기본 글자</strong>
                      <label>
                        글꼴
                        <select
                          aria-label="보드 기본 글꼴"
                          value={doc.font || DEFAULT_BOARD_FONT}
                          onChange={(e) =>
                            commit((d) => ({
                              ...d,
                              font: e.target.value as FontId,
                            }))
                          }
                        >
                          <FontOptions />
                        </select>
                      </label>
                      <div>
                        <label>
                          글자 크기
                          <NumberInput
                            aria-label="보드 기본 글자 크기"
                            type="number"
                            min="8"
                            max="96"
                            value={doc.fontSize ?? DEFAULT_BOARD_FONT_SIZE}
                            onFocus={record}
                            onChange={(e) =>
                              updateDocument((d) => ({
                                ...d,
                                fontSize: Math.max(
                                  8,
                                  Math.min(96, Number(e.target.value)),
                                ),
                              }))
                            }
                          />
                        </label>
                        <label>
                          줄 간격 비율
                          <NumberInput
                            aria-label="보드 기본 줄 간격"
                            type="number"
                            min="1"
                            max="3"
                            step="0.1"
                            value={doc.lineHeight ?? DEFAULT_BOARD_LINE_HEIGHT}
                            onFocus={record}
                            onChange={(e) =>
                              updateDocument((d) => ({
                                ...d,
                                lineHeight: Math.max(
                                  1,
                                  Math.min(3, Number(e.target.value)),
                                ),
                              }))
                            }
                          />
                        </label>
                      </div>
                      <p>따로 지정하지 않은 항목에 적용됩니다.</p>
                    </div>
                  )}
                </div>
                <div
                  className="presentation-control"
                  role="group"
                  aria-label="발표"
                >
                  <button
                    className="secondary-button presentation-button"
                    aria-label="발표 모드"
                    title="발표 모드"
                    onClick={() => startPresentation(false)}
                  >
                    <Presentation size={16} />
                  </button>
                  <button
                    className="journey-trigger secondary-button"
                    title="발표 여정 설계"
                    aria-label="발표 여정 설계"
                    data-panel-trigger
                    onClick={() => openPanel("journey")}
                  >
                    <Presentation className="journey-compact-icon" size={16} />
                    <ChevronDown className="journey-chevron" size={13} />
                  </button>
                </div>
                <div
                  className="drive-action-group"
                  role="group"
                  aria-label="Google Drive 저장 및 불러오기"
                >
                  <button
                    className="secondary-button drive-save-button"
                    aria-label={
                      driveLinked ? "드라이브에 저장" : "Google Drive 연결"
                    }
                    title={
                      driveSaving
                        ? "Drive에 저장 중…"
                        : !driveLinked
                          ? "이 보드를 Google Drive에 연결"
                          : drive.needsBackup
                            ? "변경 사항을 Drive에 저장"
                            : "Drive에 저장됨"
                    }
                    disabled={driveSaveDisabled}
                    onClick={() => void saveToDrive()}
                  >
                    {driveSaving ? (
                      <LoaderCircle size={16} className="drive-spinner" />
                    ) : driveLinked ? (
                      <CloudUpload size={16} />
                    ) : (
                      <Cloud size={16} />
                    )}
                    {driveLinked && drive.needsBackup && !driveSaving && (
                      <span
                        className="drive-backup-dot"
                        role="img"
                        aria-label="Drive 백업 필요"
                      />
                    )}
                  </button>
                  {driveLinked && (
                    <button
                      className="secondary-button drive-reload-button"
                      aria-label="Drive에서 다시 불러오기"
                      title="Drive에서 다시 불러오기"
                      disabled={
                        drive.busy || drive.connecting || driveReloading
                      }
                      onClick={() => void reloadFromDrive()}
                    >
                      <RefreshCw
                        size={16}
                        className={driveReloading ? "drive-spinner" : undefined}
                      />
                    </button>
                  )}
                </div>
                <div className="export-wrap">
                  <button
                    className="secondary-button export-trigger"
                    aria-label="내보내기"
                    title="내보내기"
                    aria-expanded={exportOpen}
                    onClick={() => setExportOpen(!exportOpen)}
                  >
                    <ArrowDownToLine size={16} />
                  </button>
                  {exportOpen && (
                    <div className="dropdown export-menu">
                      <span className="dropdown-label">
                        아이디어를 간직하세요
                      </span>
                      <button onClick={exportUrl}>
                        <Link size={16} />
                        <div>
                          URL로 내보내기<span>링크로 보드 사본 공유</span>
                        </div>
                        <Copy size={14} />
                      </button>
                      <button onClick={exportJson}>
                        <FileJson size={16} />
                        <div>
                          JSON 파일<span>다시 편집할 수 있는 보드 원본</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <button onClick={exportSvg}>
                        <Image size={16} />
                        <div>
                          SVG 이미지<span>벡터 이미지로 저장</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => exportJourneyHtml("presenter")}
                        disabled={
                          !journeyScenes(doc).length || journeyExportBusy
                        }
                      >
                        <Presentation size={16} />
                        <div>
                          발표자용 여정 HTML
                          <span>스크립트 포함</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => exportJourneyHtml("distribution")}
                        disabled={
                          !journeyScenes(doc).length || journeyExportBusy
                        }
                      >
                        <Presentation size={16} />
                        <div>
                          배포용 여정 HTML<span>스크립트 제외</span>
                        </div>
                        <Download size={14} />
                      </button>
                      <div className="dropdown-separator" />
                      <button
                        onClick={() => {
                          fileRef.current?.click();
                          setExportOpen(false);
                        }}
                      >
                        <Upload size={16} />
                        <div>
                          보드 가져오기<span>JSON 파일에서 복원</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {aiEnabled && (
                <button
                  className="secondary-button ai-launcher"
                  aria-label="AI 작성·수정"
                  aria-expanded={aiOpen}
                  onClick={() => {
                    if (aiPreview) {
                      setAiPreview(null);
                      setAiOpen(true);
                    } else setAiOpen((open) => !open);
                    setPanel(null);
                  }}
                >
                  <Sparkles size={15} />
                  <span>AI</span>
                </button>
              )}
            </div>
          </section>
        )}
        <div className="board-workspace">
          <div
            className={
              "canvas tool-" +
              tool +
              (sceneRegionMode ? " scene-region-mode" : "")
            }
            ref={canvasRef}
            tabIndex={-1}
            style={backgroundStyle(doc.background, view)}
            onPointerDownCapture={touchDownCapture}
            onPointerMoveCapture={touchMoveCapture}
            onPointerUpCapture={touchUpCapture}
            onPointerCancelCapture={touchUpCapture}
            onClickCapture={(e) => {
              if (suppressTouchClick.current && e.detail !== 0) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onPointerDown={(e) => pointerDown(e)}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
            onDoubleClick={(e) => {
              if (tool === "path") {
                e.stopPropagation();
                completePath(false);
                setTool("select");
                return;
              }
              if (
                e.target !== e.currentTarget ||
                suppressDoubleClick.current ||
                tool !== "select" ||
                presentation ||
                spaceRef.current
              )
                return;
              const n = addNode("text", {}, toWorld(e));
              setEditing(n.id);
            }}
          >
            {!presentation && boardSearchOpen && (
              <BoardSearch
                doc={doc}
                query={boardQuery}
                types={boardSearchTypes}
                onQueryChange={setBoardQuery}
                onTypesChange={setBoardSearchTypes}
                onClose={closeBoardSearch}
                onSelect={(item) => {
                  setTool("select");
                  setEditing(null);
                  setEdgeSelection(null);
                  setConnectFrom(null);
                  setSelected(
                    isItemEditable(doc, item, docIndex) ? [item.id] : [],
                  );
                  fit([item]);
                  closeBoardSearch();
                }}
              />
            )}
            {!presentation && layersOpen && (
              <LayersPanel
                doc={doc}
                activeId={activeLayer.id}
                selectedCount={selected.length}
                onActivate={setChosenLayerId}
                onAdd={addLayer}
                onChange={changeLayer}
                onChangeStart={record}
                onSolo={showOnlyLayer}
                onUnlockOnly={unlockOnlyLayer}
                onReorder={reorderLayer}
                onDelete={deleteLayer}
                onMergeDown={mergeLayerDown}
                onMoveSelection={moveSelectionToLayer}
                onClose={() => setLayersOpen(false)}
              />
            )}
            {presentation && !presentationJourney && (
              <div
                className="canvas-top-right canvas-overlay"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <button
                  className="bookmarks-trigger"
                  aria-label="북마크"
                  data-tooltip="북마크 (1)"
                  aria-keyshortcuts="1"
                  aria-expanded={bookmarksOpen}
                  aria-controls="board-bookmarks-panel"
                  onClick={toggleBookmarks}
                >
                  <Bookmark
                    size={15}
                    fill={bookmarksOpen ? "currentColor" : "none"}
                  />
                </button>
              </div>
            )}
            {bookmarksOpen && (
              <BookmarksPanel
                key={activeBoardId}
                doc={doc}
                target={bookmarkTarget}
                selectedBookmarked={!!selectedBookmark}
                readOnly={presentation}
                onToggle={toggleBookmark}
                onJump={jumpToBookmark}
                onRename={(id, title) =>
                  commit((d) => ({
                    ...d,
                    bookmarks: (d.bookmarks ?? []).map((bookmark) =>
                      bookmark.id === id ? { ...bookmark, title } : bookmark,
                    ),
                  }))
                }
                onDelete={(id) =>
                  commit((d) => ({
                    ...d,
                    bookmarks: (d.bookmarks ?? []).filter(
                      (bookmark) => bookmark.id !== id,
                    ),
                  }))
                }
                onClose={closeBookmarks}
              />
            )}
            {!presentation && (
              <>
                <div
                  className="canvas-top-label canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span className="live-dot" />
                  자유롭게 생각하세요
                  <span className="label-divider" />
                  INFINITE CANVAS
                </div>
                <div
                  className="canvas-top-right canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div
                    className="inspector-controls"
                    role="group"
                    aria-label="속성창 설정"
                    onKeyDown={(event) => {
                      if ([" ", "Enter"].includes(event.key))
                        event.stopPropagation();
                    }}
                  >
                    <button
                      className="inspector-trigger"
                      title={
                        selectionInspectorOpen
                          ? "선택 항목 속성 닫기 (I)"
                          : "선택 항목 속성 열기 (I)"
                      }
                      aria-label="선택 항목 속성"
                      aria-keyshortcuts="i"
                      aria-expanded={selectionInspectorOpen}
                      disabled={
                        !(activeNode || activeEdge) ||
                        !!editing ||
                        !!contentEditorId ||
                        ["connect", "path"].includes(tool)
                      }
                      onClick={() => {
                        setInspectorVisible(!selectionInspectorOpen);
                        setPanel(null);
                        setJourneyOpen(false);
                      }}
                    >
                      <SlidersHorizontal size={15} />
                    </button>
                    <button
                      className="inspector-auto-toggle"
                      role="switch"
                      aria-label="선택 시 속성창 자동 열기"
                      aria-checked={inspectorAutoOpen}
                      title={`선택 시 속성창 자동 열기 ${inspectorAutoOpen ? "켜짐" : "꺼짐"}`}
                      onClick={() =>
                        setInspectorAutoOpen((enabled) => !enabled)
                      }
                    >
                      <span
                        className="inspector-auto-track"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  <button
                    title="보드 검색 (⌘/Ctrl+F)"
                    aria-label="보드 검색"
                    aria-expanded={boardSearchOpen}
                    onClick={() => {
                      setBoardSearchOpen(!boardSearchOpen);
                      setLayersOpen(false);
                      setBookmarksOpen(false);
                    }}
                  >
                    <Search size={15} />
                  </button>
                  <button
                    className="bookmarks-trigger"
                    title="북마크 (1)"
                    aria-label="북마크"
                    aria-keyshortcuts="1"
                    aria-expanded={bookmarksOpen}
                    aria-controls="board-bookmarks-panel"
                    onClick={toggleBookmarks}
                  >
                    <Bookmark
                      size={15}
                      fill={bookmarksOpen ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    className="layer-panel-trigger"
                    title="레이어"
                    aria-label="레이어"
                    aria-describedby="active-layer-name"
                    aria-expanded={layersOpen}
                    onClick={() => {
                      setLayersOpen(!layersOpen);
                      setBoardSearchOpen(false);
                      setBookmarksOpen(false);
                    }}
                  >
                    <Layers size={15} />
                    <span
                      id="active-layer-name"
                      className="current-layer-name"
                      title={activeLayer.name}
                    >
                      {activeLayer.name}
                    </span>
                  </button>
                  <button
                    title={fullscreen ? "전체 화면 나가기" : "전체 화면 보기"}
                    aria-label={
                      fullscreen ? "전체 화면 나가기" : "전체 화면 보기"
                    }
                    aria-pressed={fullscreen}
                    onClick={toggleFullscreen}
                  >
                    {fullscreen ? <Minimize size={15} /> : <Expand size={15} />}
                  </button>
                </div>
                <div
                  className="floating-toolbar canvas-overlay"
                  role="toolbar"
                  aria-label="보드 편집 도구"
                  onPointerDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
                      return;
                    if (
                      !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                        e.key,
                      )
                    )
                      return;
                    e.preventDefault();
                    e.stopPropagation();
                    const buttons = Array.from(
                      e.currentTarget.querySelectorAll<HTMLButtonElement>(
                        "button:not(:disabled)",
                      ),
                    ).filter((button) => button.getClientRects().length > 0);
                    const index = buttons.indexOf(
                      document.activeElement as HTMLButtonElement,
                    );
                    const next =
                      e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? buttons.length - 1
                          : (index +
                              (e.key === "ArrowRight" ? 1 : -1) +
                              buttons.length) %
                            buttons.length;
                    buttons[next]?.focus();
                  }}
                >
                  {toolbarCollapsed && (
                    <span
                      className="toolbar-current"
                      role="img"
                      title={`현재 도구: ${activeToolbarTool.label}`}
                      aria-label={`현재 도구: ${activeToolbarTool.label}`}
                    >
                      <ActiveToolbarIcon size={18} strokeWidth={1.7} />
                    </span>
                  )}
                  <div
                    id="board-toolbar-tools"
                    className="toolbar-tools"
                    hidden={toolbarCollapsed}
                  >
                    {toolItems.map((t, i) => (
                      <React.Fragment key={t.id}>
                        {i === 2 && <span className="toolbar-divider" />}
                        <button
                          className={
                            "tool-button " +
                            ((
                              t.id === "shape"
                                ? panel === "shapes"
                                : tool === t.id && panel !== "shapes"
                            )
                              ? "selected"
                              : "")
                          }
                          data-tooltip={`${t.label} (${t.key})`}
                          aria-label={t.label}
                          aria-pressed={
                            t.id === "shape"
                              ? panel === "shapes"
                              : tool === t.id && panel !== "shapes"
                          }
                          data-panel-trigger={
                            t.id === "shape" ? true : undefined
                          }
                          onClick={() => {
                            setConnectFrom(null);
                            if (t.id === "shape") {
                              setTool("select");
                              setPanel(panel === "shapes" ? null : "shapes");
                            } else {
                              setTool(t.id);
                              setPanel(null);
                            }
                          }}
                        >
                          <t.icon size={20} strokeWidth={1.7} />
                          {(t.id === "shape"
                            ? panel === "shapes"
                            : tool === t.id && panel !== "shapes") && (
                            <span className="tool-active-dot" />
                          )}
                        </button>
                      </React.Fragment>
                    ))}
                    <span
                      className="toolbar-divider insert-divider"
                      aria-hidden="true"
                    />
                    <button
                      className="tool-button"
                      aria-label="할 일 목록 추가"
                      onClick={() =>
                        addNode("todo", {
                          text: DEFAULT_TODO,
                          color: "#ffffff",
                        })
                      }
                    >
                      <ListTodo size={19} />
                    </button>
                    <button
                      className="tool-button"
                      aria-label="캘린더 추가"
                      onClick={() =>
                        addNode("calendar", {
                          text: writeCalendar(createCalendar()),
                          color: "#ffffff",
                        })
                      }
                    >
                      <CalendarDays size={19} />
                    </button>
                    <button
                      className="tool-button"
                      data-tooltip="마인드맵"
                      aria-label="마인드맵 추가"
                      onClick={() => {
                        const node = addNode("mindmap", {
                          color: "#e1ebdd",
                        });
                        requestAnimationFrame(() => fit([node]));
                      }}
                    >
                      <Network size={19} />
                    </button>
                    <button
                      className="tool-button"
                      aria-label="암기카드 추가"
                      onClick={() =>
                        addNode("flashcard", {
                          text: DEFAULT_FLASHCARD,
                          color: "#ffffff",
                        })
                      }
                    >
                      <BookOpen size={19} />
                    </button>
                    <span
                      className="toolbar-divider toolbar-group-divider"
                      aria-hidden="true"
                    />
                    <button
                      className={
                        "tool-button " + (panel === "icons" ? "selected" : "")
                      }
                      aria-label="아이콘·이모지"
                      aria-pressed={panel === "icons"}
                      data-panel-trigger
                      onClick={() => openPanel("icons")}
                    >
                      <Sticker size={19} strokeWidth={1.7} />
                    </button>
                    <button
                      className="tool-button"
                      aria-label="데이터 시트 추가"
                      onClick={() => {
                        setPanel(null);
                        setEditing(null);
                        setNewChart(true);
                      }}
                    >
                      <Table2 size={20} strokeWidth={1.7} />
                    </button>
                    <button
                      className="tool-button"
                      data-tooltip="유튜브·웹페이지"
                      aria-label="외부 콘텐츠 추가"
                      onClick={() =>
                        addNode("embed", { text: "", color: "#ffffff" })
                      }
                    >
                      <MonitorPlay size={19} strokeWidth={1.7} />
                    </button>
                    <span
                      className="toolbar-divider toolbar-group-divider"
                      aria-hidden="true"
                    />
                    <button
                      className={
                        "tool-button " + (panel === "math" ? "selected" : "")
                      }
                      aria-label="수식과 그래프"
                      aria-pressed={panel === "math"}
                      data-panel-trigger
                      onClick={() => openPanel("math")}
                    >
                      <Sigma size={21} strokeWidth={1.7} />
                    </button>
                    <button
                      className={
                        "tool-button " + (panel === "mermaid" ? "selected" : "")
                      }
                      aria-label="Mermaid 다이어그램"
                      aria-pressed={panel === "mermaid"}
                      data-panel-trigger
                      onClick={() => openPanel("mermaid")}
                    >
                      <Workflow size={20} strokeWidth={1.7} />
                    </button>
                    <button
                      className="tool-button"
                      aria-label="JavaScript Canvas 추가"
                      onClick={() =>
                        addNode("canvas", {
                          w: 440,
                          h: 300,
                          text: CANVAS_EXAMPLE,
                          color: "#ffffff",
                        })
                      }
                    >
                      <Code2 size={18} />
                    </button>
                  </div>
                  <button
                    className="toolbar-toggle"
                    title={
                      toolbarCollapsed ? "도구 모음 펼치기" : "도구 모음 접기"
                    }
                    aria-label={
                      toolbarCollapsed ? "도구 모음 펼치기" : "도구 모음 접기"
                    }
                    aria-expanded={!toolbarCollapsed}
                    aria-controls="board-toolbar-tools"
                    onClick={() =>
                      setToolbarCollapsed((collapsed) => !collapsed)
                    }
                  >
                    {toolbarCollapsed ? (
                      <ChevronsRight size={18} />
                    ) : (
                      <ChevronsLeft size={18} />
                    )}
                  </button>
                </div>
                {["pen", "path"].includes(tool) && (
                  <DrawingPresets
                    style={drawingStyle}
                    custom={drawingSettings.custom}
                    onChange={(style) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        style: drawingStyleOnly(style),
                      }))
                    }
                    onSave={(name) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        custom: [
                          ...s.custom,
                          { ...s.style, id: uid(), name },
                        ].slice(0, 16),
                      }))
                    }
                    onDelete={(id) =>
                      setDrawingSettings((s) => ({
                        ...s,
                        custom: s.custom.filter((p) => p.id !== id),
                      }))
                    }
                  />
                )}
              </>
            )}
            <BoardSurface
              commit={commit}
              sceneTransition={sceneTransition}
              view={view}
              edgeStyle={edgeStyle}
              tool={tool}
              connectFrom={connectFrom}
              connectionPreview={connectionPreview}
              docIndex={docIndex}
              doc={doc}
              connectionTarget={connectionTarget}
              connectFromPort={connectFromPort}
              activeEdge={activeEdge}
              presentation={presentation}
              canvasRef={canvasRef}
              setEdgeSelection={setEdgeSelection}
              setSelected={setSelected}
              setEditing={setEditing}
              setTool={setTool}
              linkModifier={linkModifier}
              selected={selected}
              pointerDown={pointerDown}
              suppressDoubleClick={suppressDoubleClick}
              spaceRef={spaceRef}
              expandEditableSelection={expandEditableSelection}
              docRef={docRef}
              updateNode={updateNode}
              record={record}
              drag={drag}
              editing={editing}
              chooseConnectionPoint={chooseConnectionPoint}
              setConnectionPreview={setConnectionPreview}
              setConnectionTarget={setConnectionTarget}
              pathDraft={pathDraft}
              drawingStyle={drawingStyle}
              completePath={completePath}
              activeNode={activeNode}
              groupBounds={groupBounds}
              isSingleGroup={isSingleGroup}
              selectedItems={selectedItems}
              toWorld={toWorld}
              sceneRegion={sceneRegion}
              marquee={marquee}
              center={center}
            />
            <BoardLibraryPanel
              panel={panel}
              presentation={presentation}
              journeyPanelRef={journeyPanelRef}
              journeyPosition={journeyPosition}
              canvasRef={canvasRef}
              journeyMove={journeyMove}
              setJourneyPosition={setJourneyPosition}
              setJourneyOpen={setJourneyOpen}
              setPanel={setPanel}
              doc={doc}
              sceneIndex={sceneIndex}
              sceneRegionMode={sceneRegionMode}
              setSceneRegionMode={setSceneRegionMode}
              setSceneRegion={setSceneRegion}
              setPathDraft={setPathDraft}
              setTool={setTool}
              setSelected={setSelected}
              viewportScene={viewportScene}
              commit={commit}
              setSceneIndex={setSceneIndex}
              showScene={showScene}
              record={record}
              updateDocument={updateDocument}
              startJourneyPresentation={startJourneyPresentation}
              exportJourneyHtml={exportJourneyHtml}
              journeyExportBusy={journeyExportBusy}
              boards={boards}
              reorderBoards={reorderBoards}
              driveRegistrations={drive.registrations}
              activeBoardId={activeBoardId}
              activateBoard={activateBoard}
              setDeleteBoardId={setDeleteBoardId}
              setDraftTitle={setDraftTitle}
              setBoardModal={setBoardModal}
              renameAssetId={renameAssetId}
              savedAssets={savedAssets}
              selected={selected}
              saveSelectionAsset={saveSelectionAsset}
              addSavedAsset={addSavedAsset}
              storeAssets={storeAssets}
              search={search}
              setSearch={setSearch}
              templateFilter={templateFilter}
              setTemplateFilter={setTemplateFilter}
              addTemplate={addTemplate}
              color={color}
              setColor={setColor}
              addNode={addNode}
              notify={notify}
            />{" "}
            {!presentation &&
              !panel &&
              ((activeEdge && inspectorVisible) || tool === "connect") && (
                <div
                  className="edge-inspector canvas-overlay"
                  role="group"
                  aria-label="연결선 속성"
                  style={
                    activeEdge && edgeSelection
                      ? { left: edgeSelection.x, top: edgeSelection.y }
                      : { left: 12, top: 76 }
                  }
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <div className="edge-inspector-heading">
                    <strong>{activeEdge ? "연결선" : "새 연결선"}</strong>
                    {activeEdge && (
                      <button aria-label="연결선 삭제" onClick={removeSelected}>
                        <Trash2 size={13} />
                      </button>
                    )}
                    {activeEdge && (
                      <button
                        aria-label="연결선 속성 닫기"
                        onClick={() => setEdgeSelection(null)}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  {activeEdge && (
                    <label className="edge-text-field">
                      텍스트
                      <input
                        aria-label="연결선 텍스트"
                        placeholder="선 가운데에 표시할 텍스트"
                        maxLength={500}
                        value={activeEdge.text ?? ""}
                        onFocus={record}
                        onChange={(event) => {
                          const text = event.target.value;
                          updateDocument((current) => ({
                            ...current,
                            edges: current.edges.map((edge) =>
                              edge.id === activeEdge.id
                                ? { ...edge, text }
                                : edge,
                            ),
                          }));
                        }}
                      />
                    </label>
                  )}
                  <div className="edge-style-controls">
                    <label>
                      색상
                      <input
                        type="color"
                        aria-label="연결선 색상"
                        value={(activeEdge || edgeStyle).color}
                        onChange={(ev) =>
                          updateEdgeStyle({ color: ev.target.value })
                        }
                      />
                    </label>
                    <label>
                      스타일
                      <select
                        aria-label="연결선 스타일"
                        value={(activeEdge || edgeStyle).strokeStyle ?? "solid"}
                        onChange={(ev) =>
                          updateEdgeStyle({
                            strokeStyle: ev.target.value as Edge["strokeStyle"],
                          })
                        }
                      >
                        <option value="solid">실선</option>
                        <option value="dashed">파선</option>
                        <option value="dotted">점선</option>
                      </select>
                    </label>
                    <label>
                      두께
                      <NumberInput
                        type="number"
                        min="0.5"
                        max="32"
                        step="0.5"
                        aria-label="연결선 두께"
                        value={(activeEdge || edgeStyle).strokeWidth ?? 1.5}
                        onChange={(ev) => {
                          const width = Number(ev.target.value);
                          if (
                            Number.isFinite(width) &&
                            width >= 0.5 &&
                            width <= 32
                          )
                            updateEdgeStyle({ strokeWidth: width });
                        }}
                      />
                    </label>
                  </div>
                  <div className="edge-arrow-controls">
                    {(
                      [
                        ["startArrow", "시작 화살촉", "none"],
                        ["endArrow", "끝 화살촉", "open"],
                      ] as const
                    ).map(([field, label, fallback]) => (
                      <label key={field}>
                        {label}
                        <select
                          aria-label={label}
                          value={(activeEdge || edgeStyle)[field] ?? fallback}
                          onChange={(ev) =>
                            updateEdgeStyle({
                              [field]: ev.target.value as ArrowHead,
                            })
                          }
                        >
                          {arrowHeads.map(([value, name]) => (
                            <option key={value} value={value}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            {activeNode &&
              inspectorVisible &&
              !marquee &&
              tool !== "connect" &&
              tool !== "path" &&
              !panel &&
              !editing &&
              !contentEditorId &&
              !presentation && (
                <BoardInspector
                  key={`${activeBoardId}:${activeNode.id}`}
                  positionKey={`${view.x}:${view.y}:${view.zoom}:${inspectorMetrics.canvasW}:${inspectorMetrics.canvasH}`}
                  bookmarked={!!selectedBookmark}
                  toggleBookmark={toggleBookmark}
                  inspectorRef={inspectorRef}
                  inspectorPosition={inspectorPosition}
                  activeNode={activeNode}
                  activeTreeMemo={activeTreeMemo}
                  changeNodeType={changeNodeType}
                  assetDrag={assetDrag}
                  saveSelectionAsset={saveSelectionAsset}
                  duplicate={duplicate}
                  removeSelected={removeSelected}
                  setSelected={setSelected}
                  setEditing={setEditing}
                  setContentEditorId={setContentEditorId}
                  activeSheet={activeSheet}
                  convertSheet={convertSheet}
                  convertMindMap={convertMindMap}
                  updateNode={updateNode}
                  doc={doc}
                  record={record}
                  fitSelectedText={fitSelectedText}
                  ungroupSelected={ungroupSelected}
                />
              )}
            {selected.length > 1 && !presentation && (
              <div
                className="multiselect-bar canvas-overlay"
                ref={selectionMenuRef}
                style={
                  selectionMenuPosition
                    ? {
                        left: selectionMenuPosition.x,
                        top: selectionMenuPosition.y + 58,
                        bottom: "auto",
                        transform: "none",
                        visibility: marquee ? "hidden" : undefined,
                      }
                    : undefined
                }
                onPointerDown={(e) => e.stopPropagation()}
              >
                <strong>
                  {isSingleGroup ? "그룹 · " : ""}
                  {selected.length}개 선택
                </strong>
                <button
                  title="선택 항목을 내 보관함에 저장"
                  aria-label="선택 항목을 내 보관함에 저장"
                  draggable
                  onDragStart={assetDrag}
                  onClick={saveSelectionAsset}
                >
                  <Box size={14} />
                  보관
                </button>
                {bookmarkTarget && (
                  <button
                    title={`${isSingleGroup ? "그룹" : "선택"} 북마크 ${selectedBookmark ? "해제" : "추가"}`}
                    aria-label={`${isSingleGroup ? "그룹" : "선택"} 북마크 ${selectedBookmark ? "해제" : "추가"}`}
                    aria-pressed={!!selectedBookmark}
                    data-bookmark-trigger
                    onClick={toggleBookmark}
                  >
                    <Bookmark
                      size={14}
                      fill={selectedBookmark ? "currentColor" : "none"}
                    />
                    북마크
                  </button>
                )}
                {!isSingleGroup && (
                  <button title="그룹화 (⌘/Ctrl+G)" onClick={groupSelected}>
                    <Group size={14} />
                    그룹화
                  </button>
                )}
                {selectedGroupIds.size > 0 && (
                  <button
                    title="그룹 해제 (⌘/Ctrl+Shift+G)"
                    onClick={ungroupSelected}
                  >
                    <Ungroup size={14} />
                    그룹 해제
                  </button>
                )}
                <button
                  title="선택 전체 90° 회전"
                  onClick={() => rotateSelected(90)}
                >
                  <RotateCw size={14} />
                  회전
                </button>
                <button onClick={duplicate}>
                  <Copy size={14} />
                  복제
                </button>
                <button onClick={removeSelected}>
                  <Trash2 size={14} />
                  삭제
                </button>
                <button onClick={() => setSelected([])}>
                  <X size={14} />
                </button>
              </div>
            )}
            {!presentation && (
              <>
                <div
                  className="bottom-left canvas-overlay"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <button
                    className="mobile-boards-button icon-button"
                    title="보드 목록"
                    data-panel-trigger
                    onClick={() => openPanel("boards")}
                  >
                    <LayoutGrid size={17} />
                  </button>
                  <div className="history-controls">
                    <button
                      disabled={!boardHistory.canUndo}
                      title="실행 취소 (⌘Z)"
                      onClick={undo}
                    >
                      <Undo2 size={17} />
                    </button>
                    <button
                      disabled={!boardHistory.canRedo}
                      title="다시 실행 (⌘⇧Z)"
                      onClick={redo}
                    >
                      <Redo2 size={17} />
                    </button>
                  </div>
                  <button
                    className="workspace-help icon-button"
                    title="도움말 · 단축키"
                    aria-label="도움말 및 단축키"
                    onClick={() => setHelp(true)}
                  >
                    <CircleHelp size={18} />
                  </button>
                </div>
                <div className="canvas-signature">
                  a place for <span>your next big idea.</span>
                  <Sparkles size={13} />
                </div>
              </>
            )}
            {presentation &&
              presentationJourney &&
              !!journeyScenes(doc).length && (
                <PresentationControls
                  scenes={journeyScenes(doc)}
                  index={sceneIndex}
                  onSceneChange={showScene}
                  fullscreen={fullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
              )}
            {!(presentation && presentationJourney) && (
              <div
                className="bottom-right canvas-overlay"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="zoom-controls">
                  <button
                    title="축소"
                    data-tooltip="축소 (-)"
                    aria-keyshortcuts="-"
                    onClick={() => zoomTo(view.zoom / 1.2)}
                  >
                    <Minus size={16} />
                  </button>
                  <button
                    className="zoom-value"
                    title="100%로 보기"
                    onClick={() => zoomTo(1)}
                  >
                    {Math.round(view.zoom * 100)}
                    <span>%</span>
                  </button>
                  <button
                    title="확대"
                    data-tooltip="확대 (+ / =)"
                    aria-keyshortcuts="+ ="
                    onClick={() => zoomTo(view.zoom * 1.2)}
                  >
                    <Plus size={16} />
                  </button>
                  <span />
                  <button
                    title={
                      presentation &&
                      presentationJourney &&
                      journeyScenes(doc).length
                        ? "현재 장면에 맞추기 (0)"
                        : !presentation &&
                            selectedItems.some((node) =>
                              isItemVisible(doc, node, docIndex),
                            )
                          ? "선택 항목 화면에 맞추기 (0) · Shift+클릭: 전체 보드"
                          : "화면에 맞추기 (0)"
                    }
                    onClick={(event) => {
                      if (
                        presentation &&
                        presentationJourney &&
                        journeyScenes(doc).length
                      )
                        showScene(sceneIndex);
                      else if (presentation) fit();
                      else fitViewport(event.shiftKey);
                    }}
                  >
                    <Maximize size={16} />
                  </button>
                </div>
              </div>
            )}
            {aiEnabled && aiPreview && aiPreviewResult && (
              <AIBoardPreview
                before={doc}
                after={aiPreviewResult.doc}
                conflicts={aiPreviewResult.conflicts.length}
                initialView={view}
                renderNode={(node) => (
                  <NodeContent
                    node={node}
                    defaultFont={doc.font}
                    defaultFontSize={doc.fontSize}
                    boardColor={doc.background?.color}
                    onTaskToggle={() => {}}
                  />
                )}
                onCancel={() => setAiPreview(null)}
                onApply={() => {
                  const merged = applyLayerEdit(
                    docRef.current,
                    mergeAIProposal(
                      aiPreview.proposal,
                      aiPreview.original,
                      docRef.current,
                    ).doc,
                    activeLayer.id,
                  );
                  if (!validDoc(merged)) {
                    notify(
                      "AI 결과를 적용할 수 없습니다. 보드의 항목 수와 내용을 확인해 주세요.",
                    );
                    return;
                  }
                  if (!commit(() => merged)) return;
                  setSelected(aiPreview.proposal.ids);
                  setTool("select");
                  aiPreview.onApplied();
                  setAiPreview(null);
                  setTimeout(
                    () =>
                      fit(
                        merged.nodes.filter((node) =>
                          aiPreview.proposal.ids.includes(node.id),
                        ),
                      ),
                    50,
                  );
                  notify("AI 결과를 적용했어요. 실행 취소로 되돌릴 수 있어요.");
                }}
              />
            )}
          </div>
          {aiEnabled && aiOpen && (
            <AIAssistant
              key={activeBoardId}
              doc={doc}
              selected={selected}
              getInsertionPoint={center}
              previewing={!!aiPreview}
              onClose={() => setAiOpen(false)}
              renderNode={(node) => (
                <NodeContent
                  node={node}
                  defaultFont={doc.font}
                  defaultFontSize={doc.fontSize}
                  boardColor={doc.background?.color}
                  onTaskToggle={() => {}}
                />
              )}
              onPreview={(proposal, original, onApplied) =>
                setAiPreview({ proposal, original, onApplied })
              }
            />
          )}
        </div>
      </main>
      <InstantTooltips />
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
      {driveOpen && (
        <GoogleDriveDialog
          initialTab={driveTab}
          drive={drive}
          activeBoardId={activeBoardId}
          boardTitle={doc.title}
          boardIds={boards.map((board) => board.id)}
          onClose={() => setDriveOpen(false)}
        />
      )}
      <BoardDialogs
        creationType={panel === "math" || panel === "mermaid" ? panel : null}
        closeCreation={() => setPanel(null)}
        help={help}
        setHelp={setHelp}
        toolItems={toolItems}
        deleteBoardId={deleteBoardId}
        activeBoardId={activeBoardId}
        doc={doc}
        boards={boards}
        setDeleteBoardId={setDeleteBoardId}
        deleteBoard={deleteBoard}
        shareOpen={shareOpen}
        setShareOpen={setShareOpen}
        shareInputRef={shareInputRef}
        shareUrl={shareUrl}
        shareBusy={shareBusy}
        copyShareUrl={copyShareUrl}
        boardModal={boardModal}
        setBoardModal={setBoardModal}
        draftTitle={draftTitle}
        setDraftTitle={setDraftTitle}
        createBoard={createBoard}
        onImportDrive={openDriveRestore}
        newChart={newChart}
        editingNode={editingNode}
        setNewChart={setNewChart}
        setEditing={setEditing}
        addNode={addNode}
        updateNode={updateNode}
        contentEditorNode={contentEditorNode}
        closeContentEditor={closeContentEditor}
        editingTreeMemo={editingTreeMemo}
        record={record}
      />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
