<script setup lang="ts">
import { scalingRanks } from "../equipmentStats";
import { statAmount, statName } from "../inventoryRules";
import type { InventoryItem } from "../types";

defineProps<{ item: InventoryItem; duplicatePassive?: boolean }>();
</script>

<template>
  <div
    v-if="item.scaling || item.power || item.stats?.length"
    class="equipment-properties"
  >
    <div v-if="item.scaling" class="weapon">
      <p class="weapon__damage">
        <span
          >{{ item.baseDamage }}
          {{ item.scaling.magical ? "magic" : "physical" }} damage</span
        >
        <span>{{ item.twoHanded ? "Two hands" : "One hand" }}</span>
      </p>
      <ul class="weapon__ranks" aria-label="Weapon scaling">
        <li
          v-for="attribute in scalingRanks(item.scaling)"
          :key="attribute.name"
          :title="`${attribute.percent}% of ${attribute.name}`"
        >
          {{ attribute.name }} <strong>{{ attribute.rank }}</strong>
        </li>
      </ul>
    </div>
    <div v-if="item.power" class="inventory-power">
      <strong>{{ item.power.name }}</strong>
      <p>{{ item.power.description }}</p>
      <p v-if="duplicatePassive">Two copies share a single passive.</p>
    </div>
    <ul
      v-if="item.stats?.length"
      class="modifiers"
      :aria-label="`Stats of ${item.name}`"
    >
      <li v-for="stat in item.stats" :key="stat.stat + stat.type">
        <span>{{ statName(stat.stat) }}</span>
        <strong :class="{ penalty: stat.value < 0 }">{{ statAmount(stat) }}</strong>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.equipment-properties {
  display: grid;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  line-height: 1.35;
  overflow-wrap: anywhere;

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

.weapon__damage,
.modifiers li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: var(--space-2);
}

.weapon__damage span:last-child,
.modifiers span {
  color: var(--color-text-muted);
}

.weapon__ranks {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);

  li {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: 0 var(--space-2);
    background: var(--color-surface-overlay);
  }

  strong {
    color: var(--color-text-highlight);
  }
}

.inventory-power strong {
  display: block;
  color: var(--rarity-color);
}

.modifiers {
  font-variant-numeric: tabular-nums;
}

.penalty {
  color: var(--color-danger);
}
</style>
