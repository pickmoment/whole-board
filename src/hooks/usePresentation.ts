import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Doc, View } from "../lib/board-types";
import type { BoardDrag } from "../lib/editor-types";
import type { Bounds } from "../lib/selection-geometry";
import {
  activeJourney,
  captureViewport,
  journeyScenes,
  sceneView,
} from "../lib/presentation";

type Props = {
  doc: Doc;
  docRef: RefObject<Doc>;
  viewRef: RefObject<View>;
  canvasRef: RefObject<HTMLDivElement | null>;
  drag: RefObject<BoardDrag | null>;
  activeBoardId: string;
  setView: Dispatch<SetStateAction<View>>;
  fit: () => void;
  resetEditorInteraction: () => void;
};

export function usePresentation({
  doc,
  docRef,
  viewRef,
  canvasRef,
  drag,
  activeBoardId,
  setView,
  fit,
  resetEditorInteraction,
}: Props) {
  const [presentation, setPresentation] = useState(false);
  const [presentationJourney, setPresentationJourney] = useState(false);
  const [sceneTransition, setSceneTransition] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneRegionMode, setSceneRegionMode] = useState(false);
  const [sceneRegion, setSceneRegion] = useState<Bounds | null>(null);
  const beforePresentationView = useRef<View | null>(null);
  const viewportScene = () => {
    const el = canvasRef.current!;
    return captureViewport(viewRef.current, {
      w: el.clientWidth,
      h: el.clientHeight,
    });
  };
  const showScene = (index: number) => {
    if (presentation && !presentationJourney) return;
    const scenes = journeyScenes(docRef.current);
    const next = Math.max(0, Math.min(scenes.length - 1, index)),
      scene = scenes[next],
      canvas = canvasRef.current;
    if (!scene || !canvas) return;
    drag.current = null;
    setSceneTransition(true);
    setSceneIndex(next);
    setView(
      sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight }),
    );
  };
  const startPresentation = (withJourney = false) => {
    setPresentationJourney(withJourney);
    beforePresentationView.current = { ...viewRef.current };
    setSceneIndex(0);
    resetEditorInteraction();
    setPresentation(true);
  };
  const exitPresentation = () => {
    setPresentation(false);
    if (beforePresentationView.current) setView(beforePresentationView.current);
    beforePresentationView.current = null;
  };
  useLayoutEffect(() => {
    if (!presentation) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const layout = () => {
      const scene = presentationJourney
        ? journeyScenes(docRef.current)[sceneIndex]
        : null;
      setSceneTransition(!!scene);
      if (scene)
        setView(
          sceneView(scene, { w: canvas.clientWidth, h: canvas.clientHeight }),
        );
      else fit();
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [presentation, presentationJourney, sceneIndex]);
  useEffect(() => {
    setSceneIndex((i) =>
      Math.min(i, Math.max(0, journeyScenes(doc).length - 1)),
    );
  }, [journeyScenes(doc).length, activeBoardId]);
  useEffect(() => {
    setSceneIndex(0);
    setSceneRegionMode(false);
    setSceneRegion(null);
  }, [activeJourney(doc)?.id, activeBoardId]);
  return {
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
  };
}
