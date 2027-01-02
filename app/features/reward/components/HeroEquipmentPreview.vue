<script setup lang="ts">
import { computed, watch } from "vue";
import { useHeroInventory } from "../composables/useHeroInventory";
import { equipmentSlots } from "../equipmentSlots";
import HeroEquipmentSlots from "./HeroEquipmentSlots.vue";
import { InventoryLoadStatus, type InventoryItem } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{ heroId?: string; providedEquipment?: InventoryItem[] }>();
const emit = defineEmits<{
  equipped: [
    items: InventoryItem[] | undefined,
    weaponBaseDamage: number | undefined,
    inventory: InventoryItem[] | undefined,
  ];
}>();
const { inventory, equipped, weaponBaseDamage, status, errorMessage, retry } =
  useHeroInventory(() => props.heroId ?? "", { immediate: Boolean(props.heroId) });
const slots = computed(() => {
  const items = (props.heroId ? equipped.value : props.providedEquipment) ?? [];
  const known = equipmentSlots(items);
  const shown = new Set(known.map(({ item }) => item?.id));
  return [
    ...known,
    ...items
      .filter(({ id }) => !shown.has(id))
      .map((item) => ({ key: `unknown-${item.id}`, label: "Slot unknown", item })),
  ];
});
watch([equipped, weaponBaseDamage], ([items, damage]) => {
  emit("equipped", items, damage, inventory.value?.items);
});
</script>

<template>
  <div class="equipment-preview" aria-live="polite">
    <p v-if="!heroId && !providedEquipment">Equipment unavailable.</p>
    <p v-else-if="heroId && status === InventoryLoadStatus.LOADING">
      Loading equipment…
    </p>
    <template v-else-if="heroId && status === InventoryLoadStatus.ERROR">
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
