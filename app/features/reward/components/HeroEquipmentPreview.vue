<script setup lang="ts">
import { computed, watch } from "vue";
import { useHeroInventory } from "../composables/useHeroInventory";
import { rarityTone, slotLabel, statLabel } from "../inventoryRules";
import { itemIcon } from "../itemLooks";
import ItemIcon from "./ItemIcon.vue";
import { InventoryLoadStatus, type InventoryItem } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{ heroId: string }>();
const emit = defineEmits<{
  /** What the hero wears, each time it is read. */
  equipped: [items: InventoryItem[] | undefined];
}>();
const { inventory, status, errorMessage, retry } = useHeroInventory(() => props.heroId);
const equipped = computed(
  () => inventory.value?.items.filter((item) => item.isEquipped) ?? [],
);
watch([status, equipped], ([state, items]) =>
  emit(
    "equipped",
    state === InventoryLoadStatus.READY || state === InventoryLoadStatus.EMPTY
      ? items
      : undefined,
  ),
);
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
    <p v-else-if="!equipped.length">No equipment worn.</p>
    <ul v-else aria-label="Equipped items">
      <li v-for="item in equipped" :key="item.id">
        <ItemIcon :icon="itemIcon(item)" />
        <div>
          <strong :style="`color:var(--color-rarity-${rarityTone(item.rarity)})`">{{
            item.name
          }}</strong>
          <span>
            {{ item.equippedSlots?.map((slot) => slotLabel(slot.name)).join(" + ") }}
            <em v-if="item.stats?.length">{{
              item.stats.map(statLabel).join(", ")
            }}</em>
          </span>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.equipment-preview {
  width: 100%;

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    gap: var(--space-3) var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  li > div {
    display: grid;
    min-width: 0;
  }

  .item-icon {
    background-color: var(--color-surface-overlay);
  }

  strong {
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    font-weight: var(--font-weight-regular);
    line-height: 1.1;
    overflow-wrap: anywhere;
  }

  span {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  em {
    margin-inline-start: var(--space-2);
    color: var(--color-success);
    font-style: normal;
  }
}
</style>
