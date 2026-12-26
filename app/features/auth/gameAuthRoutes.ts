export function requiresGameAuthentication(path: string): boolean {
  return (
    path === "/" ||
    path === "/home" ||
    path.startsWith("/dungeon/") ||
    path.startsWith("/combat/") ||
    path.startsWith("/players/")
  );
}

export function gameSignInRoute(redirect: string) {
  return { path: "/auth", query: { redirect } };
}

export function resolveGameSignInRedirect(redirect: unknown): string {
  return typeof redirect === "string" &&
    redirect.startsWith("/") &&
    !redirect.startsWith("//")
    ? redirect
    : "/home";
}
