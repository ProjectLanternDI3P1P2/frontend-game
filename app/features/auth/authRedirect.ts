const redirectBase = new URL("https://lantern.invalid");

export function isSignInPath(path: string): boolean {
  return path.replace(/\/+$/, "").toLowerCase() === "/auth";
}

export function signInRoute(redirect: string) {
  return { path: "/auth", query: { redirect } };
}

export function resolveSignInRedirect(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  try {
    const { origin, pathname, search, hash } = new URL(value, redirectBase);
    if (
      origin !== redirectBase.origin ||
      pathname.startsWith("//") ||
      isSignInPath(pathname) ||
      pathname.toLowerCase().startsWith("/auth/")
    ) {
      return fallback;
    }
    return `${pathname}${search}${hash}`;
  } catch {
    return fallback;
  }
}
