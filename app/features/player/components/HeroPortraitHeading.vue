<script setup lang="ts">
defineProps<{ name: string }>();
</script>

<template>
  <div class="hero-portrait-heading">
    <h2>{{ name }}</h2>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.hero-portrait-heading {
  position: absolute;
  z-index: var(--z-content);
  inset-block-start: var(--space-2);
  inset-inline-start: var(--space-3);
  display: flex;
  max-inline-size: calc(100% - 2 * var(--space-3));
  align-items: center;
  gap: var(--space-1);

  h2 {
    min-inline-size: 0;
    padding-block: var(--space-1);
    font-size: var(--font-size-lg);
    overflow-wrap: anywhere;
    text-shadow:
      0 1px 2px var(--color-surface-sunken),
      0 0 3px var(--color-surface-sunken);
  }

  :deep(.ui-icon-button) {
    flex: none;
  }
  :deep(.ui-icon-button:hover:not(:disabled)) {
    background-color: transparent;
    color: var(--color-text-highlight);
  }
  :deep(.ui-icon-button svg) {
    filter: drop-shadow(0 1px 1px var(--color-surface-sunken));
  }
}
</style>
