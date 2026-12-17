import type { AuthUser } from "../types";
import { keycloakRedirectUrl } from "../keycloakRedirectUrl";
import { MAIN_PAGE_PATH, startAccountCreation } from "../accountCreationRules";

export const useAuth = () => {
  const config = useRuntimeConfig();
  const getKeycloak = () => {
    if (!import.meta.client) {
      return null;
    }

    return useNuxtApp().$keycloak;
  };

  const isAuthenticated = computed(() => {
    return getKeycloak()?.authenticated === true;
  });

  const user = computed<AuthUser | null>(() => {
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

  /**
   * US1 — Creates a new account whether or not a player is signed in, then
   * returns signed in to `redirectPath` (the main page by default).
   */
  const createAccount = async (redirectPath: string = MAIN_PAGE_PATH) => {
    const keycloak = getKeycloak();

    if (!keycloak) {
      return;
    }

    await startAccountCreation(
      keycloak,
      (path) => keycloakRedirectUrl(window.location, config.app.baseURL, path),
      redirectPath,
    );
  };

  const logout = async () => {
    const keycloak = getKeycloak();

    if (!keycloak) {
      return;
    }

    await keycloak.logout({
      redirectUri: keycloakRedirectUrl(window.location, config.app.baseURL, "/"),
    });
  };

  return {
    isAuthenticated,
    user,
    login,
    register,
    createAccount,
    logout,
  };
};
