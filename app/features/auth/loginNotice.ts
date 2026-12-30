import type Keycloak from "keycloak-js";

// A host-wide cookie lets tabs on different ports notice a successful login.
// Its value only prompts another Keycloak check and carries no authentication data.
const cookieName = "lantern-login-notice";
const sessionCheckTimeoutMs = 12_000;

export function readLoginNotice(): string | undefined {
  try {
    const prefix = `${cookieName}=`;
    return document.cookie
      .split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(prefix))
      ?.slice(prefix.length);
  } catch {
    return undefined;
  }
}

export function publishLoginNotice() {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${cookieName}=${crypto.randomUUID()}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // The local Keycloak session works even when the browser blocks this cookie.
  }
}

export function readLoginCallback(): "code" | "error" | undefined {
  const parameters = new URLSearchParams(window.location.hash.slice(1));
  if (!parameters.has("state")) return;
  if (parameters.has("code")) return "code";
  if (parameters.has("error")) return "error";
}

export function sessionCheckUrl(): string {
  const url = new URL(window.location.href);
  url.hash = "";
  return url.href;
}

export function checkSessionInTopWindow(
  client: Pick<Keycloak, "login">,
): Promise<void> {
  return client.login({ prompt: "none", redirectUri: sessionCheckUrl() });
}

export function watchLoginNotice(
  initialNotice: string | undefined,
  checkSession: () => Promise<void>,
  hasSession: () => boolean,
  recoverSession: () => Promise<void>,
): () => void {
  let lastNotice = initialNotice;
  let checking = false;
  let recoveryPending = false;
  let disposed = false;
  let deadline: number | undefined;

  function recoverVisibleSession() {
    if (!recoveryPending || document.visibilityState !== "visible") return;
    recoveryPending = false;
    // Keycloak can read its own session cookie on a top-level navigation.
    if (!hasSession()) void recoverSession().catch(() => undefined);
  }

  async function checkNotice() {
    recoverVisibleSession();
    const notice = readLoginNotice();
    if (!notice || notice === lastNotice || checking || recoveryPending) return;

    lastNotice = notice;
    if (hasSession()) return;
    checking = true;
    try {
      await Promise.race([
        checkSession(),
        new Promise<void>((resolve) => {
          deadline = window.setTimeout(resolve, sessionCheckTimeoutMs);
        }),
      ]);
    } catch {
      // The foreground page can still recover the session outside the iframe.
    } finally {
      window.clearTimeout(deadline);
      checking = false;
    }
    if (disposed || hasSession()) return;
    recoveryPending = true;
    recoverVisibleSession();
  }

  const timer = window.setInterval(checkNotice, 1000);
  window.addEventListener("focus", checkNotice);
  document.addEventListener("visibilitychange", checkNotice);
  void checkNotice();

  return () => {
    disposed = true;
    window.clearInterval(timer);
    window.clearTimeout(deadline);
    window.removeEventListener("focus", checkNotice);
    document.removeEventListener("visibilitychange", checkNotice);
  };
}
