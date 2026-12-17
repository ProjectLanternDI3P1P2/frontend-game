/**
 * US1 — Account creation rules shared by the auth page, the shell and the
 * route middleware. Keycloak owns the registration form and its validation;
 * these rules only decide where the player goes before and after it.
 */

/** Query value of `/auth?intent=` that opens the registration form at once. */
export const REGISTER_INTENT = "register";

/** Main page of the game, where a newly created account lands. */
export const MAIN_PAGE_PATH = "/home";

/** Only same-application absolute paths are accepted as a redirect target. */
export const isSafeRedirect = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

export const safeRedirectPath = (value: unknown, fallback = MAIN_PAGE_PATH): string =>
  isSafeRedirect(value) ? value : fallback;

export const wantsRegistration = (intent: unknown): boolean =>
  intent === REGISTER_INTENT;

/**
 * Path of the auth page that opens the registration form as soon as the
 * player is signed out. A signed-in player goes through it to create another
 * account: the current session is closed first so Keycloak shows the form
 * instead of reusing the existing session.
 */
export const registrationAuthPath = (redirectPath: string = MAIN_PAGE_PATH): string => {
  const query = new URLSearchParams({
    intent: REGISTER_INTENT,
    redirect: safeRedirectPath(redirectPath),
  });

  return `/auth?${query.toString()}`;
};

/** The part of the Keycloak adapter the account creation needs. */
export type AccountCreationKeycloak = {
  authenticated?: boolean;
  register: (options: { redirectUri: string }) => Promise<void>;
  logout: (options: { redirectUri: string }) => Promise<void>;
};

/**
 * Opens the Keycloak registration form. Signed out, the player goes straight
 * to it and comes back signed in to the new account on `redirectPath`. Signed
 * in, the current session is closed first and the auth page reopens the form.
 */
export const startAccountCreation = async (
  keycloak: AccountCreationKeycloak,
  toAbsoluteUrl: (path: string) => string,
  redirectPath: string = MAIN_PAGE_PATH,
): Promise<void> => {
  const target = safeRedirectPath(redirectPath);

  if (keycloak.authenticated) {
    await keycloak.logout({ redirectUri: toAbsoluteUrl(registrationAuthPath(target)) });
    return;
  }

  await keycloak.register({ redirectUri: toAbsoluteUrl(target) });
};
