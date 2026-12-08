export const DRIVE_SETTINGS_KEY = "whole-board-google-drive-v1";
const TRACKING_PREFIX = "whole-board-drive-files-v1:";
export type DriveSettings = {
  clientId: string;
  lastAccountId?: string;
  lastAccountEmail?: string;
};
export type DriveRegistration = {
  fileId: string;
  version: string;
  digest: string;
  savedAt: number;
};
export type DriveRegistrations = Record<string, DriveRegistration>;
const configuredClientId =
  (import.meta as ImportMeta & { env?: { VITE_GOOGLE_CLIENT_ID?: string } }).env
    ?.VITE_GOOGLE_CLIENT_ID ?? "";
export function readDriveSettings(): DriveSettings {
  try {
    const data = JSON.parse(localStorage.getItem(DRIVE_SETTINGS_KEY) || "null");
    return {
      clientId:
        typeof data?.clientId === "string" ? data.clientId : configuredClientId,
      ...(typeof data?.lastAccountEmail === "string" && data.lastAccountEmail
        ? { lastAccountEmail: data.lastAccountEmail }
        : {}),
      ...(typeof data?.lastAccountId === "string"
        ? { lastAccountId: data.lastAccountId }
        : {}),
    };
  } catch {
    return { clientId: configuredClientId };
  }
}
export function writeDriveSettings(settings: DriveSettings) {
  localStorage.setItem(DRIVE_SETTINGS_KEY, JSON.stringify(settings));
}
export function readDriveRegistrations(account: string): DriveRegistrations {
  try {
    const data = JSON.parse(
      localStorage.getItem(TRACKING_PREFIX + account) || "{}",
    );
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return Object.fromEntries(
      Object.entries(data).filter(
        (entry): entry is [string, DriveRegistration] => {
          const item = entry[1] as DriveRegistration;
          return (
            item &&
            typeof item.fileId === "string" &&
            typeof item.version === "string" &&
            typeof item.digest === "string" &&
            Number.isFinite(item.savedAt)
          );
        },
      ),
    );
  } catch {
    return {};
  }
}
export function writeDriveRegistration(
  account: string,
  boardId: string,
  registration: DriveRegistration,
) {
  const next = { ...readDriveRegistrations(account), [boardId]: registration };
  localStorage.setItem(TRACKING_PREFIX + account, JSON.stringify(next));
  return next;
}
