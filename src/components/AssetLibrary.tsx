import {
  vectorAssets,
  vectorCategories,
  searchVectors,
} from "../lib/vector-assets";
import { useState } from "react";
import { Search, Sticker, Plus } from "lucide-react";
import {
  emojiCatalog,
  emojiCategories,
  searchEmoji,
} from "../lib/emoji-catalog";
export function AssetLibrary({
  colors,
  color,
  onColor,
  onAdd,
  onOpenSaved,
  isSelected,
  hint,
}: {
  colors: string[];
  color: string;
  onColor: (color: string) => void;
  onOpenSaved?: () => void;
  isSelected?: (asset: {
    icon?: string;
    emoji?: string;
    color?: string;
  }) => boolean;
  hint?: string;
  onAdd: (
    asset: { icon?: string; emoji?: string; color?: string },
    label: string,
  ) => void;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("전체");
  const [category, setCategory] = useState("전체");
  const [limit, setLimit] = useState(120);
  const emojis = kind === "아이콘" ? [] : searchEmoji(query, category);
  const [vectorCategory, setVectorCategory] = useState("전체");
  const [vectorLimit, setVectorLimit] = useState(36);
  const [ink, setInk] = useState("#355344");
  const vectors =
    kind === "이모지" || category !== "전체"
      ? []
      : searchVectors(query, vectorCategory);
  const basicOnly = vectorCategory === "기본 아이콘";
  return (
    <>
      <div className="search-box asset-search">
        <Search size={15} />
        <input
          aria-label="아이콘·이모지 검색"
          placeholder="감정, 동물, 도구, rocket, 🚀…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(120);
            setVectorLimit(36);
          }}
        />
      </div>
      <div
        className="filter-tabs asset-type-tabs"
        role="tablist"
        aria-label="아이콘·이모지 종류"
      >
        {["전체", "이모지", "아이콘"].map((type) => (
          <button
            key={type}
            role="tab"
            aria-selected={kind === type}
            className={kind === type ? "active" : ""}
            onClick={() => {
              setKind(type);
              setCategory("전체");
              setLimit(120);
              setVectorCategory("전체");
              setVectorLimit(36);
            }}
          >
            {type}
          </button>
        ))}
        {onOpenSaved && <button onClick={onOpenSaved}>내 보관함</button>}
        <span>{emojis.length + vectors.length}개</span>
      </div>
      {kind !== "아이콘" && (
        <div className="emoji-categories" role="group" aria-label="이모지 분류">
          {["전체", ...emojiCategories].map((group) => (
            <button
              key={group}
              aria-pressed={category === group}
              onClick={() => {
                setCategory(group);
                setLimit(120);
              }}
            >
              {group}
            </button>
          ))}
        </div>
      )}
      {(!!vectors.length || kind === "아이콘") && (
        <>
          <div className="asset-section-heading">
            <strong>아이콘</strong>
            <span>{vectors.length}개</span>
            <select
              aria-label="아이콘 분류"
              value={vectorCategory}
              onChange={(e) => {
                setVectorCategory(e.target.value);
                setVectorLimit(36);
              }}
            >
              {["전체", ...vectorCategories].map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
          <div className="icon-color-row">
            <span>{basicOnly ? "배경 색상" : "선 색상"}</span>
            {(basicOnly
              ? colors
              : [
                  "#355344",
                  "#243e35",
                  "#2563eb",
                  "#b45309",
                  "#9333ea",
                  "#dc2626",
                ]
            ).map((c) => (
              <button
                key={c}
                title={c}
                aria-label={`아이콘 색상 ${c}`}
                style={{ background: c }}
                className={(basicOnly ? color : ink) === c ? "chosen" : ""}
                onClick={() => {
                  setInk(c);
                  onColor(c);
                }}
              />
            ))}
          </div>
          <div className="asset-grid vector-assets">
            {vectors
              .slice(0, vectorLimit)
              .map(({ id: key, Icon, label, technical }) => (
                <button
                  key={key}
                  title={label}
                  aria-pressed={isSelected?.({
                    icon: key,
                    color: technical ? ink : color,
                  })}
                  onClick={() =>
                    onAdd({ icon: key, color: technical ? ink : color }, label)
                  }
                >
                  <Icon size={27} strokeWidth={1.4} />
                  <span>{label}</span>
                </button>
              ))}
          </div>
          {vectors.length > vectorLimit && (
            <button
              className="emoji-load-more"
              onClick={() => setVectorLimit((count) => count + 36)}
            >
              <Plus size={13} />
              아이콘 더 보기{" "}
              <span>
                {Math.min(vectorLimit, vectors.length)} / {vectors.length}
              </span>
            </button>
          )}
        </>
      )}
      {!!emojis.length && (
        <>
          <div className="asset-section-heading">
            <strong>유니코드 이모지</strong>
            <span>{emojis.length}개</span>
          </div>
          <div className="asset-grid emoji-assets">
            {emojis.slice(0, limit).map(([emoji, name]) => (
              <button
                key={emoji}
                title={`${emoji} ${name}`}
                aria-label={`${name} 이모지 추가`}
                aria-pressed={isSelected?.({ emoji })}
                onClick={() => onAdd({ emoji }, name)}
              >
                <span className="emoji-glyph" aria-hidden="true">
                  {emoji}
                </span>
                <span className="emoji-label">{name}</span>
              </button>
            ))}
          </div>
          {emojis.length > limit && (
            <button
              className="emoji-load-more"
              onClick={() => setLimit((count) => count + 120)}
            >
              <Plus size={13} />더 보기{" "}
              <span>
                {Math.min(limit, emojis.length)} / {emojis.length}
              </span>
            </button>
          )}
        </>
      )}
      {!vectors.length && !emojis.length && (
        <p className="asset-empty">
          검색 결과가 없습니다. 다른 단어나 이모지로 검색해 보세요.
        </p>
      )}
      <p className="panel-hint">
        <Sticker size={13} />
        {emojiCatalog.length.toLocaleString()}개 이모지 · {vectorAssets.length}
        개 아이콘 · {hint ?? "기본 캡션 없이 추가"}
      </p>
      <p className="emoji-source">
        이모지는 기기의 글꼴로 표시됩니다.{" "}
        <a
          href="https://unicode.org/emoji/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Unicode 16.0 · CLDR 46.1
        </a>{" "}
        ·{" "}
        <a
          href="./licenses/unicode.txt"
          target="_blank"
          rel="noopener noreferrer"
        >
          라이선스
        </a>
      </p>
    </>
  );
}
