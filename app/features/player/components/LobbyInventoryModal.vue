<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import type { InventoryItem } from "~/features/reward/types";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import UiModal from "~/shared/ui/UiModal.vue";
import type { HeroSummary } from "../types";
import CampHeroInventory from "./CampHeroInventory.vue";

defineProps<{ hero: HeroSummary }>();
const emit = defineEmits<{
  close: [];
  equipmentRead: [items: InventoryItem[]];
  equipmentChanged: [];
}>();

const busy = ref(false);
const content = useTemplateRef<HTMLElement>("content");
useDialogFocus(content);

function close() {
  if (!busy.value) emit("close");
}
</script>

<template>
  <UiModal
    :model-value="true"
    title="Inventory"
    :scroll-body="false"
    :show-close-button="!busy"
    :close-on-backdrop="!busy"
    :close-on-escape="!busy"
    dialog-class="lobby-inventory-dialog"
    body-class="lobby-inventory-dialog__body"
    @close="close"
  >
    <div ref="content" class="lobby-inventory">
      <CampHeroInventory
        :hero="hero"
        @busy-change="busy = $event"
        @equipment-read="(items) => items && emit('equipmentRead', items)"
        @equipment-changed="emit('equipmentChanged')"
      />
    </div>
  </UiModal>
</template>

<style scoped lang="scss">
:global(.ui-modal__dialog.lobby-inventory-dialog) {
  --ui-modal-width: 72rem;
  height: min(56rem, 100%);
  max-height: 100%;
}

:global(.lobby-inventory-dialog .lobby-inventory-dialog__body) {
  padding: clamp(var(--space-2), 2dvh, var(--space-5))
    clamp(var(--space-2), 3vw, var(--space-5));
}

.lobby-inventory {
  display: flex;
  flex: 1;
  min-block-size: 0;
  min-inline-size: 0;

  > .hero-inventory {
    flex: 1;
  }
}
</style>
