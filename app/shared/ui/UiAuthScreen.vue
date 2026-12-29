<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "./UiButton.vue";

withDefaults(
  defineProps<{ disabled?: boolean; pending?: "login" | "register" | null }>(),
  { disabled: false, pending: null },
);
defineEmits<{ login: []; register: [] }>();

const { app } = useRuntimeConfig();
const mediaPath = `${app.baseURL.replace(/\/$/, "")}/media`;
</script>

<template>
  <div class="auth-screen">
    <video
      class="auth-screen__dungeon-background"
      autoplay
      muted
      loop
      playsinline
      :poster="`${mediaPath}/dungeon-party-loop-poster.webp`"
      aria-hidden="true"
      tabindex="-1"
    >
      <source :src="`${mediaPath}/dungeon-party-loop.webm`" type="video/webm" />
    </video>

    <section class="auth-page" aria-labelledby="auth-title">
      <h1 id="auth-title">Sign in to access the game</h1>
      <p class="auth-page__intro">
        Return to your heroes, explorations, and games by signing in to your account.
      </p>

      <div class="auth-page__actions">
        <slot name="status" />
        <UiButton
          :size="ButtonSize.LG"
          :variant="ButtonVariant.PRIMARY"
          full-width
          :disabled="disabled || pending !== null"
          :busy="pending === 'login'"
          @click="$emit('login')"
        >
          Sign in
        </UiButton>
        <UiButton
          :size="ButtonSize.LG"
          :variant="ButtonVariant.SECONDARY"
          full-width
          :disabled="disabled || pending !== null"
          :busy="pending === 'register'"
          @click="$emit('register')"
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
  min-block-size: 0;
  grid-template-rows: minmax(0, 1fr);
  place-items: safe center;
  padding: clamp(var(--space-2), 4dvh, var(--space-6)) var(--layout-gutter);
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
  gap: clamp(var(--space-2), 2dvh, var(--space-5));
  max-inline-size: 30rem;
  max-block-size: 100%;
  min-block-size: 0;
  padding: clamp(var(--space-3), 4dvh, var(--space-6));
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--color-surface-base);
  box-shadow: var(--frame-strong), var(--shadow-lg);

  h1 {
    font-size: clamp(1.75rem, 5.2vw, var(--font-size-2xl));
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

@media (max-height: 30rem) {
  .auth-page__actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > :deep(.ui-button) {
      padding-inline: var(--space-2);
    }
    > :not(.ui-button) {
      grid-column: 1 / -1;
    }
  }
}
</style>
