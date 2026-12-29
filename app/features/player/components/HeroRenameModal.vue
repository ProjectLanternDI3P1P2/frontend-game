<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import { ButtonType, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { ModalSize } from "~/shared/ui/UiModal.vue";
import { GatewayError } from "~/shared/utils/gateway";
import { usePlayerApi } from "../api/playerApi";
import { HERO_NAME_RULES } from "../utils/heroName";
import PlayerValidatedInput from "./PlayerValidatedInput.vue";

const props = defineProps<{
  modelValue: boolean;
  playerId: string;
  heroId: string;
  heroName: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  renamed: [name: string];
}>();

const name = ref("");
const saving = ref(false);
const error = ref("");
const form = ref<HTMLFormElement | null>(null);
useDialogFocus(form);
// Read from the rules: the field only reports its validity once edited or left.
const canSave = computed(
  () =>
    name.value.trim() !== props.heroName &&
    HERO_NAME_RULES.every((rule) => rule.isValid(name.value)),
);

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    name.value = props.heroName;
    error.value = "";
    await nextTick();
    form.value?.querySelector("input")?.focus();
  },
  { immediate: true },
);

function updateName(value: string) {
  name.value = value;
  error.value = "";
}

function close() {
  if (!saving.value) emit("update:modelValue", false);
}

async function save() {
  if (!canSave.value || saving.value) return;

  const newName = name.value.trim();
  saving.value = true;
  error.value = "";
  try {
    await usePlayerApi().renameHero(props.playerId, props.heroId, newName);
    emit("update:modelValue", false);
    emit("renamed", newName);
  } catch (cause) {
    // Renaming is idempotent, so retrying after an uncertain outcome is safe.
    error.value =
      cause instanceof GatewayError && !cause.isOutcomeUncertain
        ? cause.message
        : "Unable to confirm the new name. Please try again.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <UiModal
    :model-value="modelValue"
    :title="'Rename ' + heroName"
    :size="ModalSize.MD"
    :show-close-button="false"
    :close-on-backdrop="!saving"
    :close-on-escape="!saving"
    @update:model-value="close"
  >
    <form ref="form" class="hero-rename" @submit.prevent="save">
      <PlayerValidatedInput
        id="hero-rename-name"
        :model-value="name"
        label="Hero name"
        :rules="HERO_NAME_RULES"
        hint="3 to 24 letters, spaces and hyphens allowed."
        :server-error="error"
        :max-length="24"
        required
        @update:model-value="updateName"
      />

      <footer class="hero-rename__actions">
        <UiButton :variant="ButtonVariant.GHOST" :disabled="saving" @click="close"
          >Cancel</UiButton
        >
        <UiButton :type="ButtonType.SUBMIT" :disabled="!canSave" :busy="saving">{{
          saving ? "Saving…" : "Save"
        }}</UiButton>
      </footer>
    </form>
  </UiModal>
</template>

<style scoped lang="scss">
.hero-rename {
  display: grid;
  gap: var(--space-5);

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-3);
  }
}
</style>
