<script setup lang="ts">
/**
 * The bag of the player's hero during a run, over the dungeon. The page slots the hero's
 * gauges in the header, which does not scroll: they stay in sight while the player drinks.
 */
import { ref } from "vue";
import type { HeroSheet } from "~/features/player/types";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import UiButton, { ButtonSize } from "~/shared/ui/UiButton.vue";
import UiModal from "~/shared/ui/UiModal.vue";
import type { HeroGaugeLevels } from "../inventoryRules";
import type { DrinkPotion, InventoryItem } from "../types";
import HeroInventoryView from "./HeroInventoryView.vue";

defineProps<{
  heroId: string;
  hero: HeroSheet | null;
  drink: DrinkPotion;
  unconfirmedDrinks: InventoryItem[];
  gauges: HeroGaugeLevels | null;
}>();
const emit = defineEmits<{ close: []; equipmentChanged: [] }>();

const content = ref<HTMLElement | null>(null);
useDialogFocus(content);
</script>

<template>
  <UiModal
    :model-value="true"
    title="Inventory"
    :scroll-body="false"
    dialog-class="hero-inventory-dialog"
    @close="emit('close')"
  >
    <template #header>
      <div class="hero-inventory-modal__gauges"><slot name="gauges" /></div>
    </template>
    <div ref="content" class="hero-inventory-modal">
      <HeroInventoryView
        player-id="me"
        :hero-id="heroId"
        :hero="hero"
        :drink="drink"
        :unconfirmed-drinks="unconfirmedDrinks"
        :gauges="gauges"
        @equipment-changed="emit('equipmentChanged')"
      />
    </div>
    <template #footer>
      <UiButton :size="ButtonSize.SM" @click="emit('close')">Back to dungeon</UiButton>
    </template>
  </UiModal>
</template>

<style scoped lang="scss">
// Wide enough for the two columns of the bag.
:global(.ui-modal .ui-modal__dialog.hero-inventory-dialog) {
  width: min(100%, 72rem);
  height: min(56rem, calc(100dvh - var(--space-8)));
  max-height: none;
  padding: 0;
}

.hero-inventory-modal {
  min-block-size: 0;
  padding: var(--space-2); // The stone frames are shadows: scrolling would clip them.
  overflow-y: auto;
  color: var(--color-text-primary);
  overscroll-behavior: contain;
}

// On a phone the gauges take their own line, under the title and the close button.
@media (max-width: 480px) {
  :global(.hero-inventory-dialog .ui-modal__header) {
    flex-wrap: wrap;
  }

  .hero-inventory-modal__gauges {
    order: 1;
    inline-size: 100%;
  }
}
</style>
