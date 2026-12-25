<script setup lang="ts">
import { ButtonSize, ButtonVariant } from "./UiButton.vue";

const props = withDefaults(
  defineProps<{
    torchImage: string;
    publicBase?: string;
    gameBase?: string;
    inGame?: boolean;
    signedIn: boolean;
    username?: string;
    canSignIn: boolean;
    authPending: boolean;
  }>(),
  { publicBase: "/", gameBase: "/game/", inGame: false, username: "" },
);

defineEmits<{ session: [] }>();

const route = useRoute();

function destination(base: string, path: string) {
  return `${base.replace(/\/$/, "")}${path}`;
}

const links = computed(() => {
  const publicLink = (label: string, path: string) => ({
    label,
    to: props.inGame ? destination(props.publicBase, path) : path,
    external: props.inGame,
    path,
  });
  const gameLink = (label: string, path: string) => ({
    label,
    to: props.inGame ? path : destination(props.gameBase, path),
    external: !props.inGame,
    path,
  });

  const items = [publicLink("Leaderboard", "/leaderboard")];
  if (props.signedIn) {
    items.push(
      publicLink("Account", "/account"),
      gameLink("Heroes", "/players/me/heroes"),
      gameLink("Lobby", "/players/play"),
    );
  }
  return items;
});
</script>

<template>
  <header class="top-navigation">
    <div class="layout-container top-navigation__bar">
      <NuxtLink class="top-navigation__brand" :to="publicBase" :external="inGame">
        <span
          class="top-navigation__torch"
          :style="{ backgroundImage: `url(${torchImage})` }"
          aria-hidden="true"
        />
        Project Lantern
      </NuxtLink>

      <nav class="top-navigation__links" aria-label="Main navigation">
        <NuxtLink
          v-for="item in links"
          :key="item.label"
          class="navigation-link"
          :class="{
            'navigation-link--current':
              !item.external &&
              (route.path === item.path || route.path.startsWith(item.path + '/')),
          }"
          :to="item.to"
          :external="item.external"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="top-navigation__actions">
        <span
          v-if="signedIn && username"
          class="top-navigation__identity"
          :title="username"
        >
          {{ username }}
        </span>
        <UiButton
          :variant="ButtonVariant.GHOST"
          :size="ButtonSize.SM"
          :disabled="!canSignIn"
          :busy="authPending"
          @click="$emit('session')"
        >
          {{ signedIn ? "Sign out" : "Sign in" }}
        </UiButton>
        <UiButton
          :to="inGame ? '/home' : gameBase"
          :external="!inGame"
          :size="ButtonSize.SM"
        >
          Play
        </UiButton>
      </div>
      <div v-if="$slots.status" class="top-navigation__status">
        <slot name="status" />
      </div>
    </div>
  </header>
</template>

<style scoped lang="scss">
.top-navigation {
  position: sticky;
  z-index: var(--z-sticky);
  inset-block-start: 0;
  border-block-end: var(--pixel) solid var(--color-border-subtle);
  background-color: var(--color-surface-raised);

  &__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-5);
    min-block-size: 4rem;
    padding-block: var(--space-2);
  }

  &__brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-text-primary);
    font-family: var(--font-family-brand);
    font-size: 1.875rem;
    line-height: 1;
    text-decoration: none;
    white-space: nowrap;

    &:hover {
      color: var(--color-text-highlight);
    }
  }

  &__torch {
    flex: none;
    inline-size: 24px;
    block-size: 48px;
    margin-block: -6px;
    background-position: -276px -132px;
    background-size: 640px 960px;
    image-rendering: pixelated;

    @include bp.motion-safe {
      animation: top-navigation-torch 0.7s steps(5) infinite;
    }
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-inline-start: auto;
  }

  &__identity {
    max-inline-size: 10rem;
    overflow: hidden;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__status {
    order: 2;
    flex-basis: 100%;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }
}

@keyframes top-navigation-torch {
  to {
    background-position-x: -596px;
  }
}

@media (max-width: 54rem) {
  .top-navigation {
    &__bar {
      column-gap: var(--space-3);
    }

    &__brand {
      font-size: 1.625rem;
    }

    &__links {
      order: 1;
      flex-basis: 100%;

      .navigation-link {
        padding-inline: var(--space-2);
        font-size: var(--font-size-md);
      }
    }

    &__actions :deep(.ui-button) {
      padding-inline: var(--space-2);
    }

    &__identity {
      display: none;
    }
  }
}

@media (max-width: 22rem) {
  .top-navigation {
    &__bar {
      column-gap: var(--space-2);
    }

    &__brand {
      font-size: 1.375rem;
    }

    &__actions :deep(.ui-button) {
      padding-inline: var(--space-1);
      font-size: 1rem;
    }
  }
}
</style>
