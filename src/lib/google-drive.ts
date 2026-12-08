import type { Doc, StoredBoard, View } from "./board-types";
import { validDoc } from "./board-document";
import type { GoogleToken } from "./google-drive-auth";

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
export const DRIVE_APP = "whole-board-v1";
export const DRIVE_FOLDER_NAME = "whole-board";
const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
export const MAX_DRIVE_BACKUP_BYTES = 10_000_000;
const FILE_FIELDS = "id,name,modifiedTime,version,size,appProperties,parents";
export type DriveFile = {
  id: string;
  name: string;
  modifiedTime?: string;
  version: string;
  size?: string;
  appProperties: { wholeBoardApp?: string; wholeBoardId?: string };
  parents?: string[];
  etag?: string;
};
export type DriveAccount = {
  permissionId: string;
  displayName: string;
  emailAddress?: string;
};
export type DriveBoardBackup = {
  format: "whole-board/google-drive";
  version: 1;
  boardId: string;
  doc: Doc;
  view?: View;
};
export class DriveRequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export class DriveConflictError extends Error {
  constructor(public file: DriveFile) {
    super(
      "Drive의 백업이 다른 곳에서 변경됐어요. 불러오거나 내용을 확인한 뒤 덮어써 주세요.",
    );
  }
}

const validView = (view: unknown): view is View =>
  !!view &&
  typeof view === "object" &&
  ["x", "y", "zoom"].every((key) =>
    Number.isFinite((view as View)[key as keyof View]),
  ) &&
  (view as View).zoom > 0;
