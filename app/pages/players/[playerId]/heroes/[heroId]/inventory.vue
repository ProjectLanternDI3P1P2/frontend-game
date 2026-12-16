<script setup lang="ts">
/**
 * US-INV-01 / 05–09 — hero inventory. Client-rendered like every `/players/**`
 * route: authenticated, personal game state with no SEO value
 * (docs/rendering-modes.md).
 */
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";

definePageMeta({ layout: "default" });
useHead({ title: "Hero inventory" });

// Keyed so that moving to another hero re-reads its inventory.
const route = useRoute();
const playerId = computed(() => String(route.params.playerId));
const heroId = computed(() => String(route.params.heroId));
</script>

<template>
  <HeroInventoryView
    :key="`${playerId}/${heroId}`"
    :player-id="playerId"
    :hero-id="heroId"
  />
</template>
