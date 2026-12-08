import { expect, test, type Page } from "@playwright/test";
import {
  DRIVE_APP,
  DRIVE_FOLDER_NAME,
  isDriveBackup,
  makeDriveBackup,
  type DriveFile,
  type DriveBoardBackup,
} from "../src/lib/google-drive";
import { DRIVE_SCOPE } from "../src/lib/google-drive-auth";
import { DRIVE_SESSION_KEY } from "../src/lib/drive-session";
import { DRIVE_SETTINGS_KEY } from "../src/lib/drive-settings";
import type { StoredBoard } from "../src/lib/board-types";

const CLIENT_ID = "1234567890-wholeboard-test.apps.googleusercontent.com";
const boardA: StoredBoard = {
  id: "board-alpha",
  doc: {
    title: "첫 번째 보드",
    nodes: [
      {
        id: "note-a",
        type: "text",
        x: 100,
        y: 140,
        w: 280,
        h: 100,
        color: "#ffffff",
        text: "원래 메모",
      },
    ],
    edges: [],
  },
  view: { x: 10, y: 20, zoom: 1 },
};
const boardB: StoredBoard = {
  id: "board-beta",
  doc: { title: "두 번째 보드", nodes: [], edges: [] },
  view: { x: 0, y: 0, zoom: 1 },
};
type Remote = { file: DriveFile; backup: unknown };
async function setup(
  page: Page,
  options: { client?: boolean; auto?: boolean; boards?: StoredBoard[] } = {},
) {
  const accounts = new Map<string, Map<string, Remote>>([
    ["A", new Map()],
    ["B", new Map()],
  ]);
  const folders = new Map<string, Map<string, { id: string; name: string }>>([
    ["A", new Map()],
    ["B", new Map()],
  ]);
  const uploads: {
    account: string;
    method: string;
    fileId: string;
    backup: DriveBoardBackup;
    ifMatch?: string;
  }[] = [];
  const calls: { url: string; method: string; token: string }[] = [];
  const model = {
    account: "A",
    unauthorized: false,
    failUpload: false,
    failFolder: false,
    folders,
    failDownload: false,
    downloadDelay: 0,
    uploads,
    accounts,
    calls,
    nextId: 1,
  };
  const makeFile = (
    id: string,
    boardId: string,
    name: string,
    version = "1",
  ): DriveFile => ({
    id,
    name,
    version,
    modifiedTime: new Date().toISOString(),
    size: "1000",
    parents: ["root"],
    appProperties: { wholeBoardApp: DRIVE_APP, wholeBoardId: boardId },
  });
  const put = (
    board: StoredBoard,
    id = `remote-${board.id}`,
    account = "A",
  ) => {
    const value = {
      file: makeFile(id, board.id, `${board.doc.title}.whole-board.json`),
      backup: makeDriveBackup(board),
    };
    accounts.get(account)!.set(id, value);
    return value;
  };
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.google = { accounts: { oauth2: { initTokenClient: function(config) { window.__driveScope = config.scope; window.__driveHint = config.login_hint; return { requestAccessToken: function(options) { window.__drivePrompt = options.prompt; window.__driveAuthCalls = (window.__driveAuthCalls || 0) + 1; fetch('/__test_google_account').then(r=>r.text()).then(account=>config.callback({access_token:'test-drive-token-'+account,expires_in:3600,scope:config.scope})); } }; }, revoke: function(token,callback) { window.__driveRevoked = true; callback(); } } } };`,
    }),
  );
  await page.route("**/__test_google_account", (route) =>
    route.fulfill({ body: model.account }),
  );
  await page.route("https://www.googleapis.com/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      method = request.method();
    if (method === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
          "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
        },
      });
      return;
    }
    const token = request.headers().authorization || "";
    calls.push({ url: url.href, method, token });
    const account = token.endsWith("-B") ? "B" : "A";
    const files = accounts.get(account)!;
    const respond = (json: unknown, status = 200, etag?: string) =>
      route.fulfill({
        status,
        json,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Expose-Headers": "ETag",
          ...(etag ? { ETag: etag } : {}),
        },
      });
    if (model.unauthorized) {
      await respond({ error: { message: "expired" } }, 401);
      return;
    }
    if (url.pathname.endsWith("/about")) {
      await respond({
        user: {
          permissionId: `account-${account}`,
          displayName: `테스트 계정 ${account}`,
          emailAddress: `test-${account}@example.com`,
        },
      });
      return;
    }
    if (url.pathname.startsWith("/upload/drive/v3/files")) {
      if (model.failUpload) {
        await respond({ error: {} }, 503);
        return;
      }
      const boundary = request
        .headers()
        ["content-type"].match(/boundary=([^;]+)/)![1];
      const parts = request
        .postData()!
        .split(`--${boundary}`)
        .slice(1, -1)
        .map((part) =>
          JSON.parse(part.slice(part.indexOf("\r\n\r\n") + 4).trim()),
        );
      const [metadata, backup] = parts;
      const id =
        method === "PATCH"
          ? decodeURIComponent(url.pathname.split("/").at(-1)!)
          : `created-${model.nextId++}`;
      const previous = files.get(id);
      if (method === "PATCH" && !previous) {
        await respond({}, 404);
        return;
      }
      const ifMatch = request.headers()["if-match"];
      if (ifMatch && ifMatch !== `"v${previous?.file.version}"`) {
        await respond({}, 412);
        return;
      }
      const file = makeFile(
        id,
        metadata.appProperties.wholeBoardId,
        metadata.name,
        String(Number(previous?.file.version ?? "0") + 1),
      );
      file.parents = metadata.parents ?? previous?.file.parents ?? ["root"];
      const removeParents =
        url.searchParams.get("removeParents")?.split(",") ?? [];
      const addParents = url.searchParams.get("addParents");
      file.parents = file.parents.filter(
        (parent) => !removeParents.includes(parent),
      );
      if (addParents) file.parents.push(...addParents.split(","));
      files.set(id, { file, backup });
      uploads.push({ account, method, fileId: id, backup, ifMatch });
      await respond(file);
      return;
    }
    if (url.pathname === "/drive/v3/files") {
      const query = url.searchParams.get("q") || "";
      const accountFolders = folders.get(account)!;
      if (method === "POST") {
        if (model.failFolder) {
          await respond({}, 503);
          return;
        }
        const metadata = request.postDataJSON();
        expect(metadata.name).toBe(DRIVE_FOLDER_NAME);
        expect(metadata.mimeType).toBe("application/vnd.google-apps.folder");
        expect(metadata.parents).toEqual(["root"]);
        const folder = {
          id: `folder-${account}-${model.nextId++}`,
          name: metadata.name,
        };
        accountFolders.set(folder.id, folder);
        await respond(folder);
        return;
      }
      expect(query).toContain("trashed = false");
      if (query.includes("application/vnd.google-apps.folder")) {
        expect(query).toContain(`name = '${DRIVE_FOLDER_NAME}'`);
        expect(query).toContain("'root' in parents");
        await respond({ files: [...accountFolders.values()].slice(0, 1) });
        return;
      }
      expect(query).toContain(DRIVE_APP);
      const boardId = query.match(
        /key='wholeBoardId' and value='([^']+)'/,
      )?.[1];
      await respond({
        files: [...files.values()]
          .filter(
            (item) =>
              !boardId || item.file.appProperties.wholeBoardId === boardId,
          )
          .map((item) => item.file),
      });
      return;
    }
    const id = decodeURIComponent(url.pathname.split("/").at(-1)!);
    const remote = files.get(id);
    if (!remote) {
      await respond({}, 404);
      return;
    }
    if (url.searchParams.get("alt") === "media") {
      if (model.downloadDelay)
        await new Promise((resolve) =>
          setTimeout(resolve, model.downloadDelay),
        );
      if (model.failDownload) await respond({}, 503);
      else await respond(remote.backup);
      return;
    }
    await respond(remote.file, 200, `"v${remote.file.version}"`);
  });
  await page.addInitScript(
    ({ boards, client, auto, key, id }) => {
      if (sessionStorage.getItem("drive-seeded")) return;
      sessionStorage.setItem("drive-seeded", "1");
      localStorage.setItem(
        "whole-board-workspace",
        JSON.stringify({ activeId: boards[0].id, boards }),
      );
      localStorage.setItem("thoughtspace-board", JSON.stringify(boards[0].doc));
      localStorage.setItem(
        key,
        JSON.stringify({ clientId: client ? id : "", autoBackup: auto }),
      );
    },
    {
      boards: options.boards ?? [boardA, boardB],
      client: options.client ?? true,
      auto: options.auto ?? true,
      key: DRIVE_SETTINGS_KEY,
      id: CLIENT_ID,
    },
  );
  await page.goto("/");
  return { ...model, model, put };
}
const dialog = (page: Page) =>
  page.getByRole("dialog", { name: /^Google Drive/ });
const saveButton = (page: Page) =>
  page.getByRole("button", { name: "드라이브에 저장", exact: true });
async function open(page: Page) {
  await page
    .getByRole("button", { name: "Google Drive 연결", exact: true })
    .click();
  await expect(dialog(page)).toBeVisible();
}
async function openImport(page: Page) {
  await page
    .getByRole("button", { name: "새 보드 만들기", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "새 보드 만들기", exact: true })
    .getByRole("button", { name: "Google Drive에서 가져오기", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "새 보드 만들기", exact: true }),
  ).toHaveCount(0);
  await expect(dialog(page)).toHaveAttribute(
    "aria-label",
    "Google Drive에서 가져오기",
  );
}
async function connect(page: Page) {
  await dialog(page)
    .getByRole("button", { name: "Google로 연결", exact: true })
    .click();
  await expect(
    dialog(page).getByRole("button", { name: "연결 해제", exact: true }),
  ).toBeEnabled();
}
async function link(page: Page) {
  await open(page);
  await connect(page);
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
}
const rename = (page: Page, title: string) =>
  page.getByRole("textbox", { name: "보드 이름", exact: true }).fill(title);
const localDoc = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("thoughtspace-board")!));

test("backup format validates complete boards and rejects unsafe views and unrelated data", () => {
  expect(isDriveBackup(makeDriveBackup(boardA))).toBe(true);
  expect(
    isDriveBackup({
      ...makeDriveBackup(boardA),
      view: { x: 0, y: 0, zoom: -1 },
    }),
  ).toBe(false);
  expect(
    isDriveBackup({ ...makeDriveBackup(boardA), doc: { title: "invalid" } }),
  ).toBe(false);
  expect(isDriveBackup(boardA.doc)).toBe(false);
});

test("client ID setup persists authorization locally and disconnect removes it", async ({
  page,
}) => {
  await setup(page, { client: false });
  await open(page);
  await expect(
    dialog(page).getByRole("button", { name: "Google로 연결", exact: true }),
  ).toBeDisabled();
  await dialog(page)
    .getByRole("textbox", { name: "Google OAuth 클라이언트 ID", exact: true })
    .fill(CLIENT_ID);
  await dialog(page)
    .getByRole("button", { name: "연결 설정 저장", exact: true })
    .click();
  await connect(page);
  expect(
    await page.evaluate(
      () => (window as unknown as { __driveScope: string }).__driveScope,
    ),
  ).toBe(DRIVE_SCOPE);
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    DRIVE_SESSION_KEY,
  );
  expect(saved.token.accessToken).toBe("test-drive-token-A");
  expect(saved.token.expiresAt).toBeGreaterThan(Date.now());
  await dialog(page)
    .getByRole("button", { name: "연결 해제", exact: true })
    .click();
  expect(
    await page.evaluate(
      () => (window as unknown as { __driveRevoked: boolean }).__driveRevoked,
    ),
  ).toBe(true);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), DRIVE_SESSION_KEY),
  ).toBeNull();
  const settings = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    DRIVE_SETTINGS_KEY,
  );
  expect(settings.lastAccountEmail).toBe("test-A@example.com");
});

test("board save is enabled only after edits and updates the same file directly", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  expect(remote.uploads).toHaveLength(1);
  const fileId = remote.uploads[0].fileId;
  expect(remote.uploads[0].method).toBe("POST");
  expect(remote.uploads[0].backup.boardId).toBe(boardA.id);
  expect(remote.uploads[0].backup.view).toEqual(boardA.view);
  await rename(page, "바뀐 이름");
  await expect(saveButton(page)).toBeEnabled();
  await page.waitForTimeout(700);
  expect(remote.uploads).toHaveLength(1);
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(2);
  expect(remote.uploads[1].method).toBe("PATCH");
  expect(remote.uploads[1].fileId).toBe(fileId);
  expect(remote.uploads[1].ifMatch).toBe('"v1"');
  expect(remote.accounts.get("A")!.get(fileId)!.file.name).toBe(
    "바뀐 이름.whole-board.json",
  );
  await page.getByTitle("확대", { exact: true }).click();
  await page.waitForTimeout(400);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  // Linking is per board, even though the Google account is already connected.
  await page
    .getByRole("button", { name: boardB.doc.title, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Google Drive 연결", exact: true }),
  ).toBeEnabled();
  await open(page);
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.accounts.get("A")!.size).toBe(2);
});

test("remote changes require explicit overwrite from the direct save button", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  const stored = remote.accounts.get("A")!.get(remote.uploads[0].fileId)!;
  stored.file.version = "9";
  await rename(page, "이 기기에서 수정");
  await saveButton(page).click();
  await dialog(page)
    .getByRole("button", {
      name: "이 보드 내용으로 Drive 백업 덮어쓰기…",
      exact: true,
    })
    .click();
  expect(remote.uploads).toHaveLength(1);
  await dialog(page)
    .getByRole("button", { name: "Drive 백업 덮어쓰기", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.uploads[1].ifMatch).toBe('"v9"');
});

test("new board import searches remote boards and links the selected original ID", async ({
  page,
}) => {
  const remote = await setup(page);
  remote.put({
    ...boardA,
    id: "cloud-meeting",
    doc: { ...boardA.doc, title: "회의 정리" },
  });
  const travel = {
    ...boardB,
    id: "cloud-travel",
    doc: { ...boardB.doc, title: "여행 계획" },
  };
  const file = remote.put(travel);
  await openImport(page);
  await expect(dialog(page).getByRole("tab")).toHaveCount(0);
  await expect(
    dialog(page).getByRole("button", {
      name: "이 보드 연결하고 저장",
      exact: true,
    }),
  ).toBeHidden();
  await connect(page);
  await expect(dialog(page).locator(".drive-file-row")).toHaveCount(2);
  await dialog(page)
    .getByRole("textbox", { name: "Drive 보드 검색", exact: true })
    .fill("여행");
  await expect(dialog(page).locator(".drive-file-row")).toHaveCount(1);
  await dialog(page)
    .getByRole("button", { name: `${file.file.name} 불러오기`, exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue("여행 계획");
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  const workspace = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("whole-board-workspace")!),
  );
  expect(workspace.boards).toHaveLength(3);
  expect(workspace.activeId).toBe(travel.id);
  await rename(page, "여행 변경");
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.uploads[0].fileId).toBe(file.file.id);
});

test("restoring existing IDs confirms replacement and malformed backups preserve local data", async ({
  page,
}) => {
  const remote = await setup(page);
  const valid = remote.put({
    ...boardA,
    doc: { ...boardA.doc, title: "Drive 원본" },
  });
  const invalid = remote.put({
    ...boardB,
    id: "bad",
    doc: { ...boardB.doc, title: "손상된 보드" },
  });
  invalid.backup = {
    format: "whole-board/google-drive",
    version: 1,
    boardId: "bad",
    doc: { title: "broken" },
  };
  await openImport(page);
  await connect(page);
  await dialog(page)
    .getByRole("button", { name: `${invalid.file.name} 불러오기`, exact: true })
    .click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "유효한 Whole Board",
  );
  expect((await localDoc(page)).title).toBe(boardA.doc.title);
  await dialog(page)
    .getByRole("button", { name: `${valid.file.name} 불러오기`, exact: true })
    .click();
  await expect(
    dialog(page).getByRole("group", { name: "보드 복원 확인", exact: true }),
  ).toBeVisible();
  expect((await localDoc(page)).title).toBe(boardA.doc.title);
  await dialog(page)
    .getByRole("button", { name: "로컬 보드 교체", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  const workspace = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("whole-board-workspace")!),
  );
  expect(workspace.boards).toHaveLength(2);
  expect(
    workspace.boards.find((board: StoredBoard) => board.id === boardB.id).doc,
  ).toEqual(boardB.doc);
});

test("expired authorization opens connection and accounts keep separate registrations", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  await rename(page, "다시 연결해 저장");
  remote.model.unauthorized = true;
  await saveButton(page).click();
  await expect(
    dialog(page).getByRole("button", { name: "다시 연결", exact: true }),
  ).toBeVisible();
  await expect(
    dialog(page).getByRole("button", { name: "드라이브에 저장", exact: true }),
  ).toBeDisabled();
  remote.model.unauthorized = false;
  remote.model.account = "B";
  await dialog(page)
    .getByRole("button", { name: "다시 연결", exact: true })
    .click();
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(2);
  expect(remote.uploads[1].account).toBe("B");
  expect(remote.uploads[1].method).toBe("POST");
  expect(remote.accounts.get("A")!.size).toBe(1);
});

test("mobile save button and new board import fit without duplicate export entries", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await setup(page, { client: false });
  const button = page.getByRole("button", {
    name: "Google Drive 연결",
    exact: true,
  });
  const bounds = (await button.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await page.screenshot({ path: "/tmp/whole-board-drive-save-mobile.png" });
  await button.click();
  const modal = (await dialog(page).boundingBox())!;
  expect(modal.x).toBeGreaterThanOrEqual(0);
  expect(modal.x + modal.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "내보내기", exact: true }).click();
  await expect(page.locator(".export-menu")).not.toContainText("Google Drive");
});

test("failed saves and going online never retry without another click", async ({
  page,
  context,
}) => {
  const remote = await setup(page);
  await link(page);
  await rename(page, "수동 저장할 수정");
  remote.model.failUpload = true;
  await saveButton(page).click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "Drive 요청에 실패",
  );
  expect(remote.uploads).toHaveLength(1);
  remote.model.failUpload = false;
  await context.setOffline(true);
  await dialog(page)
    .getByRole("button", { name: "드라이브에 저장", exact: true })
    .click();
  await expect(dialog(page).getByRole("alert")).toContainText("오프라인");
  await context.setOffline(false);
  await page.waitForTimeout(700);
  expect(remote.uploads).toHaveLength(1);
  await dialog(page)
    .getByRole("button", { name: "드라이브에 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.uploads).toHaveLength(2);
});

test("saved state clears on undo and persists across reload without authorization or uploads", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  await rename(page, "잠깐 바꾼 이름");
  await expect(saveButton(page)).toBeEnabled();
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  await expect
    .poll(async () => (await localDoc(page)).title)
    .toBe(boardA.doc.title);
  const requests = remote.calls.length;
  await page.reload();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.calls).toHaveLength(requests);
  await rename(page, "백업이 필요한 수정");
  await expect(saveButton(page)).toBeEnabled();
  await expect
    .poll(async () => (await localDoc(page)).title)
    .toBe("백업이 필요한 수정");
  await page.reload();
  await expect(saveButton(page)).toBeEnabled();
  expect(remote.uploads).toHaveLength(1);
  await saveButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(saveButton(page)).toBeDisabled();
  expect(remote.uploads).toHaveLength(2);
});

test("backups create one whole-board folder per account and reuse it across saves", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  const folder = [...remote.folders.get("A")!.values()][0];
  expect(folder.name).toBe("whole-board");
  const firstId = remote.uploads[0].fileId;
  expect(remote.accounts.get("A")!.get(firstId)!.file.parents).toEqual([
    folder.id,
  ]);
  await rename(page, "폴더 재사용");
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  expect(remote.folders.get("A")!.size).toBe(1);
  expect(remote.accounts.get("A")!.get(firstId)!.file.parents).toEqual([
    folder.id,
  ]);
  await page
    .getByRole("button", { name: boardB.doc.title, exact: true })
    .click();
  await open(page);
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.folders.get("A")!.size).toBe(1);
  expect(
    remote.accounts.get("A")!.get(remote.uploads[2].fileId)!.file.parents,
  ).toEqual([folder.id]);
});

test("saving a legacy backup moves the same file into an existing whole-board folder", async ({
  page,
}) => {
  const remote = await setup(page);
  const folder = { id: "existing-folder", name: "whole-board" };
  remote.folders.get("A")!.set(folder.id, folder);
  const legacy = remote.put(boardA);
  legacy.file.parents = ["old-folder"];
  await openImport(page);
  await connect(page);
  await dialog(page)
    .getByRole("button", { name: `${legacy.file.name} 불러오기`, exact: true })
    .click();
  await dialog(page)
    .getByRole("button", { name: "로컬 보드 교체", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await rename(page, "이전 백업 이동");
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  expect(remote.uploads[0].method).toBe("PATCH");
  expect(remote.uploads[0].fileId).toBe(legacy.file.id);
  expect(remote.accounts.get("A")!.get(legacy.file.id)!.file.parents).toEqual([
    folder.id,
  ]);
  expect(remote.folders.get("A")!.size).toBe(1);
  expect(remote.accounts.get("A")!.size).toBe(1);
});

test("a folder creation failure never writes a backup to the root", async ({
  page,
}) => {
  const remote = await setup(page);
  remote.model.failFolder = true;
  await open(page);
  await connect(page);
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "Drive 요청에 실패",
  );
  expect(remote.uploads).toHaveLength(0);
  expect(remote.accounts.get("A")!.size).toBe(0);
  remote.model.failFolder = false;
  await dialog(page)
    .getByRole("button", { name: "이 보드 연결하고 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(1);
  expect(remote.folders.get("A")!.size).toBe(1);
});

const reloadButton = (page: Page) =>
  page.getByRole("button", { name: "Drive에서 다시 불러오기", exact: true });

test("linked board reload reads its latest Drive file directly without uploading and supports undo", async ({
  page,
}) => {
  const remote = await setup(page);
  await expect(reloadButton(page)).toHaveCount(0);
  await link(page);
  const fileId = remote.uploads[0].fileId;
  remote.put(
    {
      ...boardA,
      doc: {
        ...boardA.doc,
        title: "다른 기기에서 수정",
        nodes: [{ ...boardA.doc.nodes[0], text: "Drive 최신 메모" }],
      },
    },
    fileId,
  );
  await reloadButton(page).click();
  await expect(
    page.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue("다른 기기에서 수정");
  await expect(dialog(page)).toHaveCount(0);
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  expect((await localDoc(page)).nodes[0].text).toBe("Drive 최신 메모");
  expect(remote.uploads).toHaveLength(1);
  const workspace = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("whole-board-workspace")!),
  );
  expect(
    workspace.boards.find((board: StoredBoard) => board.id === boardB.id).doc,
  ).toEqual(boardB.doc);
  await page.getByTitle("실행 취소 (⌘Z)", { exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue(boardA.doc.title);
  await expect(saveButton(page)).toBeEnabled();
});

test("reload asks before replacing unsaved edits and cancellation preserves them", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  remote.put(
    { ...boardA, doc: { ...boardA.doc, title: "Drive 데이터" } },
    remote.uploads[0].fileId,
  );
  await rename(page, "저장 안 한 작업");
  await reloadButton(page).click();
  await expect(dialog(page)).toContainText(
    "Drive에 저장하지 않은 변경 사항이 사라지고",
  );
  expect(
    remote.calls.filter((call) => call.url.includes("alt=media")),
  ).toHaveLength(0);
  await dialog(page).getByRole("button", { name: "취소", exact: true }).click();
  await expect
    .poll(async () => (await localDoc(page)).title)
    .toBe("저장 안 한 작업");
  await reloadButton(page).click();
  await dialog(page)
    .getByRole("button", {
      name: "변경 사항 버리고 다시 불러오기",
      exact: true,
    })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "보드 이름", exact: true }),
  ).toHaveValue("Drive 데이터");
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  expect(remote.uploads).toHaveLength(1);
});

test("expired authorization remembers the account and allows explicitly switching accounts", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.token.expiresAt = Date.now() - 1000;
    localStorage.setItem(key, JSON.stringify(saved));
  }, DRIVE_SESSION_KEY);
  await page.reload();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await reloadButton(page).click();
  await expect(dialog(page)).toHaveAttribute(
    "aria-label",
    "Google Drive에서 다시 불러오기",
  );
  await expect(
    dialog(page).getByRole("button", { name: "다시 불러오기", exact: true }),
  ).toBeDisabled();
  await expect(dialog(page)).toContainText(
    "test-A@example.com 계정으로 다시 연결",
  );
  remote.model.account = "B";
  await dialog(page)
    .getByRole("button", { name: "다른 계정 사용", exact: true })
    .click();
  await expect(dialog(page)).toContainText("이 계정에 연결된 보드가 없어요");
  expect(
    await page.evaluate(
      () => (window as unknown as { __drivePrompt: string }).__drivePrompt,
    ),
  ).toBe("select_account");
  await expect(
    dialog(page).getByRole("button", { name: "다시 불러오기", exact: true }),
  ).toBeDisabled();
  await dialog(page)
    .getByRole("button", { name: "연결 해제", exact: true })
    .click();
  remote.model.account = "A";
  await connect(page);
  await dialog(page)
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(1);
});

test("reload failures and mismatched file IDs preserve local content", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  remote.model.failDownload = true;
  await reloadButton(page).click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "Drive 요청에 실패",
  );
  expect((await localDoc(page)).title).toBe(boardA.doc.title);
  remote.model.failDownload = false;
  remote.put(boardB, remote.uploads[0].fileId);
  await dialog(page)
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "이 보드의 백업이 아니에요",
  );
  expect((await localDoc(page)).title).toBe(boardA.doc.title);
  expect(remote.uploads).toHaveLength(1);
});

test("editing while a reload downloads preserves the new local changes", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  remote.put(
    { ...boardA, doc: { ...boardA.doc, title: "원격 보드" } },
    remote.uploads[0].fileId,
  );
  remote.model.downloadDelay = 800;
  await reloadButton(page).click();
  await expect
    .poll(() => remote.calls.some((call) => call.url.includes("alt=media")))
    .toBe(true);
  await rename(page, "불러오는 중 추가한 작업");
  await expect(dialog(page).getByRole("alert")).toContainText(
    "불러오는 동안 보드가 수정됐어요",
  );
  expect((await localDoc(page)).title).toBe("불러오는 중 추가한 작업");
  expect(remote.uploads).toHaveLength(1);
});

test("linked reload and save buttons fit a narrow mobile header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await setup(page);
  await link(page);
  for (const button of [reloadButton(page), saveButton(page)]) {
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await reloadButton(page).click();
  await expect(reloadButton(page)).toBeEnabled();
  await expect(dialog(page)).toHaveCount(0);
});

test("valid stored authorization supports reload and a new tab without another login", async ({
  page,
  context,
}) => {
  const remote = await setup(page);
  await link(page);
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    DRIVE_SESSION_KEY,
  );
  await page.reload();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await rename(page, "새로고침 후 저장");
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(2);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __driveAuthCalls?: number }).__driveAuthCalls ??
        0,
    ),
  ).toBe(0);
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).token.expiresAt,
      DRIVE_SESSION_KEY,
    ),
  ).toBe(saved.token.expiresAt);
  // Start a separate page with its own mock API and the same persistent browser storage.
  const second = await context.newPage();
  const secondRemote = await setup(second);
  const secondFile = secondRemote.put(
    { ...boardA, doc: { ...boardA.doc, title: "새로고침 후 저장" } },
    remote.uploads[0].fileId,
  );
  secondFile.file.version = remote.accounts
    .get("A")!
    .get(remote.uploads[0].fileId)!.file.version;
  await rename(second, "새 탭에서 저장");
  await saveButton(second).click();
  await expect(saveButton(second)).toHaveAttribute("title", "Drive에 저장됨");
  await expect(dialog(second)).toHaveCount(0);
  expect(secondRemote.uploads).toHaveLength(1);
  expect(
    await second.evaluate(
      () =>
        (window as unknown as { __driveAuthCalls?: number }).__driveAuthCalls ??
        0,
    ),
  ).toBe(0);
  await second.close();
});

test("expired credentials are cleared but reauthorization uses the last account hint", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.token.expiresAt = Date.now() - 1000;
    localStorage.setItem(key, JSON.stringify(saved));
  }, DRIVE_SESSION_KEY);
  await page.reload();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), DRIVE_SESSION_KEY),
  ).toBeNull();
  await rename(page, "인증 만료 후 수정");
  await saveButton(page).click();
  await expect(dialog(page)).toContainText(
    "test-A@example.com 계정으로 다시 연결",
  );
  await connect(page);
  expect(
    await page.evaluate(
      () => (window as unknown as { __driveHint: string }).__driveHint,
    ),
  ).toBe("test-A@example.com");
  expect(
    await page.evaluate(
      () => (window as unknown as { __drivePrompt: string }).__drivePrompt,
    ),
  ).toBe("");
  await dialog(page)
    .getByRole("button", { name: "드라이브에 저장", exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  expect(remote.uploads).toHaveLength(2);
});

test("server-rejected stored authorization is removed and login settings changes clear credentials", async ({
  page,
}) => {
  const remote = await setup(page);
  await link(page);
  await page.reload();
  await rename(page, "권한 철회 후 수정");
  remote.model.unauthorized = true;
  await saveButton(page).click();
  await expect(
    dialog(page).getByRole("button", { name: "다시 연결", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), DRIVE_SESSION_KEY),
  ).toBeNull();
  remote.model.unauthorized = false;
  await dialog(page)
    .getByRole("button", { name: "다시 연결", exact: true })
    .click();
  await dialog(page).locator(".drive-configuration summary").click();
  await dialog(page)
    .getByRole("textbox", { name: "Google OAuth 클라이언트 ID", exact: true })
    .fill("987654321-other-client.apps.googleusercontent.com");
  await dialog(page)
    .getByRole("button", { name: "연결 설정 저장", exact: true })
    .click();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), DRIVE_SESSION_KEY),
  ).toBeNull();
  await expect(
    dialog(page).getByRole("button", { name: "Google로 연결", exact: true }),
  ).toBeVisible();
});
