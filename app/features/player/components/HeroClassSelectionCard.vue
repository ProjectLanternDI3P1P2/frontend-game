<script setup lang="ts">
import type { HeroAppearance } from "../appearance";
import type { HeroClassOption } from "../types";
import HeroPortraitPlaceholder from "./HeroPortraitPlaceholder.vue";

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
    <HeroPortraitPlaceholder
      :class-code="heroClass.code"
      :appearance="appearance"
      :label="`${heroClass.label} portrait`"
    />
    <strong>{{ heroClass.label }}</strong>
    <span>{{ heroClass.description }}</span>
    <small>Base health · {{ heroClass.baseHealth }}</small>
  </label>
</template>

<style scoped lang="scss">
.hero-class-selection-card {
  display: grid;
  min-height: 10.5rem;
  align-content: start;
  justify-items: start;
  gap: var(--space-2);
  border: 1px solid var(--color-border-subtle);
  padding: var(--space-3);
  background: var(--color-surface-raised);
  color: var(--color-text-primary);
  text-align: left;
  position: relative;
  cursor: pointer;

  &:focus-within {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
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
    border-color: var(--color-border-strong);
    background: var(--color-surface-base);
  }

  &--selected {
    border-color: var(--color-accent);
    background: var(--color-surface-overlay);
    box-shadow: var(--shadow-gold);
  }

  &__status {
    min-height: 0.75rem;
    justify-self: end;
    color: var(--color-text-highlight);
    font-size: 0.5625rem;
    font-weight: var(--font-weight-bold);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  strong {
    font-family: var(--font-family-display);
    font-size: var(--font-size-md);
  }

  > span:not(.hero-class-selection-card__status) {
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    line-height: var(--line-height-tight);
  }

  small {
    margin-top: auto;
    color: var(--color-text-highlight);
    font-size: 0.625rem;
  }
}
</style>
