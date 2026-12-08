import { isCalendarData } from "./calendar";
import { evaluateCalculation } from "./math-calculation";
import { createWorksheetExample } from "./math-worksheet-examples";
import { createMathStudy } from "./math-study-types";
import { readChart, chartError } from "./chart";
import type { Item, Kind } from "./board-types";
import { validAnchor } from "./vector-path";
import { compileExpression } from "./math-evaluation";
import { vectorAssets, vectorById } from "./vector-assets";
import { parseMindMap } from "./mindmap";
import { isFlashcardDeck, MAX_FLASHCARDS } from "./flashcard";
import {
  createMathWorksheet,
  isMathWorksheet,
  WORKSHEET_LIMITS,
} from "./math-worksheet";
import { evaluateMathWorksheet } from "./math-worksheet-evaluation";
import { embedUrl } from "./embed-url";

export class AIToolError extends Error {}
const point = (x: number, y: number, controls: object = {}) => ({
  x,
  y,
  ...controls,
});
/** Native anchors are local to each item; these four paths form one editable face. */
export const PATH_FACE_EXAMPLE: Item[] = [
  {
    id: "face-outline",
    type: "path",
    x: 40,
    y: 40,
    w: 200,
    h: 200,
    text: "",
    color: "#355344",
    strokeWidth: 3,
    closed: true,
    groupId: "face",
    path: [
      point(100, 0, { in: point(44.772, 0), out: point(155.228, 0) }),
      point(200, 100, { in: point(200, 44.772), out: point(200, 155.228) }),
      point(100, 200, { in: point(155.228, 200), out: point(44.772, 200) }),
      point(0, 100, { in: point(0, 155.228), out: point(0, 44.772) }),
    ],
  },
  {
    id: "face-eye-left",
    type: "path",
    x: 95,
    y: 110,
    w: 20,
    h: 3,
    text: "",
    color: "#355344",
    strokeWidth: 4,
    groupId: "face",
    path: [point(0, 0), point(20, 0)],
  },
  {
    id: "face-eye-right",
    type: "path",
    x: 165,
    y: 110,
    w: 20,
    h: 3,
    text: "",
    color: "#355344",
    strokeWidth: 4,
    groupId: "face",
    path: [point(0, 0), point(20, 0)],
  },
  {
    id: "face-smile",
    type: "path",
    x: 90,
    y: 160,
    w: 100,
    h: 50,
    text: "",
    color: "#355344",
    strokeWidth: 3,
    groupId: "face",
    path: [
      point(0, 0, { out: point(25, 50) }),
      point(100, 0, { in: point(75, 50) }),
    ],
  },
];
const guides: Record<Kind, string> = {
  calendar:
    'Monthly journal calendar, for stickers and short daily diary entries. text is JSON: {"version":1,"title":"Daily journal","month":"2026-12","entries":{"2026-12-08":{"stickers":["📚","😊"],"diary":"Read a book today."}}}. month is YYYY-MM (years 1000–9999), entry keys are valid YYYY-MM-DD dates. title max 120 characters; diary max 5000 characters; optional keyword:string (max 40 characters) is a short label shown beside the day number; stickers at most 4 unique strings: Unicode emoji (max 32 characters) or vector:ID:#rrggbb using an ID from the vector catalog and a six-digit hex color. Optional monthlyNotes:{"YYYY-MM":["monthly goal","another goal"]} stores ordered monthly goals (max 2000 characters per goal), managed in a separate dialog and displayed as a single horizontal row of blocks beside the compact month navigation. Preserve existing monthlyNotes when editing. Optional stickerPalette:string[] configures reusable sticker types for this calendar, using the same string format without duplicates. Preserve existing stickerPalette when editing unless asked to change it. An empty entries object is valid. Preserve entries across ALL months when editing; do not remove other months. No scheduled events or times. Prefer w:480,h:660.',
  todo: 'Native editable to-do checklist. text is Markdown: "# Title\\n\\n- [ ] Pending task\\n- [x] Completed task". Keep all tasks in a single todo node and preserve completion states when editing. Prefer w:360,h:280.',
  flashcard:
    'Editable memory-card deck (1–1000 cards). text is JSON: {"version":1,"title":"Study cards","cards":[{"question":"What is retrieval practice?","answer":"Recalling information from memory."}]}. Optional title:string (max 120 characters) names the deck. Every question and answer must be a nonempty string; both sides support Markdown. Use one flashcard node containing all requested pairs, not one sticky/text/canvas per pair. When editing, preserve all existing pairs unless asked to remove them. Study progress, shuffle/filter state and known/unknown flags are local UI state, not fields to generate. Prefer w:360,h:280.',
  chart:
    'Data sheet with optional chart visualization. type:table displays every raw cell as an editable table and accepts text and blanks without numeric mappings. text is JSON: {"version":1,"type":"table|bar|line|area|pie|donut|scatter|histogram|box|candlestick","title":"Title","data":[["Label","Value"],["A","10"]],"x":0,"series":[1],"open":1,"high":2,"low":3,"close":4}. All x,series,open,high,low,close fields are required even for tables and non-candlestick charts. For a table, x:0,series:[],open:0,high:0,low:0,close:0 is valid. Data cells must be strings; every row must have the same number of columns and the first row contains headers. x and series are zero-based column indices. Candlesticks require separate x/open/high/low/close columns with valid OHLC values. Optional dateRange:{from:"2026-01-01",to:"2026-12-31"} filters displayed candles inclusively without changing source data. Either bound may be omitted; date cells must include year/month/day. Indicators use the entire source history before filtering. Optional indicators (max 8): [{type:"sma",period:5,color:"#d69a4d"},{type:"ema",period:20,color:"#775caa"},{type:"column",column:5,color:"#31968e"}]. SMA/EMA use closing prices and full windows (1-1000 bars), with EMA seeded by SMA. Column overlays use the same price axis; blank indicator cells create gaps. Optional volume: zero-based column index, different from x/OHLC columns, renders nonnegative values in a separate lower panel sharing the date axis. Blank volume cells are omitted. Optional showRowNumbers:false hides row indices in table view. Optional showLegend:false hides the legend and expands the plot; default is true. Prefer w:600,h:360.',

  mindmap:
    "text is a plain indented tree, NOT Mermaid or JSON. One root line, then child lines indented with two spaces per level, e.g. Topic\\n  Idea\\n    Detail\\n  Plan. Max 500 lines and 16 levels. Renders an automatically arranged SVG mind map. Prefer w:900,h:500. Use this type when a mind map is requested.",
  embed:
    "External iframe content. text is an http(s) URL or user-supplied iframe snippet (only its src URL is used). YouTube watch/share/shorts links are converted to player URLs. Prefer w:560,h:350. Only use a URL supplied by the user.",
  text: "text is visible Markdown; variant:tree renders plain indented tree notes (one root, two spaces per child level) with inline editing and folding; supports task lists, tables, links. textAlign:left|center|right, verticalAlign:top|middle|bottom. textBackground:true makes color a visible background; opacity controls that background.",
  sticky:
    "text is Markdown, color is note background. Use textAlign and verticalAlign for placement.",
  rect: "Native rectangle; text is optional Markdown, color is fill. Default text alignment is center/middle.",
  ellipse:
    "Native ellipse; text is optional Markdown, color is fill. Set w=h for a circle.",
  diamond:
    "Native diamond; text is optional Markdown, color is fill. Leave ample room for text.",
  triangle:
    "Native upward triangle; text is optional Markdown, color is fill. Rotate to change direction.",
  arrow:
    "Native filled right arrow; text is optional Markdown, color is fill. Rotate to change direction. Optional arrowHeadLength:0.1..0.8 (default 0.35, fraction of total width), arrowShaftWidth:0.1..0.9 (default 0.5, fraction of total height).",
  frame:
    "Frame with Markdown title in text. variant:column creates a column heading instead of a decorative frame.",
  icon: "Choose icon from the supplied vector catalog OR emoji containing one Unicode emoji grapheme; emoji takes precedence. Set text to an empty string unless a caption was requested. Technical vectors use color for strokes and strokeWidth:0.5..4.",
  pen: "REQUIRED points:[[x,y],[x,y],...] with at least two distinct finite points, LOCAL to the node origin (NOT board coordinates). w/h must enclose the points at intrinsic scale. color and strokeWidth set line paint; text is not a drawing. No SVG strings.",
  path: "REQUIRED path:[{x,y,in?:{x,y},out?:{x,y}},...] with at least two anchors. All coordinates, including Bezier control handles, are LOCAL intrinsic pixels, not board/world coordinates. Adjacent anchors use a.out and b.in for cubic Bezier curves, or a straight line if no handles. closed:true joins the last anchor back to the first. w/h enclose the anchors and handles. color and strokeWidth set the stroke; optional fillColor is a hex color for the interior, or none (default) for no fill. path is an ARRAY, never an SVG d string; putting geometry in text, d or pathData renders nothing. Use multiple path items (one per disconnected stroke) and a shared groupId for compound illustrations.",
  math: `Native formats: for sequential calculations use plain newline-separated expressions, e.g. "100 * 2\\n+ 50\\n/ 5" (actual newline characters in text). Each row displays its computed result. ans refers to the previous nonblank row result; rows starting with +, -, *, / or ^ continue from it. The first row may start with unary minus; later independent negative expressions need parentheses, e.g. (-5). Blank rows are skipped, maximum 40 rows, 2000 characters per row. Preserve typed values (units, fractions, matrices) with ans. Do not use assignments or append fabricated results. For multi-line calculations prefer w:360,h:300,autoFit:both. (1) text is a valid mathjs expression such as sqrt(144), 2 inch to cm, det([[1,2],[3,4]]). (2) When the user asks for a worked solution, variables, steps or verification, text is JSON for a math-worksheet, NOT Markdown or LaTeX. Exact example: ${JSON.stringify(createMathWorksheet())}. All variable name/value/unit/note, step name/expression/note and check left/right/note fields are required strings (unit/note may be empty); version:1, kind:math-worksheet, title,problem,answer are required. Limits: ${WORKSHEET_LIMITS.variables} variables, ${WORKSHEET_LIMITS.steps} steps, ${WORKSHEET_LIMITS.checks} checks. Variable names and step names must be unique, start with a letter or underscore and contain only letters/digits/underscores; do not shadow mathjs functions/constants. Steps reference variables or earlier steps. Expressions and answer support finite real/complex numbers, fractions, numeric vectors/matrices (up to 400 entries), booleans and symbolic mathjs nodes; no assignment statements. Equality checks compare numeric collections and complex components; substitute numeric values before checking symbolic expressions. The UI calculates every result and check; never return fabricated result/pass fields. A deliberate counterexample may have a failed equality check. Worksheets may include optional graphs (up to 3), each with title/expression/variable/xUnit/yUnit/point strings and finite min/max numbers with min < max. Example graphs are shown above. The axis variable varies, all other worksheet variables and previous results are constants at their current values. xUnit assigns a unit to the axis input; yUnit converts the output (empty means infer); point is an optional worksheet expression evaluated at the current scope for a highlighted point. Optional yMin/yMax must be supplied together as finite numbers with yMin < yMax for fixed vertical axes; omit both for auto scaling. Numeric variables may have an optional range:{min,max,step} for exploration sliders with finite min < max and step > 0. Use fixed vertical axes when comparing coefficient changes. Use formula expressions, not plot() or HTML. Omit graphs or use [] if no graph is useful. Optional studies is an array of up to 8 native math study tools. Each tool has required kind/operation/expression/secondary/variable/point strings and finite min/max numbers. Kinds and operations: algebra:fraction|simplify|expand|factor; equation:solve; system:solve; inequality:solve; functions:compare; calculus:derivative|integral; linear:calculate; statistics:summary|binomial. Example: ${JSON.stringify(createMathStudy("equation"))}. Equation/inequality/factor support rational-coefficient polynomials of degree <=2; systems use 2x2..6x6 coefficient matrices in expression and RHS vector in secondary. Functions compare expression to optional secondary on [min,max]. Calculus uses a real continuous expression on a finite interval; derivative uses point. Statistics summary uses a real array; binomial uses expression=n,secondary=p,point=k. A study-only worksheet may have empty variables/steps/checks, blank answer, and no graphs. Study outputs are computed, never fabricate them. For a worked-solution request, include the original problem, named givens, explanatory notes on actual calculation steps, an answer expression and meaningful checks where applicable; a bare study-only card is for exploration, not a replacement for requested solution steps. Use fraction(n,d) in variables/steps when exact rational arithmetic is wanted; decimals such as 1/3 alone use the numeric evaluator. Do not state that a single substituted point proves a symbolic identity. Complete worked quadratic example: ${JSON.stringify(createWorksheetExample("quadratic-equation"))}. Complete worked definite-integral example: ${JSON.stringify(createWorksheetExample("integral-area"))}. Preserve the native studies, graphs and variable ranges when editing an existing worksheet unless the user asks to remove them. Never claim support for cubic equation tools or indefinite/improper integrals; state those tool limits in the Korean summary. For worksheets prefer w:520,h:600,autoFit:both.`,
  graph:
    "text is a numeric mathjs function of x, e.g. sin(x), x^2, cos(x)*2. The current plot uses x:-6..6 and approximately y:-4..4. Use an expression visible in that viewport; no plot() command, code or LaTeX.",
  mermaid:
    "text is valid Mermaid source (e.g. flowchart LR\\n A[Start] --> B[End]), without Markdown code fences. Use this when Mermaid is requested; prefer native nodes/edges for directly editable flowcharts.",
  canvas:
    "text is executable JavaScript, ONLY when the user requests JS Canvas, animation or interactive widgets. Runtime variables: canvas,ctx,width,height; draw((ctx,w,h)=>{...}) redraws on resize; animate((ctx,w,h,t)=>{...}) runs per frame. Use callback w/h for responsive layout. Register canvas pointer handlers or window keydown handlers for interaction. Runs isolated: no network, parent DOM, board storage, external libraries or external images. Do not use this instead of an explicitly requested path/pen/native tool.",
  image:
    "Existing embedded images can be moved/resized/rotated or have opacity edited. Retain their ID; imageSrc will be preserved. New external image generation is not available: do not invent URLs or base64 image data. Use native vectors/emoji/path for drawings.",
};
export const AI_TOOL_KINDS = Object.keys(guides) as Kind[];

