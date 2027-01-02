<script setup lang="ts">
/**
 * The bag of the player's hero during a run. Keep the hero's vitals outside the
 * scrolling bag, in the header on compact screens and beneath the hero on desktop.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import type { HeroProgress, HeroSheet } from "~/features/player/types";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import UiModal from "~/shared/ui/UiModal.vue";
import type { HeroGaugeLevels } from "../inventoryRules";
import type { DrinkPotion, InventoryItem } from "../types";
import HeroInventoryStats from "./HeroInventoryStats.vue";
import HeroInventoryView from "./HeroInventoryView.vue";

defineProps<{
  heroId: string;
  hero: HeroSheet | null;
  progress?: HeroProgress;
  drink: DrinkPotion;
  unconfirmedDrinks: InventoryItem[];
  gauges: HeroGaugeLevels | null;
}>();
const emit = defineEmits<{
  close: [];
  equipmentChanged: [];
  equipmentRead: [items: InventoryItem[]];
}>();

const content = ref<HTMLElement | null>(null);
const heroFooter = ref<HTMLElement | null>(null);
const wideInventory = ref(false);
const inventory = ref<InventoryItem[]>();
const equipped = ref<InventoryItem[]>();
const weaponBaseDamage = ref<number>();
useDialogFocus(content);

function onEquipmentRead(
  items: InventoryItem[] | undefined,
  damage: number | undefined,
  bag: InventoryItem[],
) {
  inventory.value = bag;
  equipped.value = items;
  if (items) emit("equipmentRead", items);
  weaponBaseDamage.value = damage;
}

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
    body-class="hero-inventory-dialog-body"
    @close="emit('close')"
  >
    <template #header>
      <div v-show="!heroFooter" class="hero-inventory-modal__header-vitals">
        <Teleport :to="heroFooter ?? 'body'" :disabled="!heroFooter">
          <HeroInventoryStats
            v-if="hero"
            class="hero-inventory-modal__vitals"
            :hero="hero"
            :progress="progress"
            :gauges="gauges"
            :equipped="equipped"
            :inventory="inventory"
            :weapon-base-damage="weaponBaseDamage"
            :framed="Boolean(heroFooter)"
          />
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
        @equipment-read="onEquipmentRead"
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

  // Let the teleported stats share the same flex layout as the camp.
  &__hero-footer {
    display: contents;
  }
}

@media (max-width: 480px), (max-height: 400px) {
  :global(.hero-inventory-dialog .hero-inventory-dialog-body) {
    padding-block: var(--space-2);
  }
}

// Keep the bag reachable even with every secondary stat active on a phone.
.hero-inventory-modal__header-vitals {
  min-inline-size: 0;
  max-block-size: 44dvh;
  overflow-y: auto;
}

@media (min-width: 40rem) and (max-height: 34rem) {
  .hero-inventory-modal__header-vitals {
    flex: 1;
  }

  .hero-inventory-modal__vitals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;

    :deep(.hero-gauges) {
      grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
    }
  }

  .hero-inventory-modal__vitals :deep(.hero-inventory-stats__combat) {
    grid-column: 1 / -1;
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
