<script setup lang="ts">
import { useAuth } from "~/features/auth/composables/useAuth";
import { rememberGameSignInDestination } from "~/features/auth/gameAuthRoutes";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";

definePageMeta({
  title: "Access the game",
  layout: "auth",
});

const route = useRoute();
const config = useRuntimeConfig();
const { login, register } = useAuth();

function redirectUri() {
  if (typeof route.query.redirect === "string") {
    rememberGameSignInDestination(route.query.redirect);
  }
  return keycloakRedirectUrl(window.location, config.app.baseURL, "/auth");
}
</script>

<template>
  <UiAuthScreen @login="login(redirectUri())" @register="register(redirectUri())" />
</template>
