<script setup lang="ts">
import { GatewayError } from "~/shared/utils/gateway";
import { useToast } from "~/shared/composables/useToast";
import HeroCreatedConfirmation from "~/features/player/components/HeroCreatedConfirmation.vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import { useCampNavigation } from "~/features/player/composables/useCampNavigation";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import { useHeroes } from "~/features/player/composables/useHeroes";
import type { HeroSheet } from "~/features/player/types";

definePageMeta({ layout: "default" });
useHead({ title: "Hero created" });

const route = useRoute();
const router = useRouter();
const { previousCamp, backToCamp } = useCampNavigation();
const playerId = computed(() => String(route.params.playerId));
const heroId = computed(() => String(route.params.heroId));
const hero = ref<HeroSheet | null>(null);
const { heroes, load: loadHeroes, select } = useHeroes();
const heroCount = computed(() => heroes.value.length);
const loading = ref(true);
const selecting = ref(false);
const error = ref("");
const selectionError = ref("");
const { success } = useToast();
const createHeroPath = computed(
  () => `/players/${encodeURIComponent(playerId.value)}/heroes/new`,
);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const [loadedHero] = await Promise.all([
      usePlayerApi().getHeroSheet(playerId.value, heroId.value),
      loadHeroes(),
    ]);
    hero.value = loadedHero;
    success(
      `${loadedHero.name} (${
        loadedHero.classCode.charAt(0).toUpperCase() + loadedHero.classCode.slice(1)
      }) — hero_${loadedHero.id.slice(0, 8)}`,
      { title: "Hero created" },
    );
  } catch (cause) {
    error.value =
      cause instanceof GatewayError
        ? cause.message
        : "Unable to load the new hero confirmation.";
  } finally {
    loading.value = false;
  }
}

async function selectHero() {
  selecting.value = true;
  selectionError.value = "";
  try {
    await select(heroId.value);
    await router.replace({
      path: PLAY_PATH,
      query: { ...previousCamp()?.query, hero: heroId.value },
    });
  } catch (cause) {
    selectionError.value =
      cause instanceof GatewayError ? cause.message : "Unable to select this hero.";
  } finally {
    selecting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div v-if="loading" class="hero-created-loading" aria-live="polite">
    Preparing your new hero…
  </div>
  <div v-else-if="error" class="hero-created-loading" role="alert">
    <p>{{ error }}</p>
    <UiButton @click="load">Retry</UiButton>
  </div>
  <HeroCreatedConfirmation
    v-else-if="hero"
    :hero="hero"
    :hero-count="heroCount"
    :selecting="selecting"
    :selection-error="selectionError"
    :create-hero-path="createHeroPath"
    @select="selectHero"
    @back="backToCamp"
  />
</template>

<style scoped lang="scss">
.hero-created-loading {
  display: grid;
  min-block-size: 0;
  overflow: auto;
  padding: var(--space-7) var(--layout-gutter);
  place-items: safe center;
  color: var(--color-text-muted);
}
</style>