export const AI_TOOL_GUIDE = `Native tool contracts (all node types):\n${Object.entries(
  guides,
)
  .map(([type, guide]) => `${type}: ${guide}`)
  .join(
    "\n",
  )}\nShared fields: id,type,x,y,w,h,text,color are required; w,h>0. Basic shapes rect/ellipse/diamond/triangle/arrow accept rotateText:boolean (default true; false keeps labels horizontal). rect/diamond/triangle/arrow accept cornerRadius:0..1000 in intrinsic pixels (rect defaults 8, others 0). Optional rotation (degrees), scale (positive; world w/h divided by scale is intrinsic size), groupId (same value groups related items), fontSize, lineHeight, autoFit:width|height|both, textAlign, verticalAlign, opacity. Never invent unsupported types such as line, svg, emoji, rectangle, circle, image-url. Use type:path for standalone lines, edges for connections, ellipse for circles, icon+emoji for emoji. Respect the tool explicitly requested by the user. A success summary must describe actual renderable nodes/edges returned.\nVector icon IDs and labels:\n${vectorAssets.map((a) => `${a.id}:${a.label}`).join(", ")}\nExample native path face (outline, two eyes and smile; all remain editable paths):\n${JSON.stringify(PATH_FACE_EXAMPLE)}`;

export function validateAITool(node: Item) {
  const fail = (message: string): never => {
    throw new AIToolError(
      `${node?.id || "항목"} (${node?.type || "알 수 없는 도구"}): ${message}`,
    );
  };
  if (!node || typeof node !== "object" || !Object.hasOwn(guides, node.type))
    fail("지원하지 않는 도구 형식입니다.");
  if (
    typeof node.color === "string" &&
    !/^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(node.color)
  )
    fail("color는 유효한 16진 색상이어야 합니다.");
  if (node.type === "path") {
    if (
      !Array.isArray(node.path) ||
      node.path.length < 2 ||
      !node.path.every(validAnchor)
    )
      fail(
        "패스에는 path 배열과 최소 2개의 {x,y} 앵커가 필요합니다. 곡선은 in/out 제어점을 사용하세요. text나 SVG 문자열만으로는 그려지지 않습니다.",
      );
    const points = node.path!.flatMap((p) => [
      p,
      ...(p.in ? [p.in] : []),
      ...(p.out ? [p.out] : []),
    ]);
    if (!points.some((p) => p.x !== points[0].x || p.y !== points[0].y))
      fail("패스의 모든 좌표가 같아 선이 보이지 않습니다.");
  }
  if (node.type === "pen") {
    if (
      !Array.isArray(node.points) ||
      node.points.length < 2 ||
      !node.points.every(
        (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
      )
    )
      fail("펜에는 points:[[x,y],...] 형태의 유효한 점이 최소 2개 필요합니다.");
    if (
      !node.points!.some(
        (p) => p[0] !== node.points![0][0] || p[1] !== node.points![0][1],
      )
    )
      fail("펜의 모든 점이 같아 선이 보이지 않습니다.");
  }
  const drawingPoints =
    node.type === "path"
      ? node.path!.flatMap((p) => [
          p,
          ...(p.in ? [p.in] : []),
          ...(p.out ? [p.out] : []),
        ])
      : node.type === "pen"
        ? node.points!.map(([x, y]) => ({ x, y }))
        : [];
  if (
    drawingPoints.length &&
    Number.isFinite(node.w) &&
    Number.isFinite(node.h) &&
    node.w > 0 &&
    node.h > 0
  ) {
    const scale = node.scale ?? 1,
      margin = node.strokeWidth ?? 3;
    if (
      drawingPoints.some(
        (p) =>
          p.x < -margin ||
          p.y < -margin ||
          p.x > node.w / scale + margin ||
          p.y > node.h / scale + margin,
      )
    )
      fail(
        "그림 좌표가 항목 영역 밖에 있습니다. path/points는 보드 좌표가 아닌 항목 내부 좌표이며 w/h가 제어점까지 포함해야 합니다.",
      );
  }
  if (node.type === "icon" && !node.emoji && !vectorById.has(node.icon || ""))
    fail("아이콘은 제공된 벡터 ID 또는 emoji를 지정해야 합니다.");
  if (
    ["math", "graph", "mermaid", "canvas"].includes(node.type) &&
    (typeof node.text !== "string" || !node.text.trim())
  )
    fail("도구의 내용이 비어 있습니다.");
  if (node.type === "calendar") {
    let calendar: unknown;
    try {
      calendar = JSON.parse(node.text);
    } catch {
      /* Report the format below. */
    }
    if (!isCalendarData(calendar))
      fail(
        '캘린더 text는 version:1, title, month(YYYY-MM), entries({"YYYY-MM-DD":{"stickers":[],"diary":""}}) 형식의 JSON이어야 합니다. 스티커는 하루 최대 4개, 일기는 5,000자까지 작성할 수 있습니다.',
      );
  }
  if (node.type === "flashcard") {
    let deck: unknown;
    try {
      deck = JSON.parse(node.text);
    } catch {
      fail(
        '암기카드 text는 {"version":1,"title":"제목","cards":[{"question":"질문","answer":"답"}]} 형식의 JSON이어야 합니다.',
      );
    }
    if (!isFlashcardDeck(deck))
      fail(
        `암기카드는 version:1, 선택 제목(120자 이하), cards 배열(1~${MAX_FLASHCARDS}개)과 문자열 question/answer가 필요합니다.`,
      );
    if (isFlashcardDeck(deck)) {
      const empty = deck.cards.findIndex(
        (card) => !card.question.trim() || !card.answer.trim(),
      );
      if (empty >= 0)
        fail(`암기카드 ${empty + 1}행의 질문과 답을 모두 입력해야 합니다.`);
    }
  }
  if (node.type === "embed" && !embedUrl(node.text))
    fail("외부 콘텐츠에는 유효한 http(s) URL 또는 iframe src가 필요합니다.");
  if (node.type === "chart") {
    try {
      const error = chartError(readChart(node.text));
      if (error) throw Error(error);
    } catch (error) {
      throw new AIToolError(
        error instanceof Error ? error.message : "차트 데이터를 확인해 주세요.",
      );
    }
  }
  if (node.type === "math") {
    if (node.text.trimStart().startsWith("{")) {
      let sheet: unknown;
      try {
        sheet = JSON.parse(node.text);
      } catch {
        fail("수학 풀이 시트의 text는 유효한 JSON이어야 합니다.");
      }
      if (!isMathWorksheet(sheet))
        fail(
          "수학 풀이 시트는 kind:math-worksheet, version:1, title/problem/variables/steps/checks/answer와 각 행의 필수 문자열 필드가 필요합니다.",
        );
      if (isMathWorksheet(sheet)) {
        const evaluated = evaluateMathWorksheet(sheet);
        if (!evaluated.valid) {
          const detail = [
            ...evaluated.variables,
            ...evaluated.steps,
            ...evaluated.checks,
            ...evaluated.graphs,
            ...evaluated.studies,
            evaluated.answer,
          ].find((value) => value.error)?.error;
          fail(
            `수학 풀이 시트를 계산할 수 없습니다: ${detail || "변수·단계·단위·답을 확인해 주세요."}`,
          );
        }
      }
    } else {
      try {
        const error = evaluateCalculation(node.text).find(
          (row) => row.error,
        )?.error;
        if (error || !node.text.trim())
          throw Error(error || "계산식이 비어 있습니다.");
      } catch {
        fail("계산할 수 없는 수식입니다. 유효한 mathjs 식을 사용하세요.");
      }
    }
  }
  if (node.type === "graph") {
    try {
      const fn = compileExpression(node.text.replace(/^y\s*=\s*/, ""));
      let visible = false;
      for (let i = 0; i <= 240; i++) {
        try {
          const y = Number(fn.evaluate({ x: i / 20 - 6 }));
          if (Number.isFinite(y) && y >= -4 && y <= 4) {
            visible = true;
            break;
          }
        } catch {}
      }
      if (!visible)
        fail(
          "현재 그래프 범위(x: -6~6, y: 약 -4~4)에 표시할 수 있는 숫자 함수가 아닙니다.",
        );
    } catch (error) {
      if (error instanceof AIToolError) throw error;
      fail("그래프 식을 해석할 수 없습니다.");
    }
  }
  if (node.type === "canvas") {
    try {
      new Function(
        "canvas",
        "ctx",
        "width",
        "height",
        "draw",
        "animate",
        node.text,
      );
    } catch (error) {
      if (error instanceof SyntaxError)
        fail("JavaScript Canvas 코드에 문법 오류가 있습니다.");
    }
  }
  if (
    node.type === "mindmap" ||
    (node.type === "text" && node.variant === "tree")
  ) {
    try {
      parseMindMap(node.text);
    } catch (error) {
      fail(
        error instanceof Error
          ? error.message
          : "마인드맵 들여쓰기를 확인해 주세요.",
      );
    }
  }
}
export async function validateAIMermaid(
  nodes: Item[],
  originals: Item[],
  signal: AbortSignal,
) {
  const changed = nodes.filter(
    (n) =>
      n.type === "mermaid" &&
      !originals.some((o) => JSON.stringify(o) === JSON.stringify(n)),
  );
  if (!changed.length) return;
  const mermaid = (await import("mermaid")).default;
  for (const node of changed) {
    if (signal.aborted) throw new DOMException("취소되었습니다.", "AbortError");
    try {
      await mermaid.parse(node.text);
    } catch {
      throw new AIToolError(
        `${node.id} (mermaid): Mermaid 문법을 확인해 주세요. 코드 블록 표시 없이 유효한 다이어그램 소스를 반환해야 합니다.`,
      );
    }
  }
}
