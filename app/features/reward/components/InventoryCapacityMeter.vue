<script setup lang="ts">
/** US-INV-09 — Used and available capacity, as returned by the Reward service. */
import { capacityTone, isFull } from "../inventoryRules";
import type { InventoryCapacity } from "../types";
import UiProgressBar from "~/shared/ui/UiProgressBar.vue";

defineProps<{ capacity: InventoryCapacity }>();
</script>

<template>
  <section class="inventory-capacity" aria-label="Inventory capacity">
    <div class="inventory-capacity__meter">
      <UiProgressBar
        :value="capacity.items.used"
        :max="capacity.items.limit"
        :tone="capacityTone(capacity.items)"
        :label="`Items ${capacity.items.used} / ${capacity.items.limit}`"
        show-value
      />
      <p v-if="isFull(capacity.items)" class="inventory-capacity__full" role="status">
        Item slots are full: remove an item before picking up new equipment.
      </p>
    </div>
    <div class="inventory-capacity__meter">
      <UiProgressBar
        :value="capacity.potions.used"
        :max="capacity.potions.limit"
        :tone="capacityTone(capacity.potions)"
        :label="`Potions ${capacity.potions.used} / ${capacity.potions.limit}`"
        show-value
      />
      <p v-if="isFull(capacity.potions)" class="inventory-capacity__full" role="status">
        Potion slots are full: use or remove a potion to make room.
      </p>
    </div>
  </section>
</template>

<style scoped lang="scss">
.inventory-capacity {
  display: grid;
  gap: var(--space-4);

  @include bp.from("md") {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  &__meter {
    display: grid;
    gap: var(--space-2);
  }

  &__full {
    margin: 0;
    color: var(--color-danger);
    font-size: var(--font-size-sm);
  }
}
</style>
