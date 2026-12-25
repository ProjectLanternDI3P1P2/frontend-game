<script setup lang="ts">
import { ref } from "vue";
import torchImage from "~/assets/dongeon/objects.png";
import { useAuth } from "~/features/auth/composables/useAuth";
import { keycloakRedirectUrl } from "~/features/auth/keycloakRedirectUrl";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import UiSiteShell from "~/shared/ui/UiSiteShell.vue";

withDefaults(
  defineProps<{
    fullBleed?: boolean;
    holdContent?: boolean;
  }>(),
  { fullBleed: false, holdContent: false },
);

const config = useRuntimeConfig();
const route = useRoute();
const { isAuthenticated, user, login, logout } = useAuth();
const authPending = ref(false);
const authError = ref("");

async function changeSession() {
  authPending.value = true;
  authError.value = "";
  try {
    if (isAuthenticated.value) {
      await logout();
    } else {
      await login(
        keycloakRedirectUrl(window.location, config.app.baseURL, route.fullPath),
      );
    }
  } catch {
    authError.value = "Could not reach sign-in. Please try again.";
  } finally {
    authPending.value = false;
  }
}
</script>

<template>
  <UiSiteShell
    :full-bleed="fullBleed"
    :hold-content="holdContent"
    :version="config.public.appVersion"
    :commit="config.public.commitSha"
  >
    <template #navigation>
      <UiTopNavigation
        :torch-image="torchImage"
        :public-base="config.public.publicSiteUrl"
        in-game
        :signed-in="isAuthenticated"
        :username="user?.username"
        :can-sign-in="true"
        :auth-pending="authPending"
        @session="changeSession"
      >
        <template v-if="authError" #status>
          <output aria-label="Session error">{{ authError }}</output>
        </template>
      </UiTopNavigation>
    </template>
    <div v-if="isAuthenticated" class="layout-container selected-hero-summary">
      <SelectedHeroXp />
    </div>
    <slot />
  </UiSiteShell>
</template>

<style scoped lang="scss">
.selected-hero-summary {
  display: flex;
  justify-content: flex-end;
  padding-block: var(--space-3);

  &:empty {
    display: none;
  }
}
</style>
