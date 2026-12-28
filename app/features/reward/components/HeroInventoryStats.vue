<script setup lang="ts">
import HeroCombatStats from "~/features/player/components/HeroCombatStats.vue";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import type { HeroProgress, HeroSheet } from "~/features/player/types";
import type { HeroGaugeLevels } from "../inventoryRules";
import type { InventoryItem } from "../types";

defineProps<{
  hero: Pick<HeroSheet, "level" | "maximumHealth" | "maximumMana" | "attack" | "speed">;
  progress?: HeroProgress;
  gauges?: HeroGaugeLevels | null;
  equipped?: readonly InventoryItem[];
  weaponBaseDamage?: number;
  framed?: boolean;
}>();
</script>

<template>
  <div class="hero-inventory-stats" :class="{ 'hero-inventory-stats--framed': framed }">
    <HeroXpBar :progress="progress">
      <template #level>
        <span class="hero-inventory-stats__level">Level {{ hero.level }}</span>
      </template>
    </HeroXpBar>
    <HeroVitalGauges
      :maximum-health="hero.maximumHealth"
      :maximum-mana="hero.maximumMana"
      :current-hp="gauges?.hp"
      :current-mana="gauges?.mana"
    />
    <HeroCombatStats
      class="hero-inventory-stats__combat"
      :hero="hero"
      :equipped="equipped"
      :weapon-base-damage="weaponBaseDamage"
    />
  </div>
</template>

<style scoped lang="scss">
.hero-inventory-stats {
  display: grid;
  min-inline-size: 0;
  gap: var(--space-2);

  &__level {
    font-family: var(--font-family-display);
    font-size: var(--font-size-sm);
    white-space: nowrap;
  }

  &__combat {
    font-size: var(--font-size-sm);
    line-height: var(--line-height-tight);
  }

  &--framed {
    gap: var(--space-3);
    padding: var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &--framed &__level {
    font-size: var(--font-size-lg);
  }
}
</style>
