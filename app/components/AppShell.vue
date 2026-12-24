<script setup lang="ts">
import { ref } from "vue";
import LeaderboardHud from "~/features/leaderboard/components/LeaderboardHud.vue";
import { leaderboardPath } from "~/features/leaderboard/ranking";
import { useAuth } from "~/features/auth/composables/useAuth";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";

const props = withDefaults(
  defineProps<{
    fullBleed?: boolean;
    holdContent?: boolean;
  }>(),
  {
    fullBleed: false,
    holdContent: false,
  },
);

const config = useRuntimeConfig();
const { isAuthenticated, user, login, logout } = useAuth();
const route = useRoute();
const leaderboardOpen = ref(false);

const loginFromNavigation = async () => {
  await login(keycloakRedirectUrl(window.location, config.app.baseURL, route.fullPath));
};

const publicNavigationItems = [
  {
    label: "Leaderboard",
    to: leaderboardPath(config.public.publicSiteUrl),
    external: true,
  },
];
const navigationItems = computed(() =>
  isAuthenticated.value
    ? [
        { label: "Play", to: "/home" },
        { label: "Heroes", to: "/players/me/heroes" },
        { label: "Lobby", to: "/players/play" },
      ]
    : publicNavigationItems,
);
const brandTo = computed(() => (isAuthenticated.value ? "/home" : "/auth"));
</script>

<template>
  <div class="site-shell">
    <a class="skip-link" href="#main">Skip to main content</a>

    <UiTopNavigation
      brand="Project Lantern"
      :brand-to="brandTo"
      :items="navigationItems"
    >
      <template #actions>
        <UiButton
          v-if="isAuthenticated"
          :variant="ButtonVariant.GHOST"
          :size="ButtonSize.SM"
          aria-haspopup="dialog"
          @click="leaderboardOpen = true"
          >Leaderboard</UiButton
        >
        <SelectedHeroXp v-if="isAuthenticated" />
        <span v-if="isAuthenticated" class="site-shell__identity">
          {{ user?.username }}
        </span>
        <UiButton
          :variant="isAuthenticated ? ButtonVariant.GHOST : ButtonVariant.PRIMARY"
          :size="ButtonSize.SM"
          @click="isAuthenticated ? logout() : loginFromNavigation()"
        >
          {{ isAuthenticated ? "Sign out" : "Sign in" }}
        </UiButton>
      </template>
    </UiTopNavigation>

    <LeaderboardHud
      v-if="leaderboardOpen && isAuthenticated"
      :key="user?.id"
      :public-site-url="config.public.publicSiteUrl"
      @close="leaderboardOpen = false"
    />
    <main
      id="main"
      class="site-shell__main"
      :class="{
        'site-shell__main--full-bleed': props.fullBleed,
        'layout-container': !props.fullBleed,
      }"
    >
      <div v-show="!props.holdContent" class="site-shell__page">
        <slot />
      </div>
      <p
        v-show="props.holdContent"
        data-testid="auth-loading"
        class="site-shell__auth-loading"
        aria-live="polite"
      >
        Checking session…
      </p>
    </main>

    <footer class="site-shell__footer">
      <div class="layout-container site-shell__credits">
        <p>Redwood Games — Project Lantern</p>
        <NuxtLink to="/demo">UI kit</NuxtLink>
      </div>
    </footer>
  </div>
</template>

<style scoped lang="scss">
.site-shell {
  display: flex;
  flex-direction: column;
  min-block-size: 100vh;

  &__main {
    flex: 1;
    min-block-size: 0;
    padding-block: var(--space-6) var(--space-8);

    &--full-bleed {
      display: flex;
      padding-block: 0;
    }
  }

  &__footer {
    padding-block: var(--space-3);
    background-color: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__credits {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-5);

    a {
      display: inline-flex;
      align-items: center;
      min-block-size: 2.75rem;
      color: inherit;
    }
  }

  &__identity {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);

    @media (max-width: 30rem) {
      display: none;
    }
  }

  &__auth-loading {
    margin: var(--space-8) auto;
    color: var(--color-text-muted);
    text-align: center;
  }

  &__page {
    display: contents;
  }
}
</style>