export function isDriveBackup(value: unknown): value is DriveBoardBackup {
  if (!value || typeof value !== "object") return false;
  const backup = value as DriveBoardBackup;
  return (
    backup.format === "whole-board/google-drive" &&
    backup.version === 1 &&
    typeof backup.boardId === "string" &&
    backup.boardId.length > 0 &&
    backup.boardId.length <= 200 &&
    validDoc(backup.doc) &&
    (backup.view === undefined || validView(backup.view))
  );
}
export const makeDriveBackup = (board: StoredBoard): DriveBoardBackup => ({
  format: "whole-board/google-drive",
  version: 1,
  boardId: board.id,
  doc: board.doc,
  ...(board.view ? { view: board.view } : {}),
});
export async function driveBoardDigest(doc: Doc) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(doc)),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
function validFile(value: unknown): value is DriveFile {
  if (!value || typeof value !== "object") return false;
  const file = value as DriveFile;
  return (
    typeof file.id === "string" &&
    !!file.id &&
    typeof file.name === "string" &&
    typeof file.version === "string" &&
    file.appProperties?.wholeBoardApp === DRIVE_APP &&
    typeof file.appProperties.wholeBoardId === "string"
  );
}
export class GoogleDriveClient {
  constructor(
    private token: GoogleToken,
    private signal?: AbortSignal,
  ) {}
  private async request(url: string, init: RequestInit = {}) {
    if (Date.now() >= this.token.expiresAt - 10000)
      throw new DriveRequestError(
        401,
        "Google 연결이 만료됐어요. 다시 연결하면 백업을 이어갈 수 있어요.",
      );
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        signal: this.signal,
        headers: {
          ...init.headers,
          Authorization: `Bearer ${this.token.accessToken}`,
        },
      });
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      throw new DriveRequestError(
        0,
        "Drive에 연결하지 못했어요. 네트워크 연결을 확인하고 다시 시도해 주세요.",
      );
    }
    if (!response.ok) {
      const message =
        response.status === 401
          ? "Google 연결이 만료됐어요. 다시 연결해 주세요."
          : response.status === 403
            ? "Drive 접근이 허용되지 않았어요. Drive API 사용 설정과 파일 접근 권한을 확인해 주세요."
            : response.status === 404
              ? "Drive에서 백업 파일을 찾을 수 없어요."
              : response.status === 412
                ? "Drive 백업이 저장 중 다른 곳에서 변경됐어요. 목록을 새로고침하고 다시 확인해 주세요."
                : "Drive 요청에 실패했어요. 잠시 후 다시 시도해 주세요.";
      throw new DriveRequestError(response.status, message);
    }
    return response;
  }
  async account(): Promise<DriveAccount> {
    const data = await (
      await this.request(
        `${API}/about?fields=user(permissionId,displayName,emailAddress)`,
      )
    ).json();
    if (typeof data.user?.permissionId !== "string" || !data.user.permissionId)
      throw new Error("연결한 Google 계정을 확인하지 못했어요.");
    return data.user;
  }
  async list(boardId?: string): Promise<DriveFile[]> {
    const files: DriveFile[] = [];
    const escape = (value: string) =>
      value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    let pageToken: string | undefined;
    const seen = new Set<string>();
    do {
      const q =
        `trashed = false and appProperties has { key='wholeBoardApp' and value='${DRIVE_APP}' }` +
        (boardId
          ? ` and appProperties has { key='wholeBoardId' and value='${escape(boardId)}' }`
          : "");
      const query = new URLSearchParams({
        q,
        spaces: "drive",
        fields: `nextPageToken,files(${FILE_FIELDS})`,
        pageSize: "100",
        orderBy: "modifiedTime desc",
      });
      if (pageToken) query.set("pageToken", pageToken);
      const data = await (await this.request(`${API}/files?${query}`)).json();
      if (!Array.isArray(data.files) || !data.files.every(validFile))
        throw new Error("Drive 백업 목록의 형식이 올바르지 않아요.");
      files.push(...data.files);
      pageToken =
        typeof data.nextPageToken === "string" ? data.nextPageToken : undefined;
      if (pageToken && seen.has(pageToken))
        throw new Error(
          "Drive 목록을 끝까지 읽지 못했어요. 새로고침해 주세요.",
        );
      if (pageToken) seen.add(pageToken);
    } while (pageToken);
    return files;
  }
  async file(id: string): Promise<DriveFile> {
    const response = await this.request(
      `${API}/files/${encodeURIComponent(id)}?fields=${FILE_FIELDS}`,
    );
    const file = await response.json();
    if (!validFile(file)) throw new Error("Whole Board 백업 파일이 아니에요.");
    return { ...file, etag: response.headers.get("ETag") ?? undefined };
  }
  private async backupFolder(): Promise<string> {
    const ensureFolder = async () => {
      const query = new URLSearchParams({
        q: `trashed = false and mimeType = '${FOLDER_MIME_TYPE}' and name = '${DRIVE_FOLDER_NAME}' and 'root' in parents`,
        spaces: "drive",
        fields: "files(id)",
        pageSize: "1",
        orderBy: "createdTime asc",
      });
      const data = await (await this.request(`${API}/files?${query}`)).json();
      if (!Array.isArray(data.files))
        throw new Error("Drive 저장 폴더를 확인하지 못했어요.");
      const folder =
        data.files[0] ??
        (await (
          await this.request(`${API}/files?fields=id`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: DRIVE_FOLDER_NAME,
              mimeType: FOLDER_MIME_TYPE,
              parents: ["root"],
            }),
          })
        ).json());
      if (typeof folder.id !== "string" || !folder.id)
        throw new Error("Drive 저장 폴더를 확인하지 못했어요.");
      return folder.id as string;
    };
    // Recheck on each save, including after a folder is moved or deleted.
    // Serialize lookup/create across tabs so simultaneous saves share a folder.
    return navigator.locks
      ? navigator.locks.request("whole-board-drive:folder", ensureFolder)
      : ensureFolder();
  }
  async save(board: StoredBoard, existing?: DriveFile): Promise<DriveFile> {
    const backup = makeDriveBackup(board);
    if (!isDriveBackup(backup))
      throw new Error("백업할 보드의 형식이 올바르지 않아요.");
    if (existing && existing.appProperties.wholeBoardId !== board.id)
      throw new Error("이 보드와 다른 백업 파일에는 저장할 수 없어요.");
    const content = JSON.stringify(backup);
    if (new TextEncoder().encode(content).byteLength > MAX_DRIVE_BACKUP_BYTES)
      throw new Error("보드가 너무 커서 Drive 백업 한도(10MB)를 넘었어요.");
    const folderId = await this.backupFolder();
    const metadata = {
      name: `${board.doc.title || "제목 없는 보드"}.whole-board.json`,
      mimeType: "application/json",
      ...(!existing ? { parents: [folderId] } : {}),
      appProperties: { wholeBoardApp: DRIVE_APP, wholeBoardId: board.id },
    };
    const boundary = `whole_board_${crypto.randomUUID().replace(/-/g, "")}`;
    const body = new Blob(
      [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
        content,
        `\r\n--${boundary}--`,
      ],
      { type: `multipart/related; boundary=${boundary}` },
    );
    const query = new URLSearchParams({
      uploadType: "multipart",
      fields: FILE_FIELDS,
    });
    if (existing && !existing.parents?.includes(folderId)) {
      query.set("addParents", folderId);
      if (existing.parents?.length)
        query.set("removeParents", existing.parents.join(","));
    }
    const url = `${UPLOAD}${existing ? `/${encodeURIComponent(existing.id)}` : ""}?${query}`;
    const response = await this.request(url, {
      method: existing ? "PATCH" : "POST",
      headers: {
        "Content-Type": body.type,
        ...(existing?.etag ? { "If-Match": existing.etag } : {}),
      },
      body,
    });
    const file = await response.json();
    if (!validFile(file))
      throw new Error(
        "Drive 저장 결과를 확인하지 못했어요. 새로고침해 주세요.",
      );
    return file;
  }
  async download(file: DriveFile): Promise<DriveBoardBackup> {
    if (file.size && Number(file.size) > MAX_DRIVE_BACKUP_BYTES)
      throw new Error("10MB 이하의 보드 백업만 불러올 수 있어요.");
    const response = await this.request(
      `${API}/files/${encodeURIComponent(file.id)}?alt=media`,
    );
    if (Number(response.headers.get("Content-Length")) > MAX_DRIVE_BACKUP_BYTES)
      throw new Error("보드 백업이 10MB를 넘었어요.");
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_DRIVE_BACKUP_BYTES)
      throw new Error("보드 백업이 10MB를 넘었어요.");
    let backup: unknown;
    try {
      backup = JSON.parse(text);
    } catch {
      throw new Error("백업 파일이 올바른 JSON이 아니에요.");
    }
    if (
      !isDriveBackup(backup) ||
      backup.boardId !== file.appProperties.wholeBoardId
    )
      throw new Error("유효한 Whole Board 백업 파일이 아니에요.");
    return backup;
  }
}
