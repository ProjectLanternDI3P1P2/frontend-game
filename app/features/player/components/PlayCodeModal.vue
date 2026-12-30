<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from "vue";
import { formatSeed, missingSeedCharacters, seedError } from "~/features/dungeon/seed";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import { ButtonSize, ButtonType, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { ModalSize } from "~/shared/ui/UiModal.vue";

defineProps<{ kind: "join" | "replay"; enabled: boolean; busy: boolean }>();
defineEmits<{ submit: []; close: [] }>();
const invite = defineModel<string>("invite", { required: true });
const seed = defineModel<string>("seed", { required: true });
const replayMode = defineModel<"solo" | "party">("replayMode", { required: true });
const invalidSeed = computed(() => seedError(seed.value) ?? "");
const charactersMissing = computed(() => missingSeedCharacters(seed.value));
const validSeed = computed(() => !invalidSeed.value && charactersMissing.value === 0);
const seedHint = computed(() => {
  if (!seed.value) return "";
  if (validSeed.value) return "Ready to replay.";
  const count = charactersMissing.value;
  return `${count} more character${count === 1 ? "" : "s"}.`;
});

const form = useTemplateRef<HTMLFormElement>("form");
useDialogFocus(form);
onMounted(() => form.value?.querySelector("input")?.focus());
</script>

<template>
  <UiModal
    :model-value="true"
    :title="kind === 'join' ? 'Join a lobby' : 'Replay a dungeon'"
    :size="ModalSize.SM"
    :show-close-button="!busy"
    :close-on-backdrop="!busy"
    :close-on-escape="!busy"
    @close="$emit('close')"
  >
    <form ref="form" class="play-code" @submit.prevent="$emit('submit')">
      <UiInput
        v-if="kind === 'join'"
        id="invite-code"
        v-model="invite"
        label="Lobby code"
        required
        autocomplete="off"
        autocapitalize="characters"
        :spellcheck="false"
        :disabled="busy"
      />
      <template v-else>
        <UiInput
          id="dungeon-seed"
          v-model="seed"
          label="Dungeon code"
          required
          autocomplete="off"
          autocapitalize="characters"
          :spellcheck="false"
          placeholder="0KX4-M2T9-QZ7PA"
          :normalize="formatSeed"
          :hint="seedHint"
          :error="invalidSeed"
          :disabled="busy"
        />
        <fieldset class="play-code__modes" :disabled="busy">
          <legend>Play mode</legend>
          <div class="play-code__options">
            <label>
              <input
                v-model="replayMode"
                class="visually-hidden"
                type="radio"
                name="replay-mode"
                value="solo"
              />
              <span>Solo</span>
            </label>
            <label>
              <input
                v-model="replayMode"
                class="visually-hidden"
                type="radio"
                name="replay-mode"
                value="party"
              />
              <span>Multiplayer</span>
            </label>
          </div>
        </fieldset>
      </template>
      <slot name="feedback" />
      <div class="play-code__actions">
        <UiButton
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          :disabled="busy"
          @click="$emit('close')"
        >
          Cancel
        </UiButton>
        <UiButton
          :size="ButtonSize.SM"
          :type="ButtonType.SUBMIT"
          :busy="busy"
          :disabled="!enabled || (kind === 'join' ? !invite.trim() : !validSeed)"
          :data-cy="kind === 'replay' ? 'replay-dungeon' : undefined"
        >
          {{
            kind === "join"
              ? "Join lobby"
              : replayMode === "party"
                ? "Create replay lobby"
                : "Replay solo"
          }}
        </UiButton>
      </div>
    </form>
  </UiModal>
</template>

<style scoped lang="scss">
.play-code {
  display: grid;
  gap: var(--space-4);

  &__modes {
    min-inline-size: 0;
    margin: 0;
    padding: 0;
    border: 0;

    legend {
      margin-block-end: var(--space-2);
      padding: 0;
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
    }
  }

  &__options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    padding: var(--pixel);

    label {
      position: relative;
    }

    span {
      display: grid;
      min-block-size: 2.75rem;
      place-items: center;
      padding: var(--space-1);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      text-align: center;
      cursor: pointer;
    }

    input:checked + span {
      background: var(--color-surface-overlay);
      box-shadow: var(--frame-accent);
      color: var(--color-text-highlight);
    }

    input:focus-visible + span {
      outline: 2px solid var(--color-text-highlight);
      outline-offset: 3px;
    }

    input:disabled + span {
      opacity: 0.55;
      cursor: not-allowed;
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
  }
}
</style>
