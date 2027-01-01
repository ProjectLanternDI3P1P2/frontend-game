<script setup lang="ts">
/**
 * Resolves the hero sheet for the dungeon HUD.
 */
import { onBeforeMount, ref } from "vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import type { HeroSheet } from "~/features/player/types";
import type { DungeonHeroState } from "../types";

const props = defineProps<{
  hero: DungeonHeroState;
  gauges?: { maxHp: number; maxMana: number } | null;
}>();
const emit = defineEmits<{
  /** The sheet just read: the page also draws the hero from it. */
  sheet: [sheet: HeroSheet];
}>();

const sheet = ref<HeroSheet>();
const playerApi = usePlayerApi();
// Not a top-level await: the component would suspend, and hold the page with it.
onBeforeMount(async () => {
  try {
    const answer = await playerApi.getHeroSheet("me", props.hero.heroId);
    sheet.value = answer;
    emit("sheet", answer);
  } catch {
    // No sheet, no gauges: the run goes on without them.
  }
});
</script>

<template>
  <HeroVitalGauges
    v-if="sheet"
    :maximum-health="gauges?.maxHp ?? sheet.maximumHealth"
    :maximum-mana="gauges?.maxMana ?? sheet.maximumMana"
    :current-hp="hero.currentHp"
    :current-mana="hero.currentMana"
  />
</template>
