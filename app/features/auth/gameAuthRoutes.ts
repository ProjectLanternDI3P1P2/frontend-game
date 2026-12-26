import { resolveSignInRedirect } from "./authRedirect";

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
  return resolveSignInRedirect(redirect, "/home");
}
