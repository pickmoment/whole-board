import { lazy, Suspense, type ComponentProps } from "react";

const LazyGraph = lazy(() =>
  import("./MathContent").then((module) => ({ default: module.Graph })),
);
export function Graph(props: ComponentProps<typeof LazyGraph>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyGraph {...props} />
    </Suspense>
  );
}

const LazyMathResult = lazy(() =>
  import("./MathContent").then((module) => ({ default: module.MathResult })),
);
export function MathResult(props: ComponentProps<typeof LazyMathResult>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyMathResult {...props} />
    </Suspense>
  );
}

const LazyFormulaInput = lazy(() =>
  import("./FormulaInput").then((module) => ({ default: module.FormulaInput })),
);
export function FormulaInput(props: ComponentProps<typeof LazyFormulaInput>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyFormulaInput {...props} />
    </Suspense>
  );
}

const LazyMathReference = lazy(() =>
  import("./FormulaInput").then((module) => ({
    default: module.MathReference,
  })),
);
export function MathReference(props: ComponentProps<typeof LazyMathReference>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyMathReference {...props} />
    </Suspense>
  );
}

const LazyMathPanel = lazy(() =>
  import("./MathPanel").then((module) => ({ default: module.MathPanel })),
);
export function MathPanel(props: ComponentProps<typeof LazyMathPanel>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyMathPanel {...props} />
    </Suspense>
  );
}

const LazyAIAssistant = lazy(() =>
  import("./AIAssistant").then((module) => ({ default: module.AIAssistant })),
);
export function AIAssistant(props: ComponentProps<typeof LazyAIAssistant>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyAIAssistant {...props} />
    </Suspense>
  );
}

const LazyChartEditor = lazy(() =>
  import("./ChartEditor").then((module) => ({ default: module.ChartEditor })),
);
export function ChartEditor(props: ComponentProps<typeof LazyChartEditor>) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyChartEditor {...props} />
    </Suspense>
  );
}

const LazyCodeItemEditor = lazy(() =>
  import("./CodeItemEditor").then((module) => ({
    default: module.CodeItemEditor,
  })),
);
export function CodeItemEditor(
  props: ComponentProps<typeof LazyCodeItemEditor>,
) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyCodeItemEditor {...props} />
    </Suspense>
  );
}

const LazyItemContentEditor = lazy(() =>
  import("./ItemContentEditor").then((module) => ({
    default: module.ItemContentEditor,
  })),
);
export function ItemContentEditor(
  props: ComponentProps<typeof LazyItemContentEditor>,
) {
  return (
    <Suspense fallback={<span role="status">불러오는 중…</span>}>
      <LazyItemContentEditor {...props} />
    </Suspense>
  );
}

const LazyMathWorksheetEditor = lazy(() =>
  import("./MathWorksheetEditor").then((module) => ({
    default: module.MathWorksheetEditor,
  })),
);
export function MathWorksheetEditor(
  props: ComponentProps<typeof LazyMathWorksheetEditor>,
) {
  return (
    <Suspense fallback={<span role="status">풀이 편집기 불러오는 중…</span>}>
      <LazyMathWorksheetEditor {...props} />
    </Suspense>
  );
}
const LazyMathWorksheetView = lazy(() =>
  import("./MathWorksheetView").then((module) => ({
    default: module.MathWorksheetView,
  })),
);
export function MathWorksheetView(
  props: ComponentProps<typeof LazyMathWorksheetView>,
) {
  return (
    <Suspense fallback={<span role="status">풀이 계산 중…</span>}>
      <LazyMathWorksheetView {...props} />
    </Suspense>
  );
}
