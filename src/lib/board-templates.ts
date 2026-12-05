import {
  BrainCircuit,
  Grid2X2,
  LayoutGrid,
  Network,
  Sigma,
  Users,
} from "lucide-react";
import type { Doc, Edge, Item, Kind } from "./board-types";
import { boardPalette as palette } from "./colors";
import { uid } from "./id";
const initialNodes: Item[] = [
  {
    id: "intro",
    type: "frame",
    x: 90,
    y: 120,
    w: 430,
    h: 215,
    text: "좋은 생각은,\n연결될 때 시작돼요.",
    color: "#e1ebdd",
  },
  {
    id: "note",
    type: "sticky",
    x: 590,
    y: 133,
    w: 206,
    h: 167,
    text: "만약 생각에\n경계가 없다면? ✨\n\n작은 질문에서 시작해 보세요.",
    color: "#f5e7a4",
    fontSize: 18,
  },
  {
    id: "idea",
    type: "icon",
    x: 852,
    y: 117,
    w: 98,
    h: 98,
    text: "",
    color: "#f5daca",
    icon: "Lightbulb",
  },
  {
    id: "caption",
    type: "text",
    x: 825,
    y: 232,
    w: 200,
    h: 44,
    text: "가능성을 발견하는 중…",
    color: "#ffffff",
    fontSize: 14,
  },
  {
    id: "label",
    type: "text",
    x: 94,
    y: 385,
    w: 400,
    h: 40,
    text: "생각을 꺼내고, 연결하고, 발전시키세요",
    color: "#ffffff",
    fontSize: 17,
  },
  {
    id: "step1",
    type: "rect",
    x: 95,
    y: 458,
    w: 164,
    h: 88,
    text: "01  발견하기\n어떤 문제가 있을까?",
    color: "#ffffff",
    fontSize: 15,
  },
  {
    id: "step2",
    type: "rect",
    x: 325,
    y: 458,
    w: 164,
    h: 88,
    text: "02  연결하기\n다른 관점으로 바라보기",
    color: "#e8e2f2",
    fontSize: 15,
  },
  {
    id: "step3",
    type: "rect",
    x: 555,
    y: 458,
    w: 164,
    h: 88,
    text: "03  만들어 보기\n작게, 일단 시작하기",
    color: "#f5daca",
    fontSize: 15,
  },
  {
    id: "graph",
    type: "graph",
    x: 813,
    y: 345,
    w: 296,
    h: 236,
    text: "sin(x)",
    color: "#ffffff",
  },
  {
    id: "hint",
    type: "text",
    x: 100,
    y: 595,
    w: 650,
    h: 34,
    text: "↳  빈 곳을 더블클릭해 첫 생각을 적어 보세요.",
    color: "#ffffff",
    fontSize: 14,
  },
];
export const initialDoc: Doc = {
  title: "가능성이 자라는 곳",
  nodes: initialNodes,
  edges: [
    { id: "e1", from: "step1", to: "step2", color: "#88978b" },
    { id: "e2", from: "step2", to: "step3", color: "#88978b" },
  ],
};
export const mermaidDefault =
  "flowchart LR\n  A[💡 아이디어] --> B{가능할까?}\n  B -->|Yes| C[🚀 실행]\n  B -->|다시 생각| A";
