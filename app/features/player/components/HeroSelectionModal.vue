<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from "vue";
import { ModalSize } from "~/shared/ui/UiModal.vue";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { useDialogFocus } from "~/shared/composables/useDialogFocus";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import HeroPortraitPlaceholder from "./HeroPortraitPlaceholder.vue";
import NewGamePlusBadge from "./NewGamePlusBadge.vue";
import type { HeroSummary } from "../types";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    heroes: HeroSummary[];
    selectedHeroId: string | null;
    busy?: boolean;
    suspended?: boolean;
  }>(),
  { busy: false, suspended: false },
);

const equipped = useHeroEquipment(() =>
  props.modelValue ? props.heroes.map(({ id }) => id) : [],
);
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  select: [hero: HeroSummary];
  "view-sheet": [hero: HeroSummary, event: MouseEvent];
}>();

const list = useTemplateRef<HTMLElement>("list");
useDialogFocus(computed(() => (props.suspended ? null : list.value)));
watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    await nextTick();
    list.value?.closest("dialog")?.focus();
  },
);

function choose(hero: HeroSummary): void {
  if (props.busy || hero.isEngagedInActiveSession) return;
  emit("select", hero);
}
</script>

<template>
  <UiModal
    :model-value="modelValue"
    title="Change hero"
    :size="ModalSize.MD"
    :scroll-body="false"
    :suspended="suspended"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <p class="hero-selection-modal__intro">
      Choose the hero you want to play. Your selection is applied as soon as you click a
      hero.
    </p>
    <ul ref="list" class="hero-selection-modal__list" aria-label="Available heroes">
      <li
        v-for="hero in heroes"
        :key="hero.id"
        class="hero-selection-modal__row"
        :class="{ 'hero-selection-modal__row--selected': hero.id === selectedHeroId }"
      >
        <button
          class="hero-selection-modal__hero"
          type="button"
          :disabled="busy || hero.isEngagedInActiveSession"
          :aria-pressed="hero.id === selectedHeroId"
          @click="choose(hero)"
        >
          <HeroPortraitPlaceholder
            :class-code="hero.classCode"
            :appearance="hero.appearance"
            :equipment="equipped[hero.id]"
            aria-hidden="true"
          />
          <span>
            <strong>{{ hero.name }}</strong>
            <small
              >{{ hero.classCode }}, level {{ hero.level }}
              <NewGamePlusBadge :dungeon-level="hero.dungeonLevel"
            /></small>
          </span>
          <em v-if="hero.id === selectedHeroId">Current</em>
          <em v-else-if="hero.isEngagedInActiveSession">In session</em>
        </button>
        <UiButton
          class="hero-selection-modal__sheet"
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          :disabled="busy"
          :aria-label="`View sheet for ${hero.name}`"
          aria-haspopup="dialog"
          @click="$emit('view-sheet', hero, $event)"
          >View sheet</UiButton
        >
      </li>
    </ul>
  </UiModal>
</template>

<style scoped lang="scss">
.hero-selection-modal__intro {
  flex: none;
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.hero-selection-modal__list {
  display: grid;
  min-height: 0;
  flex: 1;
  align-content: start;
  gap: var(--space-4);
  margin: 0;
  overflow-y: auto;
  padding: var(--pixel) var(--space-3) var(--pixel) var(--pixel);
  list-style: none;
}
.hero-selection-modal__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-2);
  background: var(--color-surface-overlay);
}
.hero-selection-modal__row--selected {
  box-shadow: var(--frame-accent);
}
.hero-selection-modal__sheet {
  justify-self: end;
}
@media (max-width: 29rem) {
  .hero-selection-modal__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.hero-selection-modal__hero {
  display: flex;
  align-items: center;
  width: 100%;
  gap: var(--space-3);
  border: 0;
  padding: var(--space-1);
  background: transparent;
  color: var(--color-text-primary);
  text-align: left;
  cursor: pointer;
}
.hero-selection-modal__hero:hover:not(:disabled) {
  box-shadow: var(--frame-accent);
}
.hero-selection-modal__hero:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.hero-selection-modal__hero :deep(.hero-portrait) {
  width: 3.5rem;
  height: 3.5rem;
}
.hero-selection-modal__hero > span {
  display: grid;
  min-width: 0;
  gap: var(--space-1);
}
.hero-selection-modal__hero strong {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.hero-selection-modal__hero small {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  text-transform: capitalize;
}
.hero-selection-modal__hero em {
  margin-left: auto;
  color: var(--color-text-highlight);
  font-family: var(--font-family-display);
  font-style: normal;
}
</style>
