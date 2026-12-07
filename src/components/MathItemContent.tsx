import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { readMathWorksheet } from "../lib/math-worksheet";
import { MathResult, MathWorksheetView } from "./DeferredContent";

/** Fit the expression and result together, keeping their intrinsic size measurable. */
export function MathItemContent({ text }: { text: string }) {
  const sheet = useMemo(() => readMathWorksheet(text), [text]);
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const frame = viewport.current!,
      body = content.current!;
    const measure = () => {
      const style = getComputedStyle(body),
        area = getComputedStyle(frame);
      const width = parseFloat(style.width),
        height = parseFloat(style.height);
      if (!width || !height) return;
      const next = Math.min(
        parseFloat(area.width) / width,
        parseFloat(area.height) / height,
      );
      if (Number.isFinite(next) && next > 0)
        setFit((previous) =>
          Math.abs(previous - next) < 0.0001 ? previous : next,
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(body);
    return () => observer.disconnect();
  }, [text]);
  return (
    <div ref={viewport} className="math-item-viewport">
      <div
        ref={content}
        className="math-item-content"
        style={{ transform: `translate(-50%, -50%) scale(${fit})` }}
      >
        {sheet ? (
          <MathWorksheetView sheet={sheet} />
        ) : (
          <>
            <div className="math-expression">{text}</div>
            <div className="math-result">
              = <MathResult value={text} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
