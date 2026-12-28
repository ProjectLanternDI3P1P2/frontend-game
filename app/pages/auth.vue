<script setup lang="ts">
import { useAuth } from "~/features/auth/composables/useAuth";
import { resolveGameSignInRedirect } from "~/features/auth/gameAuthRoutes";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";

definePageMeta({
  title: "Access the game",
  layout: "auth",
});
// A visitor without a session lands here from the indexed entry, whose title it keeps.

const route = useRoute();
const config = useRuntimeConfig();
const { login, register } = useAuth();
const howToPlayUrl = `${config.public.publicSiteUrl.replace(/\/$/, "")}/how-to-play`;

function redirectUri() {
  const url = new URL(
    keycloakRedirectUrl(window.location, config.app.baseURL, "/auth"),
  );
  url.searchParams.set("redirect", resolveGameSignInRedirect(route.query.redirect));
  return url.href;
}
</script>

<template>
  <UiAuthScreen @login="login(redirectUri())" @register="register(redirectUri())">
    <template #status>
      <p>
        Project Lantern is a turn-based dungeon crawler in your browser, alone or in
        online co-op for up to four players.
        <NuxtLink :to="howToPlayUrl" external>How to play</NuxtLink>
      </p>
    </template>
  </UiAuthScreen>
</template>
