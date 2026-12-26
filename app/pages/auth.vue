<script setup lang="ts">
import { useAuth } from "~/features/auth/composables/useAuth";
import { resolveGameSignInRedirect } from "~/features/auth/gameAuthRoutes";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";

definePageMeta({
  title: "Access the game",
  layout: "auth",
});

const route = useRoute();
const config = useRuntimeConfig();
const { login, register } = useAuth();

function redirectUri() {
  const url = new URL(
    keycloakRedirectUrl(window.location, config.app.baseURL, "/auth"),
  );
  url.searchParams.set("redirect", resolveGameSignInRedirect(route.query.redirect));
  return url.href;
}
</script>

<template>
  <UiAuthScreen @login="login(redirectUri())" @register="register(redirectUri())" />
</template>
