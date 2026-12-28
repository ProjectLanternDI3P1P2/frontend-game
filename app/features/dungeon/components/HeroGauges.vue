<script setup lang="ts">
/**
 * Resolves the hero sheet for the dungeon HUD. The inventory can pass the sheet it already has.
 */
import { computed, onBeforeMount, ref } from "vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import type { HeroSheet } from "~/features/player/types";
import type { DungeonHeroState } from "../types";

const props = defineProps<{ hero: DungeonHeroState; heroSheet?: HeroSheet | null }>();
const emit = defineEmits<{
  /** The sheet just read: the page also draws the hero from it. */
  sheet: [sheet: HeroSheet];
}>();

const loadedSheet = ref<HeroSheet>();
const playerApi = usePlayerApi();
// Not a top-level await: the component would suspend, and hold the page with it.
onBeforeMount(async () => {
  if (props.heroSheet !== undefined) return;
  try {
    const answer = await playerApi.getHeroSheet("me", props.hero.heroId);
    loadedSheet.value = answer;
    emit("sheet", answer);
  } catch {
    // No sheet, no gauges: the run goes on without them.
  }
});

const sheet = computed(() => props.heroSheet ?? loadedSheet.value);
</script>

<template>
  <HeroVitalGauges
    v-if="sheet"
    :maximum-health="sheet.maximumHealth"
    :maximum-mana="sheet.maximumMana"
    :current-hp="hero.currentHp"
    :current-mana="hero.currentMana"
  />
</template>
