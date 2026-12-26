// A host-wide cookie lets tabs on different ports notice a successful login.
// Its value only prompts another Keycloak check and carries no authentication data.
const cookieName = "lantern-login-notice";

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

export function hasLoginCallback(): boolean {
  const parameters = new URLSearchParams(window.location.hash.slice(1));
  return parameters.has("code") && parameters.has("state");
}

export function watchLoginNotice(
  initialNotice: string | undefined,
  checkSession: () => Promise<void>,
): () => void {
  let lastNotice = initialNotice;
  let checking = false;

  async function checkNotice() {
    const notice = readLoginNotice();
    if (!notice || notice === lastNotice || checking) return;

    lastNotice = notice;
    checking = true;
    try {
      await checkSession();
    } catch {
      // A missed check leaves the tab signed out until a new login notice.
    } finally {
      checking = false;
    }
  }

  const timer = window.setInterval(checkNotice, 1000);
  window.addEventListener("focus", checkNotice);
  void checkNotice();

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", checkNotice);
  };
}
