import { useEffect, useRef, useState, type RefObject } from "react";
import type { Doc, Item, StoredBoard } from "../lib/board-types";
import type { createBoardCommands } from "../lib/board-commands";
import { validDoc } from "../lib/board-document";
import { createBoardSvg } from "../lib/board-svg";
import { createShareUrl, readShareHash } from "../lib/share-url";
import { uid } from "../lib/id";
import { activeJourney } from "../lib/presentation";
import {
  createJourneyHtml,
  type JourneyHtmlMode,
} from "../lib/presentation-html";

type Props = {
  docRef: RefObject<Doc>;
  canvasRef: RefObject<HTMLDivElement | null>;
  boardsRef: RefObject<StoredBoard[]>;
  commit: ReturnType<typeof createBoardCommands>["commit"];
  activateBoard: (id: string, entries?: StoredBoard[]) => boolean;
  fit: (nodes: Item[]) => void;
  notify: (message: string) => void;
  resetAfterImport: () => void;
};

export function useBoardTransfer({
  docRef,
  canvasRef,
  boardsRef,
  commit,
  activateBoard,
  fit,
  notify,
  resetAfterImport,
}: Props) {
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const shareInputRef = useRef<HTMLTextAreaElement>(null);
  const shareImportStarted = useRef(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [journeyExportBusy, setJourneyExportBusy] = useState(false);
  const journeyExportRunning = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const download = (name: string, body: string, type: string) => {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportUrl = async () => {
    setExportOpen(false);
    setShareOpen(true);
    setShareBusy(true);
    setShareUrl("");
    try {
      setShareUrl(await createShareUrl(docRef.current));
    } catch (e) {
      notify(
        e instanceof Error && e.message === "too-large"
          ? "URL로 담기에는 보드가 너무 큽니다. JSON 파일로 내보내 주세요."
          : "공유 URL을 만들지 못했습니다. 다시 시도하거나 JSON으로 내보내 주세요.",
      );
      setShareOpen(false);
    } finally {
      setShareBusy(false);
    }
  };
  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("보드 URL을 복사했어요.");
    } catch {
      shareInputRef.current?.focus();
      shareInputRef.current?.select();
      notify("URL을 선택했어요. 복사 단축키로 복사해 주세요.");
    }
  };
  useEffect(() => {
    if (
      shareImportStarted.current ||
      !new URLSearchParams(location.hash.slice(1)).has("board")
    )
      return;
    shareImportStarted.current = true;
    const hash = location.hash;
    void (async () => {
      try {
        const data = await readShareHash(hash);
        if (!validDoc(data)) throw new Error("invalid-board");
        const entry: StoredBoard = { id: uid(), doc: data };
        if (!activateBoard(entry.id, [...boardsRef.current, entry])) return;
        const remaining = new URLSearchParams(location.hash.slice(1));
        remaining.delete("board");
        history.replaceState(
          null,
          "",
          location.pathname +
            location.search +
            (remaining.size ? `#${remaining}` : ""),
        );
        setTimeout(() => fit(data.nodes), 80);
        notify("공유 링크의 보드를 새 보드로 가져왔어요.");
      } catch {
        notify(
          "공유 링크가 올바르지 않거나 손상되었습니다. 링크 전체를 확인해 주세요.",
        );
      }
    })();
  }, []);
  const exportJson = () => {
    download(
      docRef.current.title + ".json",
      JSON.stringify(docRef.current, null, 2),
      "application/json",
    );
    setExportOpen(false);
    notify("보드를 JSON 파일로 내보냈어요.");
  };
  const exportSvg = () => {
    const svg = createBoardSvg(docRef.current);
    if (!svg) {
      notify("먼저 보드에 요소를 추가해 주세요.");
      return;
    }
    download(docRef.current.title + ".svg", svg, "image/svg+xml");
    setExportOpen(false);
    notify("SVG 파일로 내보냈어요.");
  };
  const exportJourneyHtml = async (mode: JourneyHtmlMode) => {
    if (journeyExportRunning.current) return;
    const doc = docRef.current;
    const journey = activeJourney(doc);
    if (!journey?.scenes.length) {
      notify("발표 여정에 먼저 장면을 추가해 주세요.");
      return;
    }
    const world = canvasRef.current?.querySelector<HTMLElement>(".world");
    if (!world) return;
    journeyExportRunning.current = true;
    setJourneyExportBusy(true);
    setExportOpen(false);
    try {
      const html = await createJourneyHtml(doc, world, mode);
      const filename =
        `${doc.title} - ${journey.title.trim() || "발표 여정"}`.replace(
          /[\\/:*?"<>|\u0000-\u001f]/g,
          "_",
        );
      const label = mode === "presenter" ? "발표자용" : "배포용";
      download(`${filename} - ${label}.html`, html, "text/html;charset=utf-8");
      notify(`${label} HTML로 내보냈어요.`);
    } catch (error) {
      notify(
        error instanceof Error && error.message === "content-loading"
          ? "콘텐츠를 불러오는 중입니다. 잠시 후 다시 내보내 주세요."
          : "발표 여정 HTML을 만들지 못했습니다. 다시 시도해 주세요.",
      );
    } finally {
      journeyExportRunning.current = false;
      setJourneyExportBusy(false);
    }
  };
  const importJson = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw Error();
      const data = JSON.parse(await file.text());
      if (!validDoc(data)) throw Error();
      commit(() => data, "replace");
      resetAfterImport();
      setTimeout(() => fit(data.nodes), 50);
      notify("보드를 불러왔어요.");
    } catch {
      notify("올바른 Whole Board JSON 파일을 선택해 주세요.");
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  return {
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
  };
}
