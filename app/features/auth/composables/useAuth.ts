import type { AuthUser } from "../types";
import { keycloakRedirectUrl } from "../keycloakRedirectUrl";

export const useAuth = () => {
  const config = useRuntimeConfig();
  const getKeycloak = () => {
    if (!import.meta.client) {
      return null;
    }

    return useNuxtApp().$keycloak.value;
  };

  const isAuthenticated = useState("lantern.keycloak.authenticated", () => false);

  const user = computed<AuthUser | null>(() => {
    if (!isAuthenticated.value) return null;
    const token = getKeycloak()?.tokenParsed;

    if (!token?.sub) {
      return null;
    }

    return {
      id: token.sub,
      username: token.preferred_username ?? "",
      email: token.email ?? "",
      firstName: token.given_name ?? "",
      lastName: token.family_name ?? "",
    };
  });

  const login = async (redirectUri?: string) => {
    const keycloak = getKeycloak();

    if (!keycloak) {
      return;
    }

    await keycloak.login({
      redirectUri:
        redirectUri ?? keycloakRedirectUrl(window.location, config.app.baseURL, "/"),
    });
  };

  const register = async (redirectUri?: string) => {
    const keycloak = getKeycloak();

    if (!keycloak) {
      return;
    }

    await keycloak.register({
      redirectUri:
        redirectUri ?? keycloakRedirectUrl(window.location, config.app.baseURL, "/"),
    });
  };

  const logout = async () => {
    const keycloak = getKeycloak();

    if (!keycloak) {
      return;
    }

    await keycloak.logout({
      redirectUri: new URL(config.public.publicSiteUrl, window.location.origin).href,
    });
  };

  return {
    isAuthenticated,
    user,
    login,
    register,
    logout,
  };
};
