<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { usePlayerApi } from "../api/playerApi";
import type { HeroAttributes } from "../types";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";

const props = defineProps<{
  heroId: string;
  attributes: HeroAttributes;
  allocated: HeroAttributes;
  budget: number;
  locked: boolean;
}>();
const emit = defineEmits<{ saved: [] }>();
const names = ["strength", "endurance", "agility", "intelligence"] as const;
const hints = {
  strength: "Heavy weapons and penetration",
  endurance: "6 HP per point and stronger blocks",
  agility: "Light weapons, bows and speed",
  intelligence: "Spell power, healing and 3 mana per point",
};
const draft = ref({ ...props.allocated });
const busy = ref(false);
const message = ref("");
const api = usePlayerApi();
watch(
  () => props.allocated,
  (value) => {
    draft.value = { ...value };
  },
);
const left = computed(
  () => props.budget - names.reduce((sum, key) => sum + draft.value[key], 0),
);
const changed = computed(() =>
  names.some((key) => props.allocated[key] !== draft.value[key]),
);
async function save() {
  if (busy.value || props.locked || left.value < 0 || !changed.value) return;
  busy.value = true;
  try {
    await api.allocateAttributes(props.heroId, { ...draft.value });
    message.value = "Attributes saved.";
    emit("saved");
  } catch {
    message.value =
      "Could not confirm changes. Reopen this hero to check the allocation.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <details class="points">
    <summary>
      Attribute points <span>{{ left }} / {{ budget }} available</span>
    </summary>
    <p v-if="locked">Return to camp to reassign points.</p>
    <form v-else @submit.prevent="save">
      <div v-for="name in names" :key="name" class="points__row">
        <span
          >{{ name }}<small>{{ hints[name] }}</small></span
        >
        <button
          type="button"
          :aria-label="'Remove ' + name"
          :disabled="busy || draft[name] === 0"
          @click="
            draft[name]--;
            message = '';
          "
        >
          −
        </button>
        <output :aria-label="name + ' total'">{{
          attributes[name] - allocated[name] + draft[name]
        }}</output>
        <button
          type="button"
          :aria-label="'Add ' + name"
          :disabled="busy || left <= 0"
          @click="
            draft[name]++;
            message = '';
          "
        >
          +
        </button>
      </div>
      <div class="points__actions">
        <UiButton
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          :disabled="busy"
          @click="
            draft = { strength: 0, agility: 0, endurance: 0, intelligence: 0 };
            message = '';
          "
          >Reset</UiButton
        >
        <UiButton :size="ButtonSize.SM" :disabled="busy || !changed" @click="save"
          >Apply</UiButton
        >
      </div>
      <small role="status">{{ message }}</small>
    </form>
  </details>
</template>

<style scoped lang="scss">
.points {
  width: 100%;
  summary {
    cursor: pointer;
    color: var(--color-text-highlight);
  }
  summary span {
    display: inline-block;
    margin-inline-start: var(--space-2);
    padding-inline: var(--space-2);
    background: var(--color-surface-overlay);
    color: var(--color-text-primary);
    font-size: var(--font-size-sm);
    font-variant-numeric: tabular-nums;
  }
  form {
    display: grid;
    gap: var(--space-3);
    padding-block: var(--space-3);
  }
  &__row {
    display: grid;
    grid-template-columns: 1fr 2rem 2rem 2rem;
    align-items: center;
    text-align: center;
    span {
      text-align: start;
      text-transform: capitalize;
    }
    small {
      display: block;
      color: var(--color-text-muted);
      text-transform: none;
    }
    button {
      height: 2rem;
      color: var(--color-text-primary);
      background: var(--color-surface-raised);
      box-shadow: var(--frame-subtle);
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
  }
  &__actions {
    display: flex;
    justify-content: space-between;
  }
}
</style>
