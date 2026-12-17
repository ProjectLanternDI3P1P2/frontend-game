<script setup lang="ts">
/**
 * US-INV-01 / 05–09 — hero inventory. Client-rendered like every `/players/**`
 * route: authenticated, personal game state with no SEO value
 * (docs/rendering-modes.md).
 */
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import type { HeroSheet } from "~/features/player/types";

definePageMeta({ layout: "default" });
useHead({ title: "Hero inventory" });

// Keyed so that moving to another hero re-reads its inventory.
const route = useRoute();
const playerId = computed(() => String(route.params.playerId));
const heroId = computed(() => String(route.params.heroId));

/** Only to draw who wears the equipment: the bag is shown whether it answers or not. */
const hero = ref<HeroSheet | null>(null);
watch(
  [playerId, heroId],
  async ([player, id]) => {
    hero.value = null;
    const sheet = await usePlayerApi()
      .getHeroSheet(player, id)
      .catch(() => null);
    if (id === heroId.value) hero.value = sheet;
  },
  { immediate: true },
);
</script>

<template>
  <HeroInventoryView
    :key="`${playerId}/${heroId}`"
    :player-id="playerId"
    :hero-id="heroId"
    :hero="hero"
  />
</template>
