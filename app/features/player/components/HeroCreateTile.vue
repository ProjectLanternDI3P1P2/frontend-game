<script setup lang="ts">
defineProps<{
  to: string;
  availableSlots: number;
}>();
</script>

<template>
  <NuxtLink class="hero-create-tile" :to="to">
    <span class="hero-create-tile__plus" aria-hidden="true">+</span>
    <span class="hero-create-tile__label">Create a hero</span>
    <span class="hero-create-tile__slots">{{ availableSlots }} open slots</span>
  </NuxtLink>
</template>

<style scoped lang="scss">
.hero-create-tile {
  display: grid;
  min-height: 10.5rem;
  place-content: center;
  justify-items: center;
  gap: var(--space-1);
  box-shadow: var(--frame-subtle);
  color: var(--color-text-muted);
  text-align: center;
  text-decoration: none;

  &:hover {
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
    color: var(--color-text-primary);
  }

  &__plus {
    color: var(--color-accent);
    font-family: var(--font-family-display);
    font-size: var(--font-size-2xl);
    line-height: 1;
  }

  &__label {
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-size: 1.25rem;
  }

  &__slots {
    font-size: var(--font-size-sm);
  }
}
</style>
