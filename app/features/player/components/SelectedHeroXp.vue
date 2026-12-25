<script setup lang="ts">
/**
 * Name, XP and inventory link of the hero selected in the roster, read again on each page
 * change and when the hero sheet renames or (de)selects a hero. Shows nothing without a
 * selected hero, or when one of the two requests fails.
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
    /** False in a run: the link would take the player out of it. */
    inventoryLink?: boolean;
  }>(),
  { afterCombat: null, inventoryLink: true },
);

const emit = defineEmits<{
  /** Whose XP it is, known before the XP and even without it; null: no hero selected. */
  selected: [heroId: string | null];
}>();

const route = useRoute();
const heroesVersion = useState("lantern.heroes.version", () => 0);
const playerApi = usePlayerApi();
const { progress, refresh, followCombat } = useHeroProgress();
const hero = ref<HeroSummary>();
const xp = computed(() => hero.value && progress.value[hero.value.id]);

watch(
  [() => route.path, heroesVersion],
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
    <NuxtLink
      v-if="inventoryLink"
      class="selected-hero-xp__inventory"
      :to="`/players/me/heroes/${encodeURIComponent(hero.id)}/inventory`"
      >Inventory</NuxtLink
    >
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

  &__inventory {
    color: var(--color-text-highlight);
    font-size: var(--font-size-xs);
  }

  &__xp {
    grid-column: 1 / -1;
  }
}
</style>
