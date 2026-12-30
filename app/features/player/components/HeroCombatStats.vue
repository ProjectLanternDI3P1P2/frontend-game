<script setup lang="ts">
import { computed } from "vue";
import { equipmentStatBreakdown } from "~/features/reward/inventoryRules";
import type { InventoryItem } from "~/features/reward/types";
import type { HeroSheet } from "../types";
import HeroStatValue from "./HeroStatValue.vue";

const props = defineProps<{
  hero: Pick<HeroSheet, "attack" | "speed">;
  equipped?: readonly InventoryItem[];
  weaponBaseDamage?: number;
}>();

const equippedStats = computed(() => {
  const { hero, equipped, weaponBaseDamage } = props;
  if (!equipped || equipped.some((item) => item.stats == null)) return;

  return {
    attack:
      hero.attack === undefined || weaponBaseDamage === undefined
        ? undefined
        : equipmentStatBreakdown(hero.attack, "ATTACK", equipped, weaponBaseDamage),
    defense: equipmentStatBreakdown(0, "DEFENSE", equipped),
    speed:
      hero.speed === undefined
        ? undefined
        : equipmentStatBreakdown(hero.speed, "SPEED", equipped),
  };
});
</script>

<template>
  <dl class="hero-combat-stats">
    <div v-if="hero.attack !== undefined">
      <dt>{{ equippedStats?.attack === undefined ? "Base attack" : "Attack" }}</dt>
      <dd><HeroStatValue :stat="equippedStats?.attack" :fallback="hero.attack" /></dd>
    </div>
    <div>
      <dt>Defense</dt>
      <dd><HeroStatValue :stat="equippedStats?.defense" fallback="Unavailable" /></dd>
    </div>
    <div v-if="hero.speed !== undefined">
      <dt>{{ equippedStats ? "Speed" : "Base speed" }}</dt>
      <dd><HeroStatValue :stat="equippedStats?.speed" :fallback="hero.speed" /></dd>
    </div>
    <slot />
  </dl>
</template>

<style scoped lang="scss">
.hero-combat-stats {
  display: grid;
  gap: var(--space-1);

  > :deep(div) {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);

    dt {
      color: var(--color-text-muted);
    }

    dd {
      font-variant-numeric: tabular-nums;
      text-align: end;
      overflow-wrap: anywhere;
    }
  }
}
</style>
