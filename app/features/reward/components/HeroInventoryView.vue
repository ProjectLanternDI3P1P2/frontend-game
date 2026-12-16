<script setup lang="ts">
/**
 * Hero inventory screen (US-INV-01, 05, 06, 07, 08, 09).
 * Data and actions come through `useHeroInventory`, which goes through `api/`.
 */
import { computed } from "vue";
import { useHeroInventory } from "../composables/useHeroInventory";
import { InventoryLoadStatus, type InventoryItem } from "../types";
import InventoryCapacityMeter from "./InventoryCapacityMeter.vue";
import InventoryItemRow from "./InventoryItemRow.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiNotice from "~/shared/ui/UiNotice.vue";
import { ButtonVariant, NoticeTone } from "~/shared/ui/ui.types";

const props = defineProps<{ playerId: string; heroId: string }>();

const {
  status,
  stale,
  inventory,
  errorMessage,
  pendingItemId,
  feedback,
  retry,
  equip,
  unequip,
  remove,
  consume,
  dismissFeedback,
} = useHeroInventory(() => props.heroId);

const heroPath = computed(
  () =>
    `/players/${encodeURIComponent(props.playerId)}/heroes/${encodeURIComponent(props.heroId)}`,
);

const items = computed(() => inventory.value?.items ?? []);
const consumables = computed(() => inventory.value?.consumables ?? []);
const allItems = computed<InventoryItem[]>(() => [
  ...items.value,
  ...consumables.value,
]);
const isEmpty = computed(
  () =>
    status.value === InventoryLoadStatus.EMPTY ||
    (status.value === InventoryLoadStatus.READY && allItems.value.length === 0),
);

const noticeTone = computed(() => feedback.value?.tone as unknown as NoticeTone);
</script>

<template>
  <main id="main" class="hero-inventory">
    <header class="hero-inventory__header">
      <div>
        <p class="hero-inventory__eyebrow">Rewards</p>
        <h1 class="hero-inventory__title">Inventory</h1>
      </div>
      <NuxtLink class="hero-inventory__back" :to="heroPath">← Back to hero</NuxtLink>
    </header>

    <p
      v-if="status === InventoryLoadStatus.LOADING"
      class="hero-inventory__status"
      role="status"
      aria-live="polite"
    >
      Opening the bag…
    </p>

    <UiNotice
      v-else-if="status === InventoryLoadStatus.ERROR"
      :tone="NoticeTone.DANGER"
      title="The inventory could not be loaded"
    >
      <p>{{ errorMessage }}</p>
      <UiButton :variant="ButtonVariant.SECONDARY" @click="retry">Try again</UiButton>
    </UiNotice>

    <template v-else>
      <div aria-live="polite">
        <UiNotice
          v-if="feedback"
          :tone="noticeTone"
          dismissible
          @dismiss="dismissFeedback"
          >{{ feedback.message }}</UiNotice
        >
      </div>

      <UiNotice
        v-if="stale"
        :tone="NoticeTone.WARNING"
        title="Inventory could not be refreshed"
      >
        <p>These items may be out of date. Refresh before making another change.</p>
        <UiButton :variant="ButtonVariant.SECONDARY" @click="retry"
          >Refresh inventory</UiButton
        >
      </UiNotice>

      <InventoryCapacityMeter
        v-if="inventory?.capacity"
        :capacity="inventory.capacity"
      />

      <p v-if="isEmpty" class="hero-inventory__status">
        This bag is empty. Loot from chests and enemies will appear here.
      </p>

      <template v-else>
        <section class="hero-inventory__section" aria-labelledby="inventory-equipment">
          <h2 id="inventory-equipment">Equipment and items</h2>
          <p v-if="items.length === 0" class="hero-inventory__status">
            No equipment yet.
          </p>
          <ul v-else class="hero-inventory__list">
            <InventoryItemRow
              v-for="item in items"
              :key="item.id"
              :item="item"
              :is-consumable="false"
              :all-items="allItems"
              :busy="pendingItemId === item.id"
              :locked="stale || (pendingItemId !== null && pendingItemId !== item.id)"
              @equip="(slotId) => equip(item, slotId)"
              @unequip="unequip(item)"
              @remove="remove(item)"
            />
          </ul>
        </section>

        <section
          class="hero-inventory__section"
          aria-labelledby="inventory-consumables"
        >
          <h2 id="inventory-consumables">Consumables</h2>
          <p v-if="consumables.length === 0" class="hero-inventory__status">
            No potion or vial.
          </p>
          <ul v-else class="hero-inventory__list">
            <InventoryItemRow
              v-for="item in consumables"
              :key="item.id"
              :item="item"
              is-consumable
              :all-items="allItems"
              :busy="pendingItemId === item.id"
              :locked="stale || (pendingItemId !== null && pendingItemId !== item.id)"
              @consume="consume(item)"
              @remove="remove(item)"
            />
          </ul>
        </section>
      </template>
    </template>
  </main>
</template>

<style scoped lang="scss">
.hero-inventory {
  display: grid;
  gap: var(--space-5);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-3);
  }

  &__eyebrow {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  &__title {
    margin: 0;
  }

  &__status {
    margin: 0;
    color: var(--color-text-muted);
  }

  &__section {
    display: grid;
    gap: var(--space-3);

    h2 {
      margin: 0;
    }
  }

  &__list {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
