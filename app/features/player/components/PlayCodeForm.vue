<script setup lang="ts">
import { computed } from "vue";
import { formatSeed, missingSeedCharacters, seedError } from "~/features/dungeon/seed";
import { ButtonType } from "~/shared/ui/UiButton.vue";

defineProps<{ kind: "join" | "replay"; enabled: boolean; busy: boolean }>();
defineEmits<{ submit: [] }>();
const invite = defineModel<string>("invite", { required: true });
const seed = defineModel<string>("seed", { required: true });
const replayMode = defineModel<"solo" | "party">("replayMode", { required: true });
const invalidSeed = computed(() => seedError(seed.value));
const charactersMissing = computed(() => missingSeedCharacters(seed.value));
const validSeed = computed(() => !invalidSeed.value && charactersMissing.value === 0);

function updateSeed(event: Event) {
  const field = event.target as HTMLInputElement;
  field.value = seed.value = formatSeed(field.value);
}
</script>

<template>
  <form class="play-code" @submit.prevent="$emit('submit')">
    <template v-if="kind === 'join'">
      <label for="invite-code">Lobby code</label>
      <input
        id="invite-code"
        v-model="invite"
        required
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
      />
      <UiButton
        :type="ButtonType.SUBMIT"
        :busy="busy"
        :disabled="!enabled || !invite.trim()"
        >Join lobby</UiButton
      >
    </template>
    <template v-else>
      <label for="dungeon-seed">Dungeon code</label>
      <input
        id="dungeon-seed"
        :value="seed"
        required
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        placeholder="0KX4-M2T9-QZ7PA"
        :aria-invalid="Boolean(invalidSeed)"
        :aria-describedby="seed ? 'dungeon-seed-hint' : undefined"
        @input="updateSeed"
      />
      <p
        v-if="seed"
        id="dungeon-seed-hint"
        :class="{ 'play-code__error': invalidSeed }"
      >
        {{
          invalidSeed ??
          (validSeed
            ? "Ready to replay."
            : `${charactersMissing} more character${charactersMissing === 1 ? "" : "s"}.`)
        }}
      </p>
      <fieldset :disabled="busy">
        <legend>Play mode</legend>
        <label
          ><input v-model="replayMode" type="radio" name="replay-mode" value="solo" />
          Solo</label
        >
        <label
          ><input v-model="replayMode" type="radio" name="replay-mode" value="party" />
          Multiplayer</label
        >
      </fieldset>
      <UiButton
        :type="ButtonType.SUBMIT"
        :busy="busy"
        :disabled="!enabled || !validSeed"
        data-cy="replay-dungeon"
      >
        {{ replayMode === "party" ? "Create replay lobby" : "Replay solo" }}
      </UiButton>
    </template>
  </form>
</template>

<style scoped lang="scss">
.play-code {
  display: grid;
  justify-items: start;
  gap: var(--space-2);
  width: min(100%, 28rem);

  > input {
    width: 100%;
    min-width: 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border-accent);
    background: var(--color-surface-base);
    color: var(--color-text-primary);
    font: inherit;
  }

  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
  fieldset label {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  &__error {
    color: var(--color-danger);
  }
}
</style>
