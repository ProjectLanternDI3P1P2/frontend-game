<script lang="ts">
export enum PanelVariant {
  RAISED = "raised",
  OUTLINED = "outlined",
  INSET = "inset",
}

export enum PanelPadding {
  NONE = "none",
  COMPACT = "compact",
  REGULAR = "regular",
}

export enum PanelHeadingLevel {
  TWO = 2,
  THREE = 3,
  FOUR = 4,
}
</script>

<script setup lang="ts">
/** ADR-FE-010 — Surface wrapper. Presentational only. */
defineProps<{
  title?: string;
  /** Heading level, so each page keeps a correct outline (ADR-FE-015). */
  headingLevel?: PanelHeadingLevel;
  variant?: PanelVariant;
  padding?: PanelPadding;
}>();
</script>

<template>
  <section
    class="ui-panel"
    :class="[
      'ui-panel--' + (variant ?? PanelVariant.RAISED),
      'ui-panel--padding-' + (padding ?? PanelPadding.REGULAR),
    ]"
  >
    <header v-if="title || $slots.header || $slots.actions" class="ui-panel__header">
      <component
        :is="`h${headingLevel ?? PanelHeadingLevel.TWO}`"
        class="ui-panel__title"
      >
        <slot name="header">{{ title }}</slot>
      </component>
      <div class="ui-panel__actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="ui-panel__body">
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.ui-panel {
  background-color: var(--color-surface-raised);
  box-shadow: var(--frame-subtle);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-5) 0;
  }

  &__title {
    margin: 0;
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
  }

  &__body {
    padding: var(--space-5);
  }

  &--outlined {
    background-color: transparent;
  }

  &--inset {
    background-color: var(--color-surface-sunken);
    box-shadow: none;
  }

  &--padding-none &__body {
    padding: var(--space-0);
  }

  &--padding-compact &__body {
    padding: var(--space-3);
  }
}
</style>
