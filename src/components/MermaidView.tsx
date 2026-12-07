import {
  DEFAULT_BOARD_FONT,
  DEFAULT_BOARD_FONT_SIZE,
} from "../lib/board-defaults";
import { useEffect, useState } from "react";
import { fontFamily, loadWebFont } from "../lib/fonts";

let mermaidPromise: Promise<typeof import("mermaid")> | null = null;
let renderQueue: Promise<unknown> = Promise.resolve();

// initialize() changes Mermaid's global configuration. Keep it and render()
// together so diagrams with different fonts cannot overwrite one another.
function enqueueRender<T>(render: () => Promise<T>): Promise<T> {
  const pending = renderQueue.then(render, render);
  renderQueue = pending.catch(() => {});
  return pending;
}

export function MermaidView({
  source,
  font = DEFAULT_BOARD_FONT,
  fontSize = DEFAULT_BOARD_FONT_SIZE,
}: {
  source: string;
  font?: string;
  fontSize?: number;
}) {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState(false);
  const [fontRevision, setFontRevision] = useState(0);
  const family = fontFamily(font);
  useEffect(() => {
    const loaded = (event: FontFaceSetLoadEvent) => {
      const primary = family.split(",")[0].trim().replaceAll('"', "");
      if (
        event.fontfaces.some(
          (face) => face.family.replaceAll('"', "") === primary,
        )
      )
        setFontRevision((value) => value + 1);
    };
    document.fonts.addEventListener("loadingdone", loaded);
    return () => document.fonts.removeEventListener("loadingdone", loaded);
  }, [family]);
  useEffect(() => {
    let active = true;
    setError(false);
    const timer = setTimeout(async () => {
      try {
        await loadWebFont(font, fontSize, source);
        if (!active) return;
        const result = await enqueueRender(async () => {
          const m = await (mermaidPromise ||= import("mermaid"));
          if (!active) return null;
          m.default.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            suppressErrorRendering: true,
            fontFamily: family,
            fontSize,
            theme: "base",
            themeVariables: {
              primaryColor: "#e1ebdd",
              primaryBorderColor: "#8a9c87",
              primaryTextColor: "#354b3b",
              lineColor: "#8a9c87",
              fontFamily: family,
              fontSize: `${fontSize}px`,
            },
            flowchart: { htmlLabels: false },
            sequence: {
              actorFontSize: fontSize,
              noteFontSize: fontSize,
              messageFontSize: fontSize,
              actorFontFamily: family,
              noteFontFamily: family,
              messageFontFamily: family,
            },
            er: { fontSize },
          });
          return m.default.render("mermaid-" + crypto.randomUUID(), source);
        });
        if (active && result) setSvg(result.svg);
      } catch {
        if (active) {
          setError(true);
          setSvg("");
        }
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source, font, family, fontSize, fontRevision]);
  if (error)
    return (
      <div className="mermaid-content error-text">
        다이어그램 문법을 확인해 주세요.
      </div>
    );
  if (!svg)
    return (
      <div className="mermaid-content">
        <span className="loading-diagram">다이어그램 그리는 중…</span>
      </div>
    );
  return (
    <div
      className="mermaid-content"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
