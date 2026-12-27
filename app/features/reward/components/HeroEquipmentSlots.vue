<script setup lang="ts">
import type { EquipmentSlot } from "../equipmentSlots";
import type { InventoryItem } from "../types";
import ItemSlot from "./ItemSlot.vue";

defineProps<{
  slots: readonly EquipmentSlot[];
  selectedId?: string;
  pendingItemId?: string | null;
  readOnly?: boolean;
  targetSlots?: readonly string[];
}>();

const emit = defineEmits<{
  select: [item: InventoryItem, event: MouseEvent];
  act: [item: InventoryItem];
  choose: [slotKey: string];
}>();
</script>

<template>
  <ul class="hero-equipment-slots" aria-label="Equipment slots">
    <li v-for="slot in slots" :key="slot.key">
      <button
        v-if="targetSlots?.includes(slot.key)"
        type="button"
        class="hero-equipment-slots__target"
        :aria-label="`Equip in ${slot.label}: ${slot.item?.name ?? 'empty'}`"
        :data-equipment-slot="slot.key"
        @click="emit('choose', slot.key)"
      >
        <ItemSlot :item="slot.item" :ghost="slot.ghost" read-only />
      </button>
      <ItemSlot
        v-else
        :item="slot.item"
        :ghost="slot.ghost"
        :selected="slot.item?.id === selectedId"
        :busy="slot.item?.id === pendingItemId"
        :read-only="readOnly || Boolean(targetSlots)"
        @select="slot.item && emit('select', slot.item, $event)"
        @act="slot.item && emit('act', slot.item)"
      />
      <span class="hero-equipment-slots__label" :title="slot.label">
        {{ slot.label }}<span v-if="!slot.item" class="visually-hidden">: empty</span>
      </span>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.hero-equipment-slots {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: var(--space-1);
  }

  &__target {
    inline-size: 100%;
    border: 0;
    padding: 0;
    background: transparent;
    box-shadow: var(--frame-accent);
    cursor: pointer;

    &:hover,
    &:focus-visible {
      outline: var(--pixel) solid var(--color-accent);
      outline-offset: var(--pixel);
    }
  }

  &__label {
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    line-height: 1.2;
    text-align: center;
  }
}
</style>
