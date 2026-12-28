<script setup lang="ts">
/**
 * Name, XP and inventory link of the hero selected in the shared roster (`useHeroes`): a
 * hero renamed or selected on any screen changes here too. Read again on each page change.
 * Shows nothing without a selected hero, or when one of the two requests fails.
 */
import { useHeroes } from "../composables/useHeroes";
import { useHeroProgress } from "../composables/useHeroProgress";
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
const { heroes, load } = useHeroes();
const { progress, refresh, followCombat } = useHeroProgress();
/** False while a page change is being read, and when that read failed. */
const ready = ref(false);
const selectedId = computed(() => findSelectedHeroId(heroes.value));
const hero = computed(() =>
  ready.value ? heroes.value.find(({ id }) => id === selectedId.value) : undefined,
);
const xp = computed(() => hero.value && progress.value[hero.value.id]);

async function show(id: string | null) {
  emit("selected", id);
  if (!id) return;
  await (props.afterCombat ? followCombat(props.afterCombat, [id]) : refresh([id]));
}

watch(
  () => route.path,
  async (_current, _previous, onCleanup) => {
    let left = false;
    onCleanup(() => {
      left = true;
    });
    const loaded = await load().then(
      () => true,
      () => false,
    );
    if (left) return;
    ready.value = loaded;
    await show(loaded ? selectedId.value : null);
  },
  { immediate: true },
);

// Another hero selected without leaving the page.
watch(selectedId, (id) => {
  if (ready.value) void show(id);
});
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