export const templates = [
  {
    id: "brainstorm",
    name: "브레인스토밍",
    desc: "작은 생각들을 큰 아이디어로",
    category: "아이디어",
    color: "#edf0df",
    icon: BrainCircuit,
  },
  {
    id: "mindmap",
    name: "마인드맵",
    desc: "생각 사이의 연결을 발견하세요",
    category: "아이디어",
    color: "#e8e3f0",
    icon: Network,
  },
  {
    id: "kanban",
    name: "칸반 보드",
    desc: "해야 할 일부터 완료까지",
    category: "계획",
    color: "#e0e9e0",
    icon: LayoutGrid,
  },
  {
    id: "swot",
    name: "SWOT 분석",
    desc: "네 가지 관점으로 기회 찾기",
    category: "분석",
    color: "#f3e6db",
    icon: Grid2X2,
  },
  {
    id: "journey",
    name: "사용자 여정 지도",
    desc: "경험의 흐름을 한눈에",
    category: "계획",
    color: "#e3edf2",
    icon: Users,
  },
  {
    id: "math",
    name: "수학 노트",
    desc: "공식에서 그래프까지 한곳에",
    category: "분석",
    color: "#eee6da",
    icon: Sigma,
  },
];
export function templateDoc(
  id: string,
  ox: number,
  oy: number,
): { nodes: Item[]; edges: Edge[] } {
  const nodes: Item[] = [],
    edges: Edge[] = [];
  const node = (
    type: Kind,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    color = "#ffffff",
    extra: Partial<Item> = {},
  ) => {
    const n = {
      id: uid(),
      type,
      x: x + ox,
      y: y + oy,
      w,
      h,
      text,
      color,
      ...extra,
    };
    nodes.push(n);
    return n.id;
  };
  const edge = (from: string, to: string) =>
    edges.push({ id: uid(), from, to, color: "#8b9b8a" });
  const title = templates.find((t) => t.id === id)?.name || "";
  node("text", 0, 0, 600, 55, title, "#ffffff", { fontSize: 28 });
  if (id === "brainstorm") {
    node(
      "text",
      0,
      65,
      600,
      40,
      "판단은 잠시 내려놓고, 떠오르는 모든 생각을 적어 보세요.",
      "#ffffff",
      { fontSize: 15 },
    );
    [
      "해결하고 싶은 문제",
      "만약에…?",
      "전혀 다른 관점",
      "가장 대담한 생각",
      "지금 할 수 있는 일",
      "더 알고 싶은 것",
    ].forEach((t, i) =>
      node(
        "sticky",
        (i % 3) * 230,
        145 + Math.floor(i / 3) * 210,
        200,
        175,
        t,
        palette[1 + (i % 5)],
      ),
    );
  }
  if (id === "mindmap") {
    const center = node("rect", 270, 220, 200, 100, "중심 아이디어", "#e1ebdd");
    ["왜 필요할까?", "어떻게 할까?", "누구를 위해?", "다음 단계는?"].forEach(
      (t, i) => {
        const n = node(
          "rect",
          i % 2 ? 550 : 0,
          i < 2 ? 80 : 390,
          190,
          85,
          t,
          palette[i + 1],
        );
        edge(center, n);
      },
    );
  }
  if (id === "kanban") {
    ["해야 할 일", "진행 중", "완료"].forEach((t, i) => {
      node(
        "frame",
        i * 255,
        95,
        235,
        390,
        t,
        ["#edf0eb", "#eeebf4", "#e3ede6"][i],
        { variant: "column" },
      );
      node(
        "sticky",
        i * 255 + 18,
        215,
        200,
        110,
        ["첫 번째 작업을 적으세요", "집중하고 있는 일", "완료한 일을 모으세요"][
          i
        ],
        palette[i + 1],
        { fontSize: 15 },
      );
    });
  }
  if (id === "swot") {
    [
      "Strengths · 강점",
      "Weaknesses · 약점",
      "Opportunities · 기회",
      "Threats · 위협",
    ].forEach((t, i) => {
      node(
        "rect",
        (i % 2) * 340,
        90 + Math.floor(i / 2) * 225,
        310,
        200,
        t,
        palette[i + 1],
        { fontSize: 20 },
      );
    });
  }
  if (id === "journey") {
    let prev = "";
    ["발견", "탐색", "결정", "사용", "공유"].forEach((t, i) => {
      const n = node("rect", i * 165, 105, 145, 80, t, palette[2 + (i % 4)]);
      if (prev) edge(prev, n);
      prev = n;
      node(
        "sticky",
        i * 165,
        240,
        145,
        150,
        "행동\n\n생각과 감정",
        palette[1],
        { fontSize: 15 },
      );
    });
  }
  if (id === "math") {
    node("math", 0, 100, 310, 165, "sqrt(3^2 + 4^2)");
    node("graph", 350, 100, 360, 290, "sin(x)");
    node(
      "sticky",
      0,
      310,
      310,
      150,
      "관찰한 패턴과 가설을 기록하세요.",
      "#f5e7a4",
    );
  }
  return { nodes, edges };
}
