<script setup lang="ts">
/**
 * US-INV-01 / 05–09 — hero inventory. Client-rendered like every `/players/**`
 * route: authenticated, personal game state with no SEO value
 * (docs/rendering-modes.md).
 */
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";
import HeroWorkspaceHeader from "~/features/player/components/HeroWorkspaceHeader.vue";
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
  async ([player, id], _, onCleanup) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    hero.value = null;
    const sheet = await usePlayerApi()
      .getHeroSheet(player, id, request.signal)
      .catch(() => null);
    if (!request.signal.aborted) hero.value = sheet;
  },
  { immediate: true },
);
</script>

<template>
  <div class="hero-inventory-page">
    <HeroWorkspaceHeader
      :player-id="playerId"
      :hero-id="heroId"
      :name="hero?.name"
      active="inventory"
    />
    <HeroInventoryView :key="`${playerId}/${heroId}`" :hero-id="heroId" :hero="hero" />
  </div>
</template>

<style scoped lang="scss">
.hero-inventory-page {
  display: grid;
  gap: var(--space-5);
}
</style>
