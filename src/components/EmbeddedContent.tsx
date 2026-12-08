import { useFrameKeyboardFocus } from "../hooks/useFrameKeyboardFocus";
import { ContentControlStatus } from "./ContentControlStatus";
import { TextareaEditor } from "./TextareaEditor";
import { useRef, useState } from "react";
import { ExternalLink, LogOut, SquareMousePointer } from "lucide-react";
import { embedFrameUrl, embedUrl } from "../lib/embed-url";

export function EmbeddedContent({ url }: { url: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const src = embedUrl(url);
  const [interactiveUrl, setInteractiveUrl] = useState<string | null>(null);
  const interactive = !!src && interactiveUrl === src;
  const focused = useFrameKeyboardFocus(frame, interactive);
  return (
    <div
      className={`embedded-content${interactive ? " is-interactive" : ""}${interactive && focused ? " has-keyboard-focus" : ""}`}
    >
      {src && (
        <div
          className="canvas-runtime-controls embed-runtime-controls"
          role="group"
          aria-label="외부 콘텐츠 실행 도구"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          {interactive && <ContentControlStatus focused={focused} />}
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="외부 콘텐츠 새 탭에서 열기"
            title="새 탭에서 열기"
          >
            <ExternalLink size={13} />
          </a>
          <button
            aria-label={interactive ? "임베드 선택 모드" : "임베드 조작 모드"}
            aria-pressed={interactive}
            title={
              interactive ? "조작 종료 · 보드로 돌아가기" : "콘텐츠 조작 시작"
            }
            onClick={() => setInteractiveUrl(interactive ? null : src)}
          >
            {interactive ? (
              <LogOut size={15} aria-hidden="true" />
            ) : (
              <SquareMousePointer size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      )}
      {src ? (
        <iframe
          ref={frame}
          key={src}
          src={embedFrameUrl(src, window.location.href)}
          title="외부 콘텐츠"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          tabIndex={interactive ? 0 : -1}
          style={{ pointerEvents: interactive ? "auto" : "none" }}
        />
      ) : (
        <div className="embed-placeholder">
          속성창에서 URL 또는 iframe 코드를 입력하세요.
        </div>
      )}
    </div>
  );
}

export function EmbedUrlEditor({
  url,
  onApply,
}: {
  url: string;
  onApply: (url: string) => void;
}) {
  const [draft, setDraft] = useState(url);
  const [error, setError] = useState(false);
  return (
    <form
      className="embed-url-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (!embedUrl(draft)) {
          setError(true);
          return;
        }
        onApply(draft.trim());
        setError(false);
      }}
    >
      <label>
        URL 또는 iframe 코드
        <TextareaEditor
          aria-label="임베드 URL 또는 iframe 코드"
          value={draft}
          rows={4}
          spellCheck={false}
          placeholder={
            'https://www.youtube.com/watch?v=…\n또는 <iframe src="https://…"></iframe>'
          }
          onValueChange={(value) => {
            setDraft(value);
            setError(false);
          }}
        />
      </label>
      <button className="canvas-edit-button" type="submit">
        임베드 적용
      </button>
      {error && (
        <p role="alert">
          올바른 http 또는 https URL이나 src 주소가 있는 iframe 코드를
          입력하세요.
        </p>
      )}
      <p>
        영상 재생은 항목의 조작 모드를 켜세요. 사이트에서 임베드를 제한한 경우
        새 탭에서 열 수 있습니다.
      </p>
    </form>
  );
}
