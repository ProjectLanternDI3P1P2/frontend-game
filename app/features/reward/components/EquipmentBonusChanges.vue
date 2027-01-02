<script setup lang="ts">
import { statLabel } from "../inventoryRules";
import type { InventoryItemStat } from "../types";

defineProps<{ changes: readonly InventoryItemStat[] }>();
</script>

<template>
  <div class="equipment-bonus-changes">
    <p>Item bonus changes</p>
    <ul v-if="changes.length" aria-label="Change in equipment bonuses">
      <li
        v-for="stat in changes"
        :key="stat.stat + stat.type"
        :class="
          stat.value < 0
            ? 'equipment-bonus-changes__loss'
            : 'equipment-bonus-changes__gain'
        "
      >
        {{ statLabel(stat) }}
      </li>
    </ul>
    <p v-else>No change</p>
  </div>
</template>

<style scoped lang="scss">
.equipment-bonus-changes {
  display: grid;
  gap: var(--space-1);
  border-block-start: var(--pixel) solid var(--color-border-subtle);
  padding-block-start: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);

  p:first-child {
    color: var(--color-text-primary);
    font-weight: var(--font-weight-medium);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    font-variant-numeric: tabular-nums;
  }

  &__gain {
    color: var(--color-success);
  }

  &__loss {
    color: var(--color-danger);
  }
}
</style>
