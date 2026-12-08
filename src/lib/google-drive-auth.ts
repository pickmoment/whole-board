export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const GOOGLE_IDENTITY_URL = "https://accounts.google.com/gsi/client";
export type GoogleToken = { accessToken: string; expiresAt: number };
type TokenResponse = {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
};
type GoogleIdentity = {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        login_hint?: string;
        callback: (response: TokenResponse) => void;
        error_callback: (error: { type: string }) => void;
      }) => { requestAccessToken: (options: { prompt: string }) => void };
      revoke: (token: string, callback: () => void) => void;
    };
  };
};
const identity = () => (window as Window & { google?: GoogleIdentity }).google;
let loading: Promise<void> | undefined;
export const validGoogleClientId = (id: string) =>
  /^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(id.trim());

export function loadGoogleIdentity(): Promise<void> {
  if (identity()?.accounts?.oauth2) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    const failed = () => {
      clearTimeout(timer);
      script.remove();
      reject(
        new Error(
          "Google 로그인 모듈을 불러오지 못했어요. 네트워크 연결을 확인하고 다시 시도해 주세요.",
        ),
      );
    };
    const timer = setTimeout(failed, 15000);
    script.src = GOOGLE_IDENTITY_URL;
    script.async = true;
    script.onerror = failed;
    script.onload = () => {
      clearTimeout(timer);
      if (identity()?.accounts?.oauth2) resolve();
      else failed();
    };
    document.head.append(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/** Call synchronously from a click after the library has loaded: Google requires a user gesture. */
export function authorizeGoogleDrive(
  clientId: string,
  accountHint?: string,
): Promise<GoogleToken> {
  return new Promise((resolve, reject) => {
    if (!validGoogleClientId(clientId))
      return reject(
        new Error(
          "웹 애플리케이션용 Google OAuth 클라이언트 ID를 먼저 설정해 주세요.",
        ),
      );
    const google = identity();
    if (!google?.accounts?.oauth2)
      return reject(new Error("Google 로그인 모듈을 먼저 불러와 주세요."));
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        ...(accountHint ? { login_hint: accountHint } : {}),
        callback: (response) => {
          if (
            response.error ||
            !response.access_token ||
            !response.scope?.split(/\s+/).includes(DRIVE_SCOPE)
          )
            return reject(
              new Error(
                "Google Drive 파일 백업 권한을 허용해야 연결할 수 있어요.",
              ),
            );
          const seconds = Number(response.expires_in);
          if (!Number.isFinite(seconds) || seconds <= 0)
            return reject(
              new Error(
                "Google 로그인 유효 시간을 확인하지 못했어요. 다시 연결해 주세요.",
              ),
            );
          resolve({
            accessToken: response.access_token,
            expiresAt: Date.now() + seconds * 1000,
          });
        },
        error_callback: (error) =>
          reject(
            new Error(
              error.type === "popup_failed_to_open"
                ? "Google 로그인 팝업이 차단됐어요. 팝업을 허용하고 다시 연결해 주세요."
                : "Google 로그인이 완료되지 않았어요. 다시 연결할 수 있어요.",
            ),
          ),
      })
      .requestAccessToken({ prompt: accountHint ? "" : "select_account" });
  });
}
export function revokeGoogleToken(token: GoogleToken) {
  try {
    identity()?.accounts.oauth2.revoke(token.accessToken, () => {});
  } catch {
    /* Local disconnection still succeeds. */
  }
}
