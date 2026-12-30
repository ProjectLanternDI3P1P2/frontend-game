import { isSignInPath } from "~/features/auth/authRedirect";
import {
  requiresGameAuthentication,
  signInRoute,
  takeGameSignInDestination,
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
      return navigateTo(takeGameSignInDestination(to.query.redirect), {
        replace: true,
      });
    }

    return;
  }

  if (requiresGameAuthentication(to.path) && !authenticated) {
    return navigateTo(signInRoute(to.fullPath), { replace: true });
  }
});
