import type { BoardJourney, BoardScene, Doc, View } from "./board-types";
export function captureViewport(view: View, size: { w: number; h: number }) {
  return {
    x: -view.x / view.zoom,
    y: -view.y / view.zoom,
    w: size.w / view.zoom,
    h: size.h / view.zoom,
  };
}
export function sceneView(
  scene: BoardScene,
  size: { w: number; h: number },
): View {
  const zoom = Math.min(size.w / scene.w, size.h / scene.h);
  return {
    zoom,
    x: (size.w - scene.w * zoom) / 2 - scene.x * zoom,
    y: (size.h - scene.h * zoom) / 2 - scene.y * zoom,
  };
}

// Legacy single-journey boards stay readable until journey management is used.
export function boardJourneys(doc: Doc): BoardJourney[] {
  return doc.journeys !== undefined
    ? doc.journeys
    : [{ id: "default", title: "발표 여정 1", scenes: doc.scenes || [] }];
}
export function activeJourney(doc: Doc): BoardJourney | undefined {
  const journeys = boardJourneys(doc);
  return (
    journeys.find((journey) => journey.id === doc.activeJourneyId) ||
    journeys[0]
  );
}
export function journeyScenes(doc: Doc): BoardScene[] {
  return activeJourney(doc)?.scenes || [];
}
export function withJourneys(
  doc: Doc,
  journeys: BoardJourney[],
  activeId?: string,
): Doc {
  const { scenes: _legacy, ...rest } = doc;
  return { ...rest, journeys, activeJourneyId: activeId };
}
export function updateJourneyScenes(doc: Doc, scenes: BoardScene[]): Doc {
  if (doc.journeys === undefined) return { ...doc, scenes };
  const active = activeJourney(doc);
  if (!active) return doc;
  return {
    ...doc,
    journeys: doc.journeys.map((journey) =>
      journey.id === active.id ? { ...journey, scenes } : journey,
    ),
  };
}
export function validScenes(value: unknown): value is BoardScene[] {
  if (!Array.isArray(value) || value.length > 100) return false;
  return (
    new Set(value.map((scene) => scene?.id)).size === value.length &&
    value.every(
      (scene) =>
        scene &&
        typeof scene.id === "string" &&
        typeof scene.title === "string" &&
        (scene.script === undefined ||
          (typeof scene.script === "string" && scene.script.length <= 20_000)) &&
        [scene.x, scene.y, scene.w, scene.h].every(Number.isFinite) &&
        scene.w > 0 &&
        scene.h > 0,
    )
  );
}
export function validJourneys(doc: Doc): boolean {
  if (doc.journeys === undefined) return doc.activeJourneyId === undefined;
  const journeys = doc.journeys;
  return (
    Array.isArray(journeys) &&
    journeys.length <= 100 &&
    new Set(journeys.map((journey) => journey?.id)).size === journeys.length &&
    journeys.every(
      (journey) =>
        journey &&
        typeof journey.id === "string" &&
        journey.id.length > 0 &&
        typeof journey.title === "string" &&
        journey.title.length <= 100 &&
        validScenes(journey.scenes),
    ) &&
    (doc.activeJourneyId === undefined ||
      journeys.some((journey) => journey.id === doc.activeJourneyId))
  );
}
