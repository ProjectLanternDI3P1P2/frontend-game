import { isSignInPath, signInRoute } from "~/features/auth/authRedirect";
import {
  requiresGameAuthentication,
  resolveGameSignInRedirect,
} from "~/features/auth/gameAuthRoutes";

/**
 * Gameplay routes are client-only protected because Keycloak's browser session
 * is initialized by the client plugin. The requested path is preserved so the
 * user returns to the intended screen after the Keycloak flow.
 */
export default defineNuxtRouteMiddleware((to) => {
  if (!import.meta.client) {
    return;
  }

  const authenticated = useNuxtApp().$keycloak.value.authenticated === true;

  if (isSignInPath(to.path)) {
    if (authenticated) {
      return navigateTo(resolveGameSignInRedirect(to.query.redirect));
    }

    return;
  }

  if (requiresGameAuthentication(to.path) && !authenticated) {
    return navigateTo(signInRoute(to.fullPath));
  }
});
