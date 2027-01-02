<script setup lang="ts">
import { statName, statUnit } from "~/features/reward/inventoryRules";
import type { InventoryItemStat } from "~/features/reward/types";

defineProps<{ bonuses: readonly InventoryItemStat[] }>();
</script>

<template>
  <dl v-if="bonuses.length" class="hero-secondary-stats" aria-label="Secondary stats">
    <div v-for="bonus in bonuses" :key="bonus.stat">
      <dt>{{ statName(bonus.stat) }}</dt>
      <dd>{{ bonus.value }}{{ statUnit(bonus.stat, bonus.type) }}</dd>
    </div>
  </dl>
  <p v-else>No active secondary stats.</p>
</template>

<style scoped lang="scss">
.hero-secondary-stats {
  display: grid;
  gap: var(--space-1) var(--space-4);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));

  div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
  }

  dt {
    color: var(--color-text-muted);
  }

  dd {
    font-variant-numeric: tabular-nums;
  }
}
</style>
