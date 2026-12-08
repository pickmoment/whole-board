import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Cloud,
  CloudUpload,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Settings2,
  X,
} from "lucide-react";
import type { DriveBackupController } from "../hooks/useDriveBackup";
import type { DriveFile } from "../lib/google-drive";
import { validGoogleClientId } from "../lib/google-drive-auth";

const timeLabel = (value?: string | number) =>
  value && Number.isFinite(new Date(value).getTime())
    ? new Date(value).toLocaleString("ko-KR", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
export function GoogleDriveDialog({
  drive,
  activeBoardId,
  boardTitle,
  boardIds,
  initialTab = "backup",
  onClose,
}: {
  drive: DriveBackupController;
  activeBoardId: string;
  boardTitle: string;
  boardIds: string[];
  initialTab?: "backup" | "restore" | "reload";
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tab = initialTab;
  const title =
    tab === "restore"
      ? "Google Drive에서 가져오기"
      : tab === "reload"
        ? "Google Drive에서 다시 불러오기"
        : "Google Drive 연결";
  const [fileQuery, setFileQuery] = useState("");
  const [clientId, setClientId] = useState(drive.settings.clientId);
  const [configurationOpen, setConfigurationOpen] = useState(
    !validGoogleClientId(drive.settings.clientId),
  );
  const [restoring, setRestoring] = useState<DriveFile | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [configurationError, setConfigurationError] = useState("");
  const activeStatus = drive.statuses[activeBoardId];
  const registration = drive.registrations[activeBoardId];
  const disabled = drive.busy || drive.connecting;
  const filteredFiles = drive.files.filter((file) =>
    file.name
      .normalize("NFC")
      .toLocaleLowerCase()
      .includes(fileQuery.normalize("NFC").toLocaleLowerCase().trim()),
  );
  useLayoutEffect(() => {
    const element = dialog.current!,
      previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    void drive.prepare();
    if (tab === "restore" && drive.connected) void drive.refresh();
  }, []);
  useEffect(() => {
    setRestoring(null);
    setOverwrite(false);
    setFileQuery("");
  }, [drive.account?.permissionId]);
  const restore = async (file: DriveFile) => {
    if (boardIds.includes(file.appProperties.wholeBoardId ?? ""))
      setRestoring(file);
    else if (await drive.restore(file)) onClose();
  };
  return (
    <dialog
      ref={dialog}
      className="drive-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="drive-dialog-heading">
        <div>
          <h2>
            <Cloud size={21} />
            {title}
          </h2>
          <p>
            {tab === "backup"
              ? "Drive의 whole-board 폴더에 보드별 파일 하나로 저장합니다."
              : tab === "reload"
                ? "현재 보드를 연결된 Drive 파일의 최신 내용으로 교체합니다."
                : "Drive에 저장한 보드를 검색하고 골라 가져옵니다."}
          </p>
        </div>
        <button type="button" aria-label="Drive 창 닫기" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="drive-dialog-body">
        <section
          className="drive-connection-card"
          aria-label="Google 계정 연결"
        >
          <div>
            <strong>
              {drive.connected
                ? drive.account?.displayName || "Google 계정 연결됨"
                : drive.expired
                  ? "Google에 다시 연결해 주세요"
                  : "Google Drive에 연결하세요"}
            </strong>
            <p>
              {drive.connected
                ? drive.account?.emailAddress
                : drive.settings.lastAccountEmail
                  ? `${drive.settings.lastAccountEmail} 계정으로 다시 연결합니다.`
                  : "앱이 만든 백업 파일에만 접근하며, 기존 Drive 파일은 읽지 않습니다."}
            </p>
          </div>
          {drive.connected ? (
            <button
              type="button"
              className="secondary-button"
              disabled={drive.connecting}
              onClick={() => drive.disconnect()}
            >
              연결 해제
            </button>
          ) : (
            <button
              type="button"
              className="primary-button"
              disabled={
                !validGoogleClientId(drive.settings.clientId) ||
                !drive.identityReady ||
                drive.connecting
              }
              onClick={() => void drive.connect()}
            >
              {drive.connecting && (
                <LoaderCircle size={15} className="drive-spinner" />
              )}
              {drive.connecting
                ? "연결 중…"
                : drive.expired
                  ? "다시 연결"
                  : "Google로 연결"}
            </button>
          )}
        </section>
        {drive.settings.lastAccountEmail && (
          <button
            type="button"
            className="drive-text-button"
            disabled={!drive.identityReady || disabled}
            onClick={() => void drive.connect(true)}
          >
            다른 계정 사용
          </button>
        )}
        {!drive.identityReady && (
          <div className="drive-library-status" role="status">
            {drive.preparing ? (
              "Google 로그인 모듈을 불러오는 중…"
            ) : (
              <button type="button" onClick={() => void drive.prepare()}>
                Google 로그인 모듈 다시 불러오기
              </button>
            )}
          </div>
        )}
        <div hidden={tab !== "backup"}>
          <section className="drive-current-board" aria-label="현재 보드 백업">
            <span className="drive-eyebrow">현재 보드</span>
            <h3>{boardTitle}</h3>
            <p aria-live="polite">
              {activeStatus?.phase === "saving"
                ? "Drive에 저장 중…"
                : activeStatus?.phase === "conflict"
                  ? "Drive 백업이 다른 곳에서 변경됐어요."
                  : activeStatus?.phase === "error"
                    ? activeStatus.message
                    : !registration
                      ? "이 보드를 Drive에 연결하고 첫 내용을 저장하세요."
                      : drive.needsBackup
                        ? `백업 필요 · 마지막 백업 이후 변경됐어요. (${timeLabel(registration.savedAt)})`
                        : `백업 완료 · 이 기기의 마지막 백업 내용과 같아요. (${timeLabel(registration.savedAt)})`}
            </p>
            <div className="drive-current-actions">
              <button
                type="button"
                className="primary-button"
                disabled={
                  !drive.connected ||
                  disabled ||
                  (!!registration && !drive.needsBackup)
                }
                onClick={async () => {
                  if (await drive.backupCurrent()) onClose();
                }}
              >
                <CloudUpload size={16} />
                {registration ? "드라이브에 저장" : "이 보드 연결하고 저장"}
              </button>
            </div>
            {activeStatus?.phase === "conflict" && !overwrite && (
              <button
                type="button"
                className="drive-text-button"
                disabled={disabled}
                onClick={() => setOverwrite(true)}
              >
                이 보드 내용으로 Drive 백업 덮어쓰기…
              </button>
            )}
            {overwrite && (
              <div
                className="drive-confirm"
                role="group"
                aria-label="Drive 덮어쓰기 확인"
              >
                <p>
                  Drive의 백업을 현재 보드 ‘{boardTitle}’ 내용으로 교체합니다.
                </p>
                <div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setOverwrite(false)}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={disabled}
                    onClick={async () => {
                      if (await drive.backupCurrent(true)) onClose();
                    }}
                  >
                    Drive 백업 덮어쓰기
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
        {tab === "reload" && (
          <section
            className="drive-current-board"
            aria-label="현재 보드 다시 불러오기"
          >
            <h3>{boardTitle}</h3>
            <p>
              {!registration
                ? "이 계정에 연결된 보드가 없어요. 새 보드 만들기의 Drive에서 가져오기를 이용해 주세요."
                : drive.needsBackup
                  ? "Drive에 저장하지 않은 변경 사항이 사라지고, Drive에 저장된 내용으로 교체됩니다. 계속할까요?"
                  : "연결된 Drive 파일의 최신 내용을 다시 불러옵니다."}
            </p>
            <div className="drive-current-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={disabled}
                onClick={onClose}
              >
                취소
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={!drive.connected || !registration || disabled}
                onClick={async () => {
                  if (await drive.reloadCurrent()) onClose();
                }}
              >
                {drive.busy ? (
                  <LoaderCircle size={16} className="drive-spinner" />
                ) : (
                  <RefreshCw size={16} />
                )}
                {drive.busy
                  ? "불러오는 중…"
                  : registration && drive.needsBackup
                    ? "변경 사항 버리고 다시 불러오기"
                    : "다시 불러오기"}
              </button>
            </div>
          </section>
        )}
        {drive.error && (
          <p className="drive-error" role="alert">
            {drive.error}
          </p>
        )}
        {tab === "restore" && !drive.connected && (
          <p className="drive-empty">
            Google Drive에 연결하면 가져올 보드 목록을 볼 수 있어요.
          </p>
        )}
        {drive.connected && tab === "restore" && (
          <section className="drive-files" aria-label="Drive 백업 목록">
            <div className="drive-section-heading">
              <h3>가져올 보드를 선택하세요</h3>
              <button
                type="button"
                title="Drive 백업 목록 새로고침"
                aria-label="Drive 백업 목록 새로고침"
                disabled={disabled}
                onClick={() => void drive.refresh()}
              >
                <RefreshCw size={15} />
              </button>
            </div>
            <input
              className="drive-file-search"
              aria-label="Drive 보드 검색"
              placeholder="보드 이름 검색"
              value={fileQuery}
              onChange={(event) => setFileQuery(event.target.value)}
            />
            {!drive.files.length && (
              <p className="drive-empty">
                아직 백업 파일이 없어요. 현재 보드를 먼저 백업해 보세요.
              </p>
            )}
            {!!drive.files.length && !filteredFiles.length && (
              <p className="drive-empty">검색과 일치하는 보드가 없어요.</p>
            )}
            {filteredFiles.map((file) => (
              <div className="drive-file-row" key={file.id}>
                <div>
                  <strong>
                    {file.name.replace(/\.whole-board\.json$/, "")}
                  </strong>
                  <span>{timeLabel(file.modifiedTime)}</span>
                </div>
                <a
                  href={`https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${file.name} Drive에서 보기`}
                  title="Drive에서 보기"
                >
                  <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={disabled}
                  aria-label={`${file.name} 불러오기`}
                  onClick={() => void restore(file)}
                >
                  불러오기
                </button>
              </div>
            ))}
            {restoring && (
              <div
                className="drive-confirm"
                role="group"
                aria-label="보드 복원 확인"
              >
                <p>
                  이 기기에 같은 보드가 있어요. ‘
                  {restoring.name.replace(/\.whole-board\.json$/, "")}’의 로컬
                  내용을 Drive 백업으로 교체합니다.
                </p>
                <div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setRestoring(null)}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={disabled}
                    onClick={async () => {
                      if (await drive.restore(restoring)) onClose();
                    }}
                  >
                    로컬 보드 교체
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
        <details
          className="drive-configuration"
          open={configurationOpen}
          onToggle={(event) => setConfigurationOpen(event.currentTarget.open)}
        >
          <summary>
            <Settings2 size={14} />
            Google 연결 설정
          </summary>
          <p>
            웹 애플리케이션용 OAuth 클라이언트 ID를 한 번 등록하세요. 배포
            주소의 도메인을 Google Cloud의 승인된 JavaScript 원본에 추가해야
            합니다.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!validGoogleClientId(clientId)) {
                setConfigurationError(
                  "123…-abc….apps.googleusercontent.com 형태의 웹 클라이언트 ID를 입력해 주세요.",
                );
                return;
              }
              setConfigurationError("");
              if (drive.saveClientId(clientId)) setConfigurationOpen(false);
            }}
          >
            <label>
              OAuth 클라이언트 ID
              <input
                aria-label="Google OAuth 클라이언트 ID"
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                placeholder="123456-….apps.googleusercontent.com"
                spellCheck={false}
                autoComplete="off"
              />
            </label>
            <button
              type="submit"
              className="secondary-button"
              disabled={disabled}
            >
              연결 설정 저장
            </button>
          </form>
          {configurationError && (
            <p className="drive-error" role="alert">
              {configurationError}
            </p>
          )}
          <ol>
            <li>
              <a
                href="https://console.cloud.google.com/apis/library/drive.googleapis.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Cloud에서 Drive API 사용 설정
              </a>
            </li>
            <li>
              <a
                href="https://console.cloud.google.com/auth/clients"
                target="_blank"
                rel="noopener noreferrer"
              >
                웹 애플리케이션 OAuth 클라이언트 만들기
              </a>
            </li>
            <li>
              동의 화면을 설정하고 테스트 중이라면 본인 Google 계정을 테스트
              사용자로 추가하세요.
            </li>
            <li>
              승인된 JavaScript 원본에 <code>{location.origin}</code>을
              추가하세요. 경로는 넣지 않습니다.
            </li>
          </ol>
        </details>
      </div>
    </dialog>
  );
}
