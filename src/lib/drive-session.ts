import type { DriveAccount } from "./google-drive";
import type { GoogleToken } from "./google-drive-auth";

export const DRIVE_SESSION_KEY = "whole-board-drive-session-v1";
type DriveSession = {
  clientId: string;
  token: GoogleToken;
  account: DriveAccount;
};

export function clearDriveSession() {
  try {
    localStorage.removeItem(DRIVE_SESSION_KEY);
  } catch {
    // Storage may be disabled; the in-memory connection still works.
  }
}

export function readDriveSession(clientId: string): DriveSession | null {
  try {
    const data = JSON.parse(localStorage.getItem(DRIVE_SESSION_KEY) || "null");
    if (
      clientId &&
      data?.clientId === clientId &&
      typeof data.token?.accessToken === "string" &&
      data.token.accessToken &&
      Number.isFinite(data.token.expiresAt) &&
      data.token.expiresAt > Date.now() + 10000 &&
      typeof data.account?.permissionId === "string" &&
      data.account.permissionId &&
      typeof data.account.displayName === "string" &&
      (data.account.emailAddress === undefined ||
        typeof data.account.emailAddress === "string")
    )
      return data;
  } catch {
    // Discard invalid or unavailable storage and ask for login when needed.
  }
  clearDriveSession();
  return null;
}

export function writeDriveSession(session: DriveSession) {
  try {
    localStorage.setItem(DRIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Refresh persistence is optional when storage is unavailable.
  }
}
