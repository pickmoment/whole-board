import type { BoardScene, View } from "./board-types";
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
