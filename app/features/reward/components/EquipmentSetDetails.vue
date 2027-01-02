<script setup lang="ts">
import { computed } from "vue";
import type { EquipmentSet, InventoryItem } from "../types";
import { statLabel } from "../inventoryRules";

const props = defineProps<{
  set: EquipmentSet;
  equipped: readonly InventoryItem[];
  inventory?: readonly InventoryItem[];
}>();
const codes = computed(() => new Set(props.equipped.map((item) => item.catalogueCode)));
const owned = computed(
  () => new Set(props.inventory?.map((item) => item.catalogueCode)),
);
const duplicate = computed(() =>
  props.set.pieces.some(
    (piece) =>
      (props.inventory ?? props.equipped).filter(
        (item) => item.catalogueCode === piece.code,
      ).length > 1,
  ),
);
const count = computed(
  () => props.set.pieces.filter((piece) => codes.value.has(piece.code)).length,
);
</script>

<template>
  <section class="equipment-set" :aria-label="set.name">
    <h4>
      {{ set.name }} <span>{{ count }} / {{ set.pieces.length }}</span>
    </h4>
    <ul>
      <li
        v-for="piece in set.pieces"
        :key="piece.code"
        :class="{ active: codes.has(piece.code) }"
      >
        {{ piece.name }}
        <span v-if="codes.has(piece.code)">Equipped</span>
        <span v-else-if="owned.has(piece.code)" class="owned">Owned</span>
        <span v-else>{{ inventory ? "Missing" : "Unequipped" }}</span>
      </li>
    </ul>
    <p v-if="duplicate">Duplicate pieces count once towards set bonuses.</p>
    <div v-for="tier in [2, 3]" :key="tier" :class="{ active: count >= tier }">
      <strong
        >{{ tier }} pieces
        <span>{{ count >= tier ? "Active" : "Locked" }}</span></strong
      >
      <p v-if="tier === 2">{{ set.bonuses.map(statLabel).join(", ") }}</p>
      <p v-else>
        <b>{{ set.power.name }}</b> {{ set.power.description }}
      </p>
    </div>
  </section>
</template>

<style scoped lang="scss">
.equipment-set {
  grid-column: 1 / -1;
  display: grid;
  gap: var(--space-1);
  padding-block: var(--space-2);
  border-top: var(--pixel) solid var(--color-border-subtle);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-tight);
  overflow-wrap: anywhere;

  h4,
  strong,
  li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-1);
  }
  h4 {
    color: var(--color-text-highlight);
  }
  span {
    flex-shrink: 0;
  }
  .active {
    color: var(--color-success);
  }
  .owned,
  .active p {
    color: var(--color-text-primary);
  }
  ul {
    display: grid;
    gap: 0;
    list-style: none;
    padding: 0;
  }
  h4,
  p,
  ul {
    margin: 0;
  }
  &:last-child {
    padding-bottom: 0;
  }
}
</style>
