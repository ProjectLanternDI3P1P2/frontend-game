<script setup lang="ts">
import { ref, shallowRef, watch } from "vue";
import HeroInventoryStats from "~/features/reward/components/HeroInventoryStats.vue";
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";
import { usePlayerApi } from "../api/playerApi";
import { useHeroProgress } from "../composables/useHeroProgress";
import type { HeroSheet, HeroSummary } from "../types";
import CampScenery from "./CampScenery.vue";

const props = defineProps<{ hero: HeroSummary }>();
const sheet = shallowRef<HeroSheet>();
const statsExpanded = ref(false);
const playerApi = usePlayerApi();
const { progress, refresh } = useHeroProgress();

watch(
  () => props.hero.id,
  async (id, _, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    sheet.value = undefined;
    void refresh([id]);
    const heroSheet = await playerApi
      .getHeroSheet("me", id, request.signal)
      .catch(() => undefined);
    if (!request.signal.aborted) sheet.value = heroSheet;
  },
  { immediate: true },
);
</script>

<template>
  <HeroInventoryView :hero-id="hero.id" :hero="hero">
    <template #portrait-scenery><CampScenery view="portrait" /></template>
    <template #stats="{ equipped, weaponBaseDamage }">
      <HeroInventoryStats
        v-model:expanded="statsExpanded"
        :hero="sheet ?? hero"
        :progress="progress[hero.id]"
        :equipped="equipped"
        :weapon-base-damage="weaponBaseDamage"
        framed
        mobile-collapsible
      />
    </template>
  </HeroInventoryView>
</template>
