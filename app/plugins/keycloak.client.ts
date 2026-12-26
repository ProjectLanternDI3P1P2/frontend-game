import Keycloak from "keycloak-js";
import {
  gameSignInRoute,
  requiresGameAuthentication,
} from "~/features/auth/gameAuthRoutes";
import { withoutKeycloakCallbackFragment } from "~/features/auth/keycloakCallbackUrl";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";
import { restoreKeycloakSession } from "~/features/auth/keycloakSession";

export default defineNuxtPlugin(async (nuxtApp) => {
  const config = useRuntimeConfig();
  const router = useRouter();
  const keycloakReady = useState("lantern.keycloak.ready", () => false);
  const authenticated = useState("lantern.keycloak.authenticated", () => false);
  const storageKey = "lantern.keycloak.tokens";
  const tokens = readPersistedTokens(storageKey);

  const keycloak = new Keycloak({
    url: config.public.keycloakUrl,
    realm: config.public.keycloakRealm,
    clientId: config.public.keycloakClientId,
  });

  keycloak.onAuthLogout = () => {
    sessionStorage.removeItem(storageKey);
    if (!authenticated.value) return;

    authenticated.value = false;
    const route = router.currentRoute.value;
    if (requiresGameAuthentication(route.path)) {
      void router.replace(gameSignInRoute(route.fullPath));
    }
  };

  await restoreKeycloakSession(
    () =>
      keycloak.init({
        onLoad: "check-sso",
        silentCheckSsoRedirectUri: keycloakRedirectUrl(
          window.location,
          config.app.baseURL,
          "silent-check-sso.html",
        ),
        pkceMethod: "S256",
        checkLoginIframe: true,
        checkLoginIframeInterval: 1,
        token: tokens?.token,
        refreshToken: tokens?.refreshToken,
        idToken: tokens?.idToken,
      }),
    () => sessionStorage.removeItem(storageKey),
  );
  authenticated.value = keycloak.authenticated === true;
  keycloakReady.value = true;
  // Nuxt restores the initial route while hydrating. Cleaning before this hook
  // would be overwritten with the OAuth fragment captured by the router.
  nuxtApp.hook("app:mounted", () => {
    const cleanUrl = withoutKeycloakCallbackFragment(new URL(window.location.href));
    if (cleanUrl) {
      window.history.replaceState(window.history.state, "", cleanUrl);
    }
  });

  const persistTokens = () => {
    if (!keycloak.token || !keycloak.refreshToken) return;
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({
        token: keycloak.token,
        refreshToken: keycloak.refreshToken,
        idToken: keycloak.idToken,
      }),
    );
  };
  keycloak.onAuthSuccess = persistTokens;
  keycloak.onAuthRefreshSuccess = persistTokens;
  keycloak.onTokenExpired = () => {
    void keycloak
      .updateToken(30)
      .then(persistTokens)
      .catch(() => sessionStorage.removeItem(storageKey));
  };
  if (keycloak.authenticated) persistTokens();

  return {
    provide: {
      keycloak,
    },
  };
});

type KeycloakTokens = { token?: string; refreshToken?: string; idToken?: string };

function readPersistedTokens(storageKey: string): KeycloakTokens | null {
  try {
    return JSON.parse(
      sessionStorage.getItem(storageKey) ?? "null",
    ) as KeycloakTokens | null;
  } catch {
    sessionStorage.removeItem(storageKey);
    return null;
  }
}
