<script setup lang="ts">
import { onMounted, useTemplateRef } from "vue";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { ModalSize } from "~/shared/ui/UiModal.vue";

defineProps<{ owner: boolean; closing: boolean; busy: boolean; error: string }>();
defineEmits<{ close: []; confirm: [] }>();

const details = useTemplateRef<HTMLElement>("details");
const stay = useTemplateRef<InstanceType<typeof UiButton>>("stay");
useDialogFocus(details);
onMounted(() => stay.value?.$el.focus());
</script>

<template>
  <UiModal
    :model-value="true"
    :title="closing ? 'Close this lobby?' : 'Leave this lobby?'"
    :size="ModalSize.SM"
    :show-close-button="!busy"
    :close-on-backdrop="!busy"
    :close-on-escape="!busy"
    @close="$emit('close')"
  >
    <p ref="details">
      {{
        closing
          ? "You are the last player. Leaving will close the lobby."
          : owner
            ? "The player who has been in the lobby the longest will become the owner when you leave."
            : "Your hero will leave the party. The lobby will stay open for the other players."
      }}
    </p>
    <p v-if="error" class="lobby-leave__error" role="alert">{{ error }}</p>
    <template #footer>
      <UiButton
        ref="stay"
        :size="ButtonSize.SM"
        :variant="ButtonVariant.GHOST"
        :disabled="busy"
        @click="$emit('close')"
      >
        Stay in lobby
      </UiButton>
      <UiButton
        :size="ButtonSize.SM"
        :variant="closing ? ButtonVariant.DANGER : ButtonVariant.PRIMARY"
        :busy="busy"
        @click="$emit('confirm')"
      >
        {{ closing ? "Close lobby" : "Leave lobby" }}
      </UiButton>
    </template>
  </UiModal>
</template>

<style scoped lang="scss">
.lobby-leave__error {
  margin-block-start: var(--space-3);
  color: var(--color-danger);
}
</style>
