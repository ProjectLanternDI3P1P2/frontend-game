<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import UiModal, { ModalSize } from "~/shared/ui/UiModal.vue";
import HeroSheetView from "./HeroSheetView.vue";

defineProps<{ heroId: string; heroName: string; lobbyId?: string }>();
defineEmits<{ close: [] }>();

const content = useTemplateRef<HTMLElement>("content");
useDialogFocus(content);
</script>

<template>
  <UiModal
    :model-value="true"
    :label="`${heroName}’s hero sheet`"
    :size="ModalSize.LG"
    dialog-class="hero-sheet-modal__dialog"
    @close="$emit('close')"
  >
    <template #header><h2 class="hero-sheet-modal__title">Hero sheet</h2></template>
    <div ref="content">
      <HeroSheetView player-id="me" :hero-id="heroId" :lobby-id="lobbyId" read-only />
    </div>
  </UiModal>
</template>

<style scoped lang="scss">
:global(.hero-sheet-modal__dialog) {
  --ui-modal-width: 42rem;
}

.hero-sheet-modal__title {
  font-size: var(--font-size-xl);
}
</style>
