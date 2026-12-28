<script setup lang="ts">
/**
 * The hero's Player level and Leaderboard XP in the dungeon HUD.
 */
import { usePlayerApi } from "../api/playerApi";
import { useHeroProgress } from "../composables/useHeroProgress";
import type { HeroProgress, HeroSummary } from "../types";
import { findSelectedHeroId } from "../utils/selectedHero";
import HeroXpBar from "./HeroXpBar.vue";

const props = withDefaults(
  defineProps<{
    /** The fight just left: its XP may still be on its way. */
    afterCombat?: string | null;
    /** The hero actually in the run, when known. */
    heroId?: string | null;
    /** The same sheet the dungeon inventory displays. */
    heroSheet?: Pick<HeroSummary, "id" | "name" | "level"> | null;
  }>(),
  { afterCombat: null, heroId: null, heroSheet: null },
);

const emit = defineEmits<{
  /** Whose XP it is, known before the XP and even without it; null: no hero selected. */
  selected: [heroId: string | null];
  progress: [progress: HeroProgress | undefined];
}>();

const route = useRoute();
const playerApi = usePlayerApi();
const { progress, refresh, followCombat } = useHeroProgress();
const roster = ref<HeroSummary[]>();
const hero = computed(() => {
  const heroes = roster.value ?? [];
  const id = props.heroId ?? findSelectedHeroId(heroes);
  if (props.heroSheet?.id === id) return props.heroSheet;
  return heroes.find((candidate) => candidate.id === id);
});
const xp = computed(() => (hero.value ? progress.value[hero.value.id] : undefined));
watch(xp, (value) => emit("progress", value));

watch(
  () => route.path,
  async (_current, _previous, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    roster.value = undefined;
    const heroes = await playerApi
      .listHeroes(undefined, request.signal)
      .catch(() => []);
    if (request.signal.aborted) return;
    roster.value = heroes;
    emit("selected", findSelectedHeroId(heroes));
  },
  { immediate: true },
);

watch(
  [roster, () => hero.value?.id],
  ([heroes, id]) => {
    if (!heroes || !id) return;
    void (props.afterCombat ? followCombat(props.afterCombat, [id]) : refresh([id]));
  },
  { flush: "post" },
);
</script>

<template>
  <div v-if="hero" class="selected-hero-xp">
    <span class="selected-hero-xp__name">{{ hero.name }}</span>
    <HeroXpBar class="selected-hero-xp__xp" :progress="xp" compact>
      <template #level>Level {{ hero.level }}</template>
    </HeroXpBar>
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
