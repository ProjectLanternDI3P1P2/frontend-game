<script setup lang="ts">
import type { HeroAppearance } from "../appearance";
import type { HeroClassOption } from "../types";
import HeroSprite from "./HeroSprite.vue";

defineProps<{
  heroClass: HeroClassOption;
  selected: boolean;
  appearance?: HeroAppearance | null;
}>();

defineEmits<{ select: [] }>();
</script>

<template>
  <label
    class="hero-class-selection-card"
    :class="{ 'hero-class-selection-card--selected': selected }"
  >
    <input
      class="hero-class-selection-card__input"
      type="radio"
      name="hero-class"
      :value="heroClass.code"
      :checked="selected"
      @change="$emit('select')"
    />
    <span class="hero-class-selection-card__status">{{
      selected ? "Chosen" : ""
    }}</span>
    <HeroSprite
      :class-code="heroClass.code"
      :appearance="appearance"
      :scale="3"
      :label="`${heroClass.label} portrait`"
    />
    <strong>{{ heroClass.label }}</strong>
    <span>{{ heroClass.description }}</span>
    <small v-if="heroClass.startingHealth != null"
      >Starting HP {{ heroClass.startingHealth
      }}{{ heroClass.startingMana ? ` · MP ${heroClass.startingMana}` : "" }}</small
    >
  </label>
</template>

<style scoped lang="scss">
.hero-class-selection-card {
  position: relative;
  display: grid;
  align-content: start;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--color-surface-raised);
  box-shadow: var(--frame-subtle);
  cursor: pointer;

  &:focus-within:has(:focus-visible) {
    outline: 2px solid var(--color-focus-ring);
    outline-offset: 5px;
  }

  &__input {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  &:hover {
    background: var(--color-surface-overlay);
  }

  &--selected {
    background: var(--color-surface-overlay);
    box-shadow: var(--frame-accent);
  }

  &__status {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    color: var(--color-text-highlight);
    font-family: var(--font-family-display);
  }

  strong {
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-regular);
    line-height: 1.1;
  }

  > span:not(.hero-class-selection-card__status) {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    line-height: 1.45;
  }

  small {
    margin-top: auto;
    color: var(--color-text-highlight);
    font-size: var(--font-size-sm);
  }
}

// In a column, the hero stands beside its description.
@media (max-width: 47.99rem) {
  .hero-class-selection-card {
    grid-template-columns: auto 1fr;
    column-gap: var(--space-4);

    :deep(.hero-sprite) {
      grid-row: 1 / span 3;
      width: 4rem;
      height: 5rem;
    }

    strong,
    small,
    > span:not(.hero-class-selection-card__status) {
      grid-column: 2;
    }
  }
}
</style>
