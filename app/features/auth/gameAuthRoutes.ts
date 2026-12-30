import { resolveSignInRedirect } from "./authRedirect";
import { PLAY_PATH } from "~/features/player/lobbyClosure";

const signInDestinationKey = "lantern.auth.destination";

export function requiresGameAuthentication(path: string): boolean {
  return (
    path === "/" ||
    path === "/home" ||
    path.startsWith("/dungeon/") ||
    path.startsWith("/combat/") ||
    path.startsWith("/players/")
  );
}

export function resolveGameSignInRedirect(redirect: unknown): string {
  return resolveSignInRedirect(redirect, PLAY_PATH);
}

/** The OIDC redirect leaves the SPA, so retain the destination in this tab. */
export function rememberGameSignInDestination(destination: unknown) {
  try {
    sessionStorage.setItem(
      signInDestinationKey,
      resolveGameSignInRedirect(destination),
    );
  } catch {
    // The Camp remains the fallback if browser storage is unavailable.
  }
}

export function signInRoute(destination: string) {
  rememberGameSignInDestination(destination);
  return "/auth";
}

export function takeGameSignInDestination(legacyDestination?: unknown) {
  let destination = legacyDestination;
  try {
    destination ??= sessionStorage.getItem(signInDestinationKey);
    sessionStorage.removeItem(signInDestinationKey);
  } catch {
    // A legacy link still works without browser storage.
  }
  return resolveGameSignInRedirect(destination);
}
