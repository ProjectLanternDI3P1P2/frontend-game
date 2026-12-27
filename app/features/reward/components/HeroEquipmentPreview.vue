<script setup lang="ts">
import { computed, watch } from "vue";
import { useHeroInventory } from "../composables/useHeroInventory";
import { equipmentSlots } from "../equipmentSlots";
import HeroEquipmentSlots from "./HeroEquipmentSlots.vue";
import { InventoryLoadStatus, type InventoryItem } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{ heroId: string }>();
const emit = defineEmits<{
  equipped: [items: InventoryItem[] | undefined, weaponBaseDamage: number | undefined];
}>();
const { inventory, status, errorMessage, retry } = useHeroInventory(() => props.heroId);
const equipped = computed(
  () => inventory.value?.items.filter((item) => item.isEquipped) ?? [],
);
const slots = computed(() => {
  const known = equipmentSlots(equipped.value);
  const shown = new Set(known.map(({ item }) => item?.id));
  return [
    ...known,
    ...equipped.value
      .filter(({ id }) => !shown.has(id))
      .map((item) => ({ key: `unknown-${item.id}`, label: "Slot unknown", item })),
  ];
});
watch([status, equipped], ([state, items]) => {
  if (state === InventoryLoadStatus.READY || state === InventoryLoadStatus.EMPTY) {
    emit("equipped", items, items.length ? inventory.value?.activeWeaponBaseDamage : 0);
  } else {
    emit("equipped", undefined, undefined);
  }
});
</script>

<template>
  <div class="equipment-preview" aria-live="polite">
    <p v-if="status === InventoryLoadStatus.LOADING">Loading equipment…</p>
    <template v-else-if="status === InventoryLoadStatus.ERROR">
      <p>{{ errorMessage }}</p>
      <UiButton :size="ButtonSize.SM" :variant="ButtonVariant.SECONDARY" @click="retry"
        >Try again</UiButton
      >
    </template>
    <HeroEquipmentSlots v-else :slots="slots" read-only />
  </div>
</template>

<style scoped lang="scss">
.equipment-preview {
  inline-size: min(100%, 19.5rem);
}
</style>
