<script setup lang="ts">
/**
 * Name and XP of the selected hero in the dungeon HUD. Shows nothing without a
 * selected hero or when one of the requests fails.
 */
import { usePlayerApi } from "../api/playerApi";
import { useHeroProgress } from "../composables/useHeroProgress";
import type { HeroSummary } from "../types";
import { findSelectedHeroId } from "../utils/selectedHero";
import HeroXpBar from "./HeroXpBar.vue";

const props = withDefaults(
  defineProps<{
    /** The fight just left: its XP may still be on its way. */
    afterCombat?: string | null;
  }>(),
  { afterCombat: null },
);

const emit = defineEmits<{
  /** Whose XP it is, known before the XP and even without it; null: no hero selected. */
  selected: [heroId: string | null];
}>();

const route = useRoute();
const playerApi = usePlayerApi();
const { progress, refresh, followCombat } = useHeroProgress();
const hero = ref<HeroSummary>();
const xp = computed(() => hero.value && progress.value[hero.value.id]);

watch(
  () => route.path,
  async (_current, _previous, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    const heroes = await playerApi
      .listHeroes(undefined, request.signal)
      .catch(() => []);
    if (request.signal.aborted) return;
    const id = findSelectedHeroId(heroes);
    hero.value = heroes.find((candidate) => candidate.id === id);
    emit("selected", id);
    if (!id) return;
    await (props.afterCombat ? followCombat(props.afterCombat, [id]) : refresh([id]));
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="hero && xp" class="selected-hero-xp">
    <span class="selected-hero-xp__name">{{ hero.name }}</span>
    <HeroXpBar class="selected-hero-xp__xp" :progress="xp" compact />
  </div>
</template>

<style scoped lang="scss">
.selected-hero-xp {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--space-2);
  align-items: baseline;
  inline-size: 12rem;
  color: var(--color-text-primary);

  &__name {
    overflow: hidden;
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__xp {
    grid-column: 1 / -1;
  }
}
</style>
