import { DEFAULT_BOARD_FONT } from "./board-defaults";
export const WEB_FONTS = [
  {
    id: "noto-sans",
    label: "본고딕",
    family: '"Noto Sans KR", sans-serif',
    google: "Noto+Sans+KR:wght@400;500;600;700",
  },
  {
    id: "nanum-gothic",
    label: "나눔고딕",
    family: '"Nanum Gothic", sans-serif',
    google: "Nanum+Gothic:wght@400;700;800",
  },
  {
    id: "plex-sans",
    label: "IBM 고딕",
    family: '"IBM Plex Sans KR", sans-serif',
    google: "IBM+Plex+Sans+KR:wght@400;500;600;700",
  },
  {
    id: "gowun-dodum",
    label: "고운돋움",
    family: '"Gowun Dodum", sans-serif',
    google: "Gowun+Dodum",
  },
  {
    id: "nanum-myeongjo",
    label: "나눔명조",
    family: '"Nanum Myeongjo", serif',
    google: "Nanum+Myeongjo:wght@400;700;800",
  },
  {
    id: "gowun-batang",
    label: "고운바탕",
    family: '"Gowun Batang", serif',
    google: "Gowun+Batang:wght@400;700",
  },
  {
    id: "ridi-batang",
    label: "리디바탕",
    family: '"RIDIBatang", serif',
    bundled: true,
  },
  {
    id: "nanum-square-round",
    label: "나눔스퀘어라운드",
    family: '"NanumSquareRound", sans-serif',
    bundled: true,
  },
  {
    id: "lee-seoyun",
    label: "이서윤체",
    family: '"LeeSeoyun", cursive',
    bundled: true,
  },
  {
    id: "d2coding",
    label: "D2Coding",
    family: '"D2Coding", monospace',
    bundled: true,
  },
  {
    id: "nanum-pen",
    label: "나눔손글씨",
    family: '"Nanum Pen Script", cursive',
    google: "Nanum+Pen+Script",
  },
  {
    id: "kyobo-handwriting-2019",
    label: "교보 손글씨 2019",
    family: '"KyoboHand", cursive',
    bundled: true,
  },
  {
    id: "hi-melody",
    label: "Hi Melody",
    family: '"Hi Melody", cursive',
    google: "Hi+Melody",
  },
  {
    id: "poor-story",
    label: "Poor Story",
    family: '"Poor Story", cursive',
    google: "Poor+Story",
  },
  {
    id: "dm-sans",
    label: "DM Sans",
    family: '"DM Sans", "Noto Sans KR", sans-serif',
    google: "DM+Sans:wght@400;500;600;700",
  },
  {
    id: "pretendard",
    label: "Pretendard",
    family: 'Pretendard, "Noto Sans KR", sans-serif',
    css: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css",
  },
  {
    id: "suit",
    label: "SUIT",
    family: 'SUIT, "Noto Sans KR", sans-serif',
    css: "https://cdn.jsdelivr.net/gh/sunn-us/SUIT@2.0.5/fonts/static/woff2/SUIT.css",
  },
  {
    id: "noto-serif",
    label: "Noto Serif KR",
    family: '"Noto Serif KR", serif',
    google: "Noto+Serif+KR:wght@400;600;700",
  },
  {
    id: "gothic-a1",
    label: "Gothic A1",
    family: '"Gothic A1", sans-serif',
    google: "Gothic+A1:wght@400;500;600;700",
  },
  { id: "jua", label: "주아체", family: "Jua, sans-serif", google: "Jua" },
  {
    id: "do-hyeon",
    label: "도현체",
    family: '"Do Hyeon", sans-serif',
    google: "Do+Hyeon",
  },
  {
    id: "gaegu",
    label: "개구체",
    family: "Gaegu, cursive",
    google: "Gaegu:wght@400;700",
  },
  {
    id: "plex-mono",
    label: "IBM Plex Mono",
    family: '"IBM Plex Mono", "Noto Sans KR", monospace',
    google: "IBM+Plex+Mono:wght@400;500;600;700",
  },
] as const;
export type FontId = (typeof WEB_FONTS)[number]["id"];
export const isFontId = (value: unknown): value is FontId =>
  WEB_FONTS.some((f) => f.id === value);
export const fontFamily = (id?: string) =>
  WEB_FONTS.find((f) => f.id === id)?.family ||
  WEB_FONTS.find((f) => f.id === DEFAULT_BOARD_FONT)!.family;
export function ensureWebFont(id: string) {
  const font = WEB_FONTS.find((f) => f.id === id);
  // Bundled @font-face declarations load their font file only when used.
  if (!font || "bundled" in font || document.getElementById("web-font-" + id))
    return;
  const link = document.createElement("link");
  link.id = "web-font-" + id;
  link.rel = "stylesheet";
  link.href =
    "css" in font
      ? font.css
      : "https://fonts.googleapis.com/css2?family=" +
        font.google +
        "&display=swap";
  document.head.appendChild(link);
}

export const FONT_GROUPS = [
  {
    label: "고딕 · 본문",
    ids: [
      "pretendard",
      "suit",
      "noto-sans",
      "nanum-gothic",
      "plex-sans",
      "gothic-a1",
      "gowun-dodum",
      "nanum-square-round",
    ],
  },
  {
    label: "명조 · 긴 글",
    ids: ["noto-serif", "nanum-myeongjo", "gowun-batang", "ridi-batang"],
  },
  { label: "제목 · 포인트", ids: ["jua", "do-hyeon"] },
  {
    label: "손글씨 · 메모",
    ids: [
      "kyobo-handwriting-2019",
      "hi-melody",
      "poor-story",
      "lee-seoyun",
      "nanum-pen",
      "gaegu",
    ],
  },
  { label: "영문 · 코드", ids: ["dm-sans", "plex-mono", "d2coding"] },
] as const;

export async function loadWebFont(id: string, size: number, sample: string) {
  ensureWebFont(id);
  const link = document.getElementById(
    "web-font-" + id,
  ) as HTMLLinkElement | null;
  if (link && !link.sheet) {
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        link.removeEventListener("load", finish);
        link.removeEventListener("error", finish);
        resolve();
      };
      const timer = window.setTimeout(finish, 2500);
      link.addEventListener("load", finish);
      link.addEventListener("error", finish);
    });
  }
  // An unavailable CDN must not prevent a diagram from rendering. If a font
  // arrives after this bound, loadingdone below schedules a fresh layout.
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 2500);
    document.fonts
      .load(`${size}px ${fontFamily(id)}`, sample)
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
}
