<script setup lang="ts">
import { computed } from "vue";
import { equippedStats as resolveStats } from "~/features/reward/equipmentStats";
import type { InventoryItem } from "~/features/reward/types";
import type { HeroSheet } from "../types";
import HeroStatValue from "./HeroStatValue.vue";

const props = defineProps<{
  hero: Partial<HeroSheet>;
  equipped?: readonly InventoryItem[];
  weaponBaseDamage?: number;
}>();

const equippedStats = computed(() => {
  const { hero, equipped, weaponBaseDamage } = props;
  if (!equipped || equipped.some((item) => item.stats == null)) return;

  return resolveStats(hero, equipped, weaponBaseDamage);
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
    <template v-if="hero.attributePower && equippedStats">
      <div v-if="hero.classCode !== 'warrior'">
        <dt>Spell power</dt>
        <dd>{{ equippedStats.spell }}</dd>
      </div>
      <div>
        <dt>Critical chance</dt>
        <dd>{{ equippedStats.crit }}%</dd>
      </div>
      <div>
        <dt>Critical damage</dt>
        <dd>{{ equippedStats.critDamage }}%</dd>
      </div>
      <template v-if="equippedStats.block">
        <div>
          <dt>Block chance</dt>
          <dd>{{ equippedStats.block }}%</dd>
        </div>
        <div>
          <dt>Damage blocked</dt>
          <dd>{{ equippedStats.blockPower }}%</dd>
        </div>
      </template>
      <div v-if="equippedStats.initiative">
        <dt>Initiative</dt>
        <dd>+{{ equippedStats.initiative }}</dd>
      </div>
    </template>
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
