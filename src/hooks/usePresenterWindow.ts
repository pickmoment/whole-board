import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Doc } from "../lib/board-types";
import { journeyScenes } from "../lib/presentation";
import { installInputModality } from "../lib/input-modality";
import {
  presenterDocument,
  openPresenterPopup,
  type PresenterState,
} from "../lib/presenter-window";

export function usePresenterWindow({
  doc,
  sceneIndex,
  presentation,
  presentationJourney,
  showScene,
  notify,
}: {
  doc: Doc;
  sceneIndex: number;
  presentation: boolean;
  presentationJourney: boolean;
  showScene: (index: number) => void;
  notify: (message: string) => void;
}) {
  const child = useRef<Window | null>(null);
  const token = useRef(crypto.randomUUID());
  const [presenterOpen, setPresenterOpen] = useState(false);
  const state = (index = sceneIndex): PresenterState => {
    const scenes = journeyScenes(doc);
    const scene = scenes[index];
    return {
      type: "whole-board-presenter-state",
      token: token.current,
      index,
      total: scenes.length,
      title: scene?.title || "",
      script: scene?.script || "",
    };
  };
  const close = () => {
    child.current?.close();
    child.current = null;
    setPresenterOpen(false);
  };
  const openPresenter = (index = sceneIndex) => {
    if (child.current && !child.current.closed) {
      child.current.focus();
      return;
    }
    const popup = openPresenterPopup(`whole-board-presenter-${token.current}`);
    if (!popup) {
      notify(
        "발표자 창을 열 수 없습니다. 이 사이트의 팝업을 허용한 후 다시 눌러 주세요.",
      );
      return;
    }
    child.current = popup;
    popup.document.open();
    popup.document.write(
      presenterDocument(
        state(index),
        `(${installInputModality.toString()})();`,
      ),
    );
    popup.document.close();
    setPresenterOpen(true);
    popup.focus();
  };
  const message = useEffectEvent((event: MessageEvent) => {
    if (
      !presentation ||
      !presentationJourney ||
      event.source !== child.current ||
      event.origin !== window.origin
    )
      return;
    const data = event.data;
    if (
      data?.type === "whole-board-presenter-navigate" &&
      data.token === token.current &&
      Number.isInteger(data.index)
    )
      showScene(data.index);
  });
  useEffect(() => {
    const listener = (event: MessageEvent) => message(event);
    const unload = () => child.current?.close();
    window.addEventListener("message", listener);
    window.addEventListener("pagehide", unload);
    return () => {
      window.removeEventListener("message", listener);
      window.removeEventListener("pagehide", unload);
      unload();
    };
  }, []);
  useEffect(() => {
    if (!presenterOpen) return;
    if (!presentation || !presentationJourney) {
      close();
      return;
    }
    if (child.current && !child.current.closed)
      child.current.postMessage(
        state(),
        window.origin === "null" ? "*" : window.origin,
      );
  }, [doc, sceneIndex, presentation, presentationJourney, presenterOpen]);
  useEffect(() => {
    if (!presenterOpen) return;
    const timer = window.setInterval(() => {
      if (child.current?.closed) {
        child.current = null;
        setPresenterOpen(false);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [presenterOpen]);
  return { openPresenter, presenterOpen };
}
