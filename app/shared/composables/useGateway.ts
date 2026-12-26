/**
 * ADR-FE-011 — The public site makes only a small number of API calls, so it
 * owns a minimal hand-written client rather than a generated or shared one.
 * No access token is involved: every route consumed here is public.
 */
import { isSignInPath } from "~/features/auth/authRedirect";
import { signInRoute } from "~/features/auth/gameAuthRoutes";
import { createGatewayClient, type GatewayClient } from "~/shared/utils/gateway";

let redirectingToAuthentication = false;

function retryRating(status: number): string {
  if (status === 0) return "network";
  return status === 408 ? "timeout" : "server";
}

export function useGateway(): GatewayClient {
  const config = useRuntimeConfig();
  const router = useRouter();
  return createGatewayClient({
    baseUrl: config.public.apiGatewayUrl,
    apiVersion: config.public.apiVersion,
    retry: {
      // ADR-FE-017 / ADR-FE-019: retries hide a degradation from the player, so they are
      // counted. Only the cause leaves the browser, never the path or the payload.
      onRetry: ({ status, delayMs }) => {
        if (!import.meta.client) return;
        useNuxtApp().$telemetry?.report({
          type: "custom-timing",
          name: "gateway.retry",
          value: delayMs,
          rating: retryRating(status),
          route: router.currentRoute.value.matched.at(-1)?.path ?? "/",
        });
      },
    },
    getToken: () =>
      import.meta.client ? (useNuxtApp().$keycloak.value.token ?? null) : null,
    onUnauthorized: async (afterRefreshRetry) => {
      if (
        !import.meta.client ||
        redirectingToAuthentication ||
        isSignInPath(router.currentRoute.value.path)
      )
        return false;

      const keycloak = useNuxtApp().$keycloak.value;
      if (!afterRefreshRetry) {
        try {
          await keycloak.updateToken(-1);
          return true;
        } catch {
          // A failed refresh means the Keycloak session is no longer usable.
        }
      }

      redirectingToAuthentication = true;
      const redirect = router.currentRoute.value.fullPath;
      keycloak.clearToken();
      sessionStorage.removeItem("lantern.keycloak.tokens");
      await router.replace(signInRoute(redirect));
      return false;
    },
  });
}
