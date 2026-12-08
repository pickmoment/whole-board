import { useEffect, useRef, useState } from "react";
import type { Doc, StoredBoard, View } from "../lib/board-types";
import {
  authorizeGoogleDrive,
  loadGoogleIdentity,
  revokeGoogleToken,
  type GoogleToken,
} from "../lib/google-drive-auth";
import {
  DriveConflictError,
  DriveRequestError,
  GoogleDriveClient,
  driveBoardDigest,
  type DriveAccount,
  type DriveBoardBackup,
  type DriveFile,
} from "../lib/google-drive";
import {
  DRIVE_SETTINGS_KEY,
  readDriveRegistrations,
  readDriveSettings,
  writeDriveRegistration,
  writeDriveSettings,
  type DriveRegistrations,
} from "../lib/drive-settings";

import {
  DRIVE_SESSION_KEY,
  clearDriveSession,
  readDriveSession,
  writeDriveSession,
} from "../lib/drive-session";

type Options = {
  boards: StoredBoard[];
  activeBoardId: string;
  doc: Doc;
  view: View;
  notify: (message: string) => void;
  onRestore: (backup: DriveBoardBackup) => boolean;
};
type Connection = {
  token: GoogleToken;
  account: DriveAccount;
  client: GoogleDriveClient;
  abort: AbortController;
};
export type DriveBoardStatus = {
  phase: "saving" | "saved" | "error" | "conflict";
  message?: string;
  file?: DriveFile;
};
export function useDriveBackup(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const [settings, setSettings] = useState(readDriveSettings);
  const [identityReady, setIdentityReady] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connection, setConnection] = useState<Connection | null>(null);
  const session = useRef<Connection | null>(null);
  const generation = useRef(0);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [registrations, setRegistrations] = useState<DriveRegistrations>(() => {
    const accountId =
      connection?.account.permissionId ?? settings.lastAccountId;
    return accountId ? readDriveRegistrations(accountId) : {};
  });
  const [dirtyBoards, setDirtyBoards] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<Record<string, DriveBoardStatus>>(
    {},
  );
  const [busy, setBusy] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const status = (id: string, value: DriveBoardStatus) =>
    setStatuses((current) => ({ ...current, [id]: value }));
  const snapshot = (id: string): StoredBoard | undefined => {
    const current = latest.current;
    const board = current.boards.find((item) => item.id === id);
    return (
      board &&
      (id === current.activeBoardId
        ? { ...board, doc: current.doc, view: current.view }
        : board)
    );
  };
  const remember = (
    current: Connection,
    boardId: string,
    file: DriveFile,
    digest: string,
  ) => {
    const registration = {
      fileId: file.id,
      version: file.version,
      digest,
      savedAt: Date.parse(file.modifiedTime ?? "") || Date.now(),
    };
    try {
      setRegistrations(
        writeDriveRegistration(
          current.account.permissionId,
          boardId,
          registration,
        ),
      );
    } catch {
      setRegistrations((before) => ({ ...before, [boardId]: registration }));
      setError(
        "Drive에는 저장했지만 이 기기의 백업 연결 정보를 보관하지 못했어요. 브라우저 저장 공간을 확인해 주세요.",
      );
    }
    setFiles((before) => [
      file,
      ...before.filter((item) => item.id !== file.id),
    ]);
  };
  const handleError = (failure: unknown, boardId?: string) => {
    if ((failure as Error).name === "AbortError") return;
    const message =
      failure instanceof Error
        ? failure.message
        : "Drive 백업을 완료하지 못했어요.";
    if (failure instanceof DriveRequestError && failure.status === 401) {
      clearDriveSession();
      session.current?.abort.abort();
      session.current = null;
      setConnection(null);
      setExpired(true);
    }
    if (boardId) {
      const conflict =
        failure instanceof DriveConflictError ||
        (failure instanceof DriveRequestError && failure.status === 412);
      status(boardId, {
        phase: conflict ? "conflict" : "error",
        message,
        ...(failure instanceof DriveConflictError
          ? { file: failure.file }
          : {}),
      });
    }
    setError(message);
  };
  const prepare = async () => {
    if (identityReady || preparing) return;
    setPreparing(true);
    setError("");
    try {
      await loadGoogleIdentity();
      setIdentityReady(true);
    } catch (failure) {
      handleError(failure);
    } finally {
      setPreparing(false);
    }
  };
  const disconnect = (revoke = true) => {
    clearDriveSession();
    generation.current++;
    const previous = session.current;
    session.current = null;
    previous?.abort.abort();
    if (revoke && previous) revokeGoogleToken(previous.token);
    setConnection(null);
    setConnecting(false);
    setFiles([]);
    setStatuses({});
    setExpired(false);
    setError("");
  };
  const connect = async (chooseAccount = false) => {
    const ticket = ++generation.current;
    setConnecting(true);
    setError("");
    let pending: Connection | undefined;
    try {
      const token = await authorizeGoogleDrive(
        settings.clientId,
        chooseAccount ? undefined : settings.lastAccountEmail,
      );
      if (ticket !== generation.current) return;
      const abort = new AbortController();
      const client = new GoogleDriveClient(token, abort.signal);
      const account = await client.account();
      pending = { token, account, client, abort };
      if (ticket !== generation.current) {
        abort.abort();
        return;
      }
      session.current?.abort.abort();
      session.current = pending;
      setFiles([]);
      setConnection(pending);
      writeDriveSession({ clientId: settings.clientId, token, account });
      setExpired(false);
      setRegistrations(readDriveRegistrations(account.permissionId));
      const nextSettings = {
        ...settings,
        lastAccountId: account.permissionId,
        lastAccountEmail: account.emailAddress,
      };
      setSettings(nextSettings);
      try {
        writeDriveSettings(nextSettings);
      } catch {
        setError(
          "연결은 완료했지만 마지막 계정 정보를 이 기기에 저장하지 못했어요.",
        );
      }
      const list = await client.list();
      if (session.current === pending) setFiles(list);
    } catch (failure) {
      if (ticket === generation.current) handleError(failure);
    } finally {
      if (ticket === generation.current) setConnecting(false);
    }
  };
  const saveClientId = (clientId: string) => {
    const next = {
      clientId: clientId.trim(),
      ...(clientId.trim() === settings.clientId && settings.lastAccountId
        ? {
            lastAccountId: settings.lastAccountId,
            lastAccountEmail: settings.lastAccountEmail,
          }
        : {}),
    };
    try {
      writeDriveSettings(next);
      disconnect();
      setSettings(next);
      setRegistrations(
        next.lastAccountId ? readDriveRegistrations(next.lastAccountId) : {},
      );
      return true;
    } catch {
      setError(
        "Google 연결 설정을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.",
      );
      return false;
    }
  };
  const refresh = async () => {
    const current = session.current;
    setBusy((count) => count + 1);
    setError("");
    try {
      if (!current) throw new Error("Google Drive에 먼저 연결해 주세요.");
      const list = await current.client.list();
      if (current === session.current) setFiles(list);
    } catch (failure) {
      if (session.current === current) handleError(failure);
    } finally {
      setBusy((count) => count - 1);
    }
  };
  const save = async (id: string, force: boolean, current: Connection) => {
    if (session.current !== current) return false;
    const board = snapshot(id);
    if (!board) return false;
    const digest = await driveBoardDigest(board.doc);
    const registration = readDriveRegistrations(current.account.permissionId)[
      id
    ];
    if (!navigator.onLine)
      throw new Error("오프라인이에요. 연결 후 백업 버튼을 다시 눌러 주세요.");
    status(id, { phase: "saving" });
    let file: DriveFile | undefined;
    if (registration) {
      try {
        file = await current.client.file(registration.fileId);
      } catch (failure) {
        if (!(failure instanceof DriveRequestError && failure.status === 404))
          throw failure;
      }
    }
    if (!file) file = (await current.client.list(id))[0];
    if (
      file &&
      !force &&
      (!registration || file.version !== registration.version)
    )
      throw new DriveConflictError(file);
    if (session.current !== current) return false;
    const saved = await current.client.save(board, file);
    if (session.current !== current) return false;
    remember(current, id, saved, digest);
    status(id, { phase: "saved" });
    latest.current.notify("Google Drive에 보드를 백업했어요.");
    return true;
  };
  const enqueueBackup = (id: string, force = false): Promise<boolean> => {
    const current = session.current;
    if (!current) {
      setError("Google Drive에 먼저 연결해 주세요.");
      return Promise.resolve(false);
    }
    const run = async () => {
      if (session.current !== current) return false;
      setBusy((count) => count + 1);
      setError("");
      try {
        const job = () => save(id, force, current);
        return await (navigator.locks
          ? navigator.locks.request(
              `whole-board-drive:${current.account.permissionId}:${id}`,
              job,
            )
          : job());
      } catch (failure) {
        if (session.current === current) handleError(failure, id);
        return false;
      } finally {
        setBusy((count) => count - 1);
      }
    };
    const next = queue.current.then(run, run);
    queue.current = next;
    return next;
  };
  const backupCurrent = (force = false) =>
    enqueueBackup(latest.current.activeBoardId, force);
  const restoreFile = async (
    fileId: string | undefined,
    expectedBoardId?: string,
  ) => {
    const current = session.current;
    const previousDoc = expectedBoardId
      ? snapshot(expectedBoardId)?.doc
      : undefined;
    setBusy((count) => count + 1);
    setError("");
    try {
      if (!current) throw new Error("Google Drive에 먼저 연결해 주세요.");
      if (!fileId)
        throw new Error(
          "이 계정에 연결된 보드가 아니에요. Drive에서 가져오기로 보드를 선택해 주세요.",
        );
      await queue.current;
      if (session.current !== current) return false;
      const fresh = await current.client.file(fileId);
      if (
        expectedBoardId &&
        fresh.appProperties.wholeBoardId !== expectedBoardId
      )
        throw new Error("연결된 Drive 파일이 이 보드의 백업이 아니에요.");
      const backup = await current.client.download(fresh);
      const digest = await driveBoardDigest(backup.doc);
      if (session.current !== current) return false;
      if (expectedBoardId) {
        if (latest.current.activeBoardId !== expectedBoardId) return false;
        if (snapshot(expectedBoardId)?.doc !== previousDoc)
          throw new Error(
            "불러오는 동안 보드가 수정됐어요. 다시 불러오기를 눌러 주세요.",
          );
      }
      if (!latest.current.onRestore(backup))
        throw new Error(
          "보드를 이 기기에 저장하지 못했어요. 기존 보드는 유지됩니다.",
        );
      remember(current, backup.boardId, fresh, digest);
      status(backup.boardId, { phase: "saved" });
      latest.current.notify("Drive 백업을 불러왔어요.");
      return true;
    } catch (failure) {
      if (session.current === current) handleError(failure);
      return false;
    } finally {
      setBusy((count) => count - 1);
    }
  };
  const restore = (file: DriveFile) => restoreFile(file.id);
  const reloadCurrent = () => {
    const id = latest.current.activeBoardId;
    return restoreFile(registrations[id]?.fileId, id);
  };
  useEffect(() => {
    if (!connection) return;
    const timer = setTimeout(
      () => {
        if (session.current !== connection) return;
        clearDriveSession();
        session.current = null;
        connection.abort.abort();
        setConnection(null);
        setExpired(true);
        setError("Google 연결이 만료됐어요. 다시 연결한 뒤 백업해 주세요.");
      },
      Math.max(0, connection.token.expiresAt - Date.now() - 10000),
    );
    return () => clearTimeout(timer);
  }, [connection]);
  // Compare locally; editing, reconnecting or going online never uploads a board.
  useEffect(() => {
    const id = options.activeBoardId;
    const registration = registrations[id];
    setDirtyBoards((current) => ({ ...current, [id]: true }));
    if (!registration) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void driveBoardDigest(options.doc)
        .then((digest) => {
          if (!cancelled)
            setDirtyBoards((current) => ({
              ...current,
              [id]: digest !== registration.digest,
            }));
        })
        .catch(() => {
          /* Keep the conservative backup-needed state. */
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [options.doc, options.activeBoardId, registrations]);
  useEffect(() => {
    // Restore inside the effect so a development remount gets a fresh client
    // after cleanup aborts the previous one.
    const saved = readDriveSession(settings.clientId);
    if (saved) {
      const abort = new AbortController();
      const restored: Connection = {
        token: saved.token,
        account: saved.account,
        client: new GoogleDriveClient(saved.token, abort.signal),
        abort,
      };
      session.current = restored;
      setConnection(restored);
      setRegistrations(readDriveRegistrations(saved.account.permissionId));
    }
    const storage = (event: StorageEvent) => {
      if (event.key === DRIVE_SETTINGS_KEY) {
        setSettings(readDriveSettings());
        return;
      }
      if (event.key === DRIVE_SESSION_KEY || event.key === null) {
        const saved = readDriveSession(readDriveSettings().clientId);
        const previous = session.current;
        if (
          saved?.token.accessToken === previous?.token.accessToken &&
          saved?.token.expiresAt === previous?.token.expiresAt
        )
          return;
        generation.current++;
        previous?.abort.abort();
        const abort = new AbortController();
        const next = saved
          ? {
              token: saved.token,
              account: saved.account,
              client: new GoogleDriveClient(saved.token, abort.signal),
              abort,
            }
          : null;
        session.current = next;
        setConnection(next);
        setConnecting(false);
        setExpired(false);
        setFiles([]);
        setStatuses({});
        setError("");
        if (saved)
          setRegistrations(readDriveRegistrations(saved.account.permissionId));
        return;
      }
      const account =
        session.current?.account.permissionId ??
        readDriveSettings().lastAccountId;
      if (account && event.key === `whole-board-drive-files-v1:${account}`)
        setRegistrations(readDriveRegistrations(account));
    };
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("storage", storage);
      session.current?.abort.abort();
      session.current = null;
    };
  }, []);
  const activePhase = statuses[options.activeBoardId]?.phase;
  const needsBackup =
    !registrations[options.activeBoardId] ||
    (dirtyBoards[options.activeBoardId] ?? true) ||
    activePhase === "error" ||
    activePhase === "conflict";
  return {
    settings,
    saveClientId,
    identityReady,
    preparing,
    prepare,
    connecting,
    connect,
    disconnect: () => disconnect(),
    connected: !!connection,
    account: connection?.account,
    expired,
    error,
    files,
    registrations,
    statuses,
    needsBackup,
    busy: busy > 0,
    backupCurrent,
    refresh,
    restore,
    reloadCurrent,
  };
}
export type DriveBackupController = ReturnType<typeof useDriveBackup>;
