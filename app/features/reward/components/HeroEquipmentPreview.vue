<script setup lang="ts">
import { computed } from "vue";
import { useHeroInventory } from "../composables/useHeroInventory";
import { slotLabel, statLabel } from "../inventoryRules";
import { InventoryLoadStatus } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{ heroId: string }>();
const { inventory, status, errorMessage, retry } = useHeroInventory(() => props.heroId);
const equipped = computed(
  () => inventory.value?.items.filter((item) => item.isEquipped) ?? [],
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
        <strong>{{ item.name }}</strong>
        <span>{{
          item.equippedSlots?.map((slot) => slotLabel(slot.name)).join(" + ")
        }}</span>
        <small v-if="item.stats?.length">{{
          item.stats.map(statLabel).join(" · ")
        }}</small>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.equipment-preview {
  margin-block: var(--space-3);
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    display: grid;
    gap: var(--space-1);
    padding-block: var(--space-2);
    border-bottom: 1px solid var(--color-border-subtle);
  }
  span {
    color: var(--color-text-muted);
  }
  small {
    color: var(--color-text-highlight);
  }
}
</style>
