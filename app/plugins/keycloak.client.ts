import Keycloak from "keycloak-js";
import { isSignInPath } from "~/features/auth/authRedirect";
import {
  requiresGameAuthentication,
  signInRoute,
  takeGameSignInDestination,
} from "~/features/auth/gameAuthRoutes";
import { withoutKeycloakCallbackFragment } from "~/features/auth/keycloakCallbackUrl";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";
import { restoreKeycloakSession } from "~/features/auth/keycloakSession";
import {
  checkSessionInTopWindow,
  publishLoginNotice,
  readLoginCallback,
  readLoginNotice,
  sessionCheckUrl,
  watchLoginNotice,
} from "~/features/auth/loginNotice";
import { clearHeroes } from "~/features/player/composables/useHeroes";

export default defineNuxtPlugin(async (nuxtApp) => {
  const config = useRuntimeConfig();
  const router = useRouter();
  const keycloakReady = useState("lantern.keycloak.ready", () => false);
  const authenticated = useState("lantern.keycloak.authenticated", () => false);
  const storageKey = "lantern.keycloak.tokens";
  const initialNotice = readLoginNotice();
  const loginCallback = readLoginCallback();
  const startupTokens = readPersistedTokens(storageKey);
  const basePath = new URL(config.app.baseURL, window.location.origin).pathname.replace(
    /\/$/,
    "",
  );
  const entryPath = window.location.pathname.slice(basePath.length) || "/";
  const protectedEntry =
    requiresGameAuthentication(entryPath) ||
    (isSignInPath(entryPath) && Boolean(initialNotice));
  const settings = {
    url: config.public.keycloakUrl,
    realm: config.public.keycloakRealm,
    clientId: config.public.keycloakClientId,
  };
  const keycloak = shallowRef(new Keycloak(settings));

  async function connect(client: Keycloak, silentOnly: boolean) {
    client.onAuthLogout = () => {
      if (keycloak.value !== client) return;
      sessionStorage.removeItem(storageKey);
      clearHeroes();
      if (!authenticated.value) return;

      authenticated.value = false;
      const route = router.currentRoute.value;
      if (requiresGameAuthentication(route.path)) {
        void router.replace(signInRoute(route.fullPath));
      }
    };

    const tokens = silentOnly ? null : startupTokens;
    const checkOnEntry =
      !silentOnly && protectedEntry && !loginCallback && !tokens?.token;
    const restored = await restoreKeycloakSession(
      () =>
        client.init({
          onLoad: "check-sso",
          redirectUri: checkOnEntry ? sessionCheckUrl() : undefined,
          silentCheckSsoRedirectUri: checkOnEntry
            ? undefined
            : keycloakRedirectUrl(
                window.location,
                config.app.baseURL,
                "silent-check-sso.html",
              ),
          silentCheckSsoFallback: !silentOnly,
          pkceMethod: "S256",
          checkLoginIframe: !checkOnEntry,
          checkLoginIframeInterval: 1,
          token: tokens?.token,
          refreshToken: tokens?.refreshToken,
          idToken: tokens?.idToken,
        }),
      () => {
        if (!silentOnly) sessionStorage.removeItem(storageKey);
      },
    );
    if (silentOnly && !restored) return false;

    keycloak.value = client;
    authenticated.value = restored;

    const persistTokens = () => {
      if (keycloak.value !== client || !client.token || !client.refreshToken) return;
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          token: client.token,
          refreshToken: client.refreshToken,
          idToken: client.idToken,
        }),
      );
    };
    client.onAuthSuccess = persistTokens;
    client.onAuthRefreshSuccess = persistTokens;
    client.onTokenExpired = () => {
      void client
        .updateToken(30)
        .then(persistTokens)
        .catch(() => {
          if (keycloak.value === client) sessionStorage.removeItem(storageKey);
        });
    };
    if (restored) persistTokens();
    return restored;
  }

  const restored = await connect(keycloak.value, false);
  if (loginCallback === "code" && restored) publishLoginNotice();
  if (!restored && protectedEntry && !loginCallback && startupTokens?.token) {
    await checkSessionInTopWindow(keycloak.value).catch(() => undefined);
  }
  keycloakReady.value = true;
  // Nuxt restores the initial route while hydrating. Cleaning before this hook
  // would be overwritten with the OAuth fragment captured by the router.
  nuxtApp.hook("app:mounted", () => {
    const cleanUrl = withoutKeycloakCallbackFragment(new URL(window.location.href));
    if (cleanUrl) {
      window.history.replaceState(window.history.state, "", cleanUrl);
    }

    nuxtApp.vueApp.onUnmount(
      watchLoginNotice(
        initialNotice,
        async () => {
          if (!(await connect(new Keycloak(settings), true))) return;

          const route = router.currentRoute.value;
          if (isSignInPath(route.path)) {
            await router.replace(takeGameSignInDestination(route.query.redirect));
          }
        },
        () => authenticated.value,
        () => checkSessionInTopWindow(keycloak.value),
      ),
    );
  });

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
