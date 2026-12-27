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
  inset-inline-start: var(--space-2);
  display: flex;
  max-inline-size: calc(100% - 2 * var(--space-2));
  align-items: center;
  gap: var(--space-1);
  padding-inline: var(--space-2) var(--space-1);
  background: var(--color-surface-sunken);
  box-shadow: var(--frame-subtle);

  h2 {
    min-inline-size: 0;
    padding-block: var(--space-1);
    font-size: var(--font-size-lg);
    overflow-wrap: anywhere;
  }

  :deep(.ui-icon-button) {
    flex: none;
  }
}
</style>
