<script setup lang="ts">
import { useAuth } from "~/features/auth/composables/useAuth";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

definePageMeta({
  title: "Access the game",
  layout: "auth",
});

const route = useRoute();
const config = useRuntimeConfig();
const { login, register } = useAuth();

const redirectPath = () => {
  const redirect = route.query.redirect;

  return typeof redirect === "string" &&
    redirect.startsWith("/") &&
    !redirect.startsWith("//")
    ? redirect
    : "/home";
};

const redirectUri = () =>
  keycloakRedirectUrl(window.location, config.app.baseURL, redirectPath());
</script>

<template>
  <div class="auth-screen">
    <video
      class="auth-screen__dungeon-background"
      autoplay
      muted
      loop
      playsinline
      poster="/media/dungeon-party-loop-poster.webp"
      aria-hidden="true"
      tabindex="-1"
    >
      <source src="/media/dungeon-party-loop.webm" type="video/webm" />
    </video>

    <section class="auth-page" aria-labelledby="auth-title">
      <h1 id="auth-title">Sign in to access the game</h1>
      <p class="auth-page__intro">
        Return to your heroes, explorations, and games by signing in to your account.
      </p>

      <div class="auth-page__actions">
        <UiButton
          :size="ButtonSize.LG"
          :variant="ButtonVariant.PRIMARY"
          full-width
          @click="login(redirectUri())"
        >
          Sign in
        </UiButton>
        <UiButton
          :size="ButtonSize.LG"
          :variant="ButtonVariant.SECONDARY"
          full-width
          @click="register(redirectUri())"
        >
          Create an account
        </UiButton>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.auth-screen {
  position: relative;
  display: grid;
  flex: 1;
  min-block-size: 100%;
  place-items: center;
  overflow: hidden;

  &::before {
    position: absolute;
    z-index: 1;
    inset: 0;
    background:
      linear-gradient(90deg, rgb(16 13 20 / 52%), rgb(16 13 20 / 36%)),
      linear-gradient(180deg, rgb(16 13 20 / 18%), rgb(16 13 20 / 46%));
    content: "";
  }

  &__dungeon-background {
    position: absolute;
    z-index: 0;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    opacity: 0.9;
    image-rendering: pixelated;
    pointer-events: none;
  }
}

.auth-page {
  position: relative;
  z-index: 2;
  display: grid;
  gap: var(--space-5);
  max-inline-size: 30rem;
  margin: var(--space-6) var(--layout-gutter);
  padding: var(--space-6);
  background: var(--color-surface-base);
  box-shadow: var(--frame-strong), var(--shadow-lg);

  h1 {
    font-size: var(--font-size-2xl);
    line-height: 0.95;
  }

  &__intro {
    color: var(--color-text-muted);
  }

  &__actions {
    display: grid;
    gap: var(--space-3);
  }
}
</style>
