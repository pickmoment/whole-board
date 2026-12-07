import {
  evaluateCalculation,
  isMultilineCalculation,
} from "../lib/math-calculation";
import { MathValue } from "./MathValue";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  readMathWorksheet,
  writeMathWorksheet,
  type MathWorksheet,
} from "../lib/math-worksheet";
import { MathResult, MathWorksheetView } from "./DeferredContent";

/** Fit the expression and result together, keeping their intrinsic size measurable. */
export function MathItemContent({
  text,
  onChange,
  explore = false,
}: {
  text: string;
  onChange?: (text: string, history?: boolean) => void;
  explore?: boolean;
}) {
  const saved = useMemo(() => readMathWorksheet(text), [text]);
  const [exploration, setExploration] = useState<{
    source: string;
    sheet: MathWorksheet;
  } | null>(null);
  const sheet =
    explore && exploration?.source === text ? exploration.sheet : saved;
  const history = useRef(true);
  const change = (next: MathWorksheet) => {
    if (explore) setExploration({ source: text, sheet: next });
    else {
      const value = writeMathWorksheet(next);
      if (value === text) return;
      onChange?.(value, history.current);
      history.current = false;
    }
  };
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
          <MathWorksheetView
            sheet={sheet}
            onChange={onChange || explore ? change : undefined}
            onInteractionStart={() => {
              history.current = true;
            }}
          />
        ) : isMultilineCalculation(text) ? (
          <div className="math-calculation-card">
            {evaluateCalculation(text).map(
              (result, index) =>
                text.split(/\r?\n/)[index]?.trim() && (
                  <div className="math-calculation-row" key={index}>
                    <div className="math-expression">
                      {text.split(/\r?\n/)[index]}
                    </div>
                    <div className="math-result">
                      <MathValue value={result} prefix="= " />
                    </div>
                  </div>
                ),
            )}
          </div>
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
