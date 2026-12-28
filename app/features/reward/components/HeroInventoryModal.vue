<script setup lang="ts">
/**
 * The bag of the player's hero during a run. Keep the hero's vitals outside the
 * scrolling bag, in the header on compact screens and beneath the hero on desktop.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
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
const heroFooter = ref<HTMLElement | null>(null);
const wideInventory = ref(false);
useDialogFocus(content);

let desktop: MediaQueryList | undefined;
function updateLayout() {
  wideInventory.value = desktop?.matches ?? false;
}

onMounted(() => {
  desktop = window.matchMedia("(min-width: 48rem) and (min-height: 34rem)");
  updateLayout();
  desktop.addEventListener("change", updateLayout);
});
onBeforeUnmount(() => desktop?.removeEventListener("change", updateLayout));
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
      <div v-show="!heroFooter" class="hero-inventory-modal__header-vitals">
        <Teleport :to="heroFooter ?? 'body'" :disabled="!heroFooter">
          <div class="hero-inventory-modal__vitals">
            <p v-if="hero?.level != null" class="hero-inventory-modal__level">
              Level {{ hero.level }}
            </p>
            <slot name="gauges" />
          </div>
        </Teleport>
      </div>
    </template>
    <div ref="content" class="hero-inventory-modal">
      <HeroInventoryView
        :hero-id="heroId"
        :hero="hero"
        :drink="drink"
        :unconfirmed-drinks="unconfirmedDrinks"
        :gauges="gauges"
        @equipment-changed="emit('equipmentChanged')"
      >
        <template #hero-footer>
          <div
            v-if="wideInventory"
            ref="heroFooter"
            class="hero-inventory-modal__hero-footer"
          />
        </template>
      </HeroInventoryView>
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
  display: flex;
  flex: 1;
  min-block-size: 0;
  padding: var(--space-2);
  color: var(--color-text-primary);

  > .hero-inventory {
    flex: 1;
  }
}

.hero-inventory-modal__vitals {
  display: flex;
  align-items: center;
  gap: var(--space-3);

  :deep(.hero-gauges) {
    flex: 1;
    min-inline-size: 0;
  }
}

.hero-inventory-modal__level {
  font-family: var(--font-family-display);
  font-size: var(--font-size-sm);
  white-space: nowrap;
}

.hero-inventory-modal__hero-footer {
  padding: var(--space-3);
  background: var(--color-surface-raised);
  box-shadow: var(--frame-strong);

  .hero-inventory-modal__vitals {
    display: grid;
  }

  .hero-inventory-modal__level {
    font-size: var(--font-size-lg);
  }
}

// On a phone, keep the vitals under the title and the close button.
@media (max-width: 480px) {
  :global(.hero-inventory-dialog .ui-modal__header) {
    flex-wrap: wrap;
  }

  .hero-inventory-modal__header-vitals {
    order: 1;
    inline-size: 100%;
  }
}
</style>
