import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkSessionInTopWindow,
  readLoginCallback,
  readLoginNotice,
  watchLoginNotice,
} from "../loginNotice";

it("keeps the requested page during a top-level check and recognizes a declined session", async () => {
  const originalUrl = window.location.href;
  const page = new URL("/play?tab=inventory", originalUrl);
  const login = vi.fn().mockResolvedValue(undefined);
  try {
    window.history.replaceState(null, "", `${page}#equipment`);
    await checkSessionInTopWindow({ login });
    expect(login).toHaveBeenCalledWith({ prompt: "none", redirectUri: page.href });

    window.history.replaceState(
      null,
      "",
      `${page}#state=sso-state&error=login_required`,
    );
    expect(readLoginCallback()).toBe("error");
  } finally {
    window.history.replaceState(null, "", originalUrl);
  }
});

function setNotice(value: string) {
  document.cookie = `lantern-login-notice=${value}; Path=/`;
}

describe("cross-tab login notice", () => {
  let stop: (() => void) | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    document.cookie = "lantern-login-notice=; Path=/; Max-Age=0";
  });

  afterEach(() => {
    stop?.();
    stop = undefined;
    document.cookie = "lantern-login-notice=; Path=/; Max-Age=0";
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("keeps the page open when the silent session check succeeds", async () => {
    const recoverSession = vi.fn().mockResolvedValue(undefined);
    let signedIn = false;
    const checkSession = vi.fn(async () => {
      signedIn = true;
    });
    stop = watchLoginNotice(
      readLoginNotice(),
      checkSession,
      () => signedIn,
      recoverSession,
    );

    setNotice("new-login");
    await vi.advanceTimersByTimeAsync(2000);

    expect(checkSession).toHaveBeenCalledOnce();
    expect(recoverSession).not.toHaveBeenCalled();
  });

  it("checks Keycloak directly only when a tab with a missed check becomes visible", async () => {
    const recoverSession = vi.fn().mockResolvedValue(undefined);
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    const checkSession = vi.fn().mockResolvedValue(undefined);
    stop = watchLoginNotice(
      readLoginNotice(),
      checkSession,
      () => false,
      recoverSession,
    );

    setNotice("new-login");
    await vi.advanceTimersByTimeAsync(1000);

    expect(checkSession).toHaveBeenCalledOnce();
    expect(recoverSession).not.toHaveBeenCalled();

    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(2000);

    expect(checkSession).toHaveBeenCalledOnce();
    expect(recoverSession).toHaveBeenCalledOnce();
  });

  it("recovers a foreground tab when the silent check never replies", async () => {
    const recoverSession = vi.fn().mockResolvedValue(undefined);
    const checkSession = vi.fn(() => new Promise<void>(() => {}));
    stop = watchLoginNotice(
      readLoginNotice(),
      checkSession,
      () => false,
      recoverSession,
    );

    setNotice("new-login");
    await vi.advanceTimersByTimeAsync(1000);
    expect(recoverSession).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(12_000);
    expect(recoverSession).toHaveBeenCalledOnce();
  });
});
