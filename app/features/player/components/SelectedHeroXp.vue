<script setup lang="ts">
/**
 * Name and XP of the hero selected in the roster, read again on each page change. Shows
 * nothing without a selected hero, or when one of the two requests fails.
 */
import { usePlayerApi } from "../api/playerApi";
import { useHeroProgress } from "../composables/useHeroProgress";
import type { HeroSummary } from "../types";
import { findSelectedHeroId } from "../utils/selectedHero";
import HeroXpBar from "./HeroXpBar.vue";

const props = defineProps<{
  /** The fight just left: its XP may still be on its way. */
  afterCombat?: string | null;
}>();

const route = useRoute();
const playerApi = usePlayerApi();
const { progress, refresh, followCombat } = useHeroProgress();
const hero = ref<HeroSummary>();
const xp = computed(() => hero.value && progress.value[hero.value.id]);

watch(
  () => route.path,
  async (_path, _previous, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    const heroes = await playerApi
      .listHeroes(undefined, request.signal)
      .catch(() => []);
    if (request.signal.aborted) return;
    const id = findSelectedHeroId(heroes);
    hero.value = heroes.find((candidate) => candidate.id === id);
    if (!id) return;
    await (props.afterCombat ? followCombat(props.afterCombat, [id]) : refresh([id]));
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="hero && xp" class="selected-hero-xp">
    <span class="selected-hero-xp__name">{{ hero.name }}</span>
    <HeroXpBar :progress="xp" compact />
  </div>
</template>

<style scoped lang="scss">
.selected-hero-xp {
  display: grid;
  inline-size: 12rem;
  color: var(--color-text-primary);

  &__name {
    overflow: hidden;
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
