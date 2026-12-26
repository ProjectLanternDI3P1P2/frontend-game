<script setup lang="ts">
const props = defineProps<{
  playerId: string;
  heroId: string;
  name?: string;
  active: "sheet" | "inventory";
}>();

const rosterPath = computed(
  () => `/players/${encodeURIComponent(props.playerId)}/heroes`,
);
const sheetPath = computed(
  () => `${rosterPath.value}/${encodeURIComponent(props.heroId)}`,
);
</script>

<template>
  <header class="hero-workspace-header">
    <NuxtLink class="hero-workspace-header__back" :to="rosterPath"
      >← My heroes</NuxtLink
    >
    <div class="hero-workspace-header__title">
      <h1>{{ name ?? "Hero" }}</h1>
      <slot />
    </div>
    <nav class="hero-workspace-header__tabs" aria-label="Hero views">
      <NuxtLink :to="sheetPath" :aria-current="active === 'sheet' ? 'page' : undefined"
        >Hero sheet</NuxtLink
      >
      <NuxtLink
        :to="`${sheetPath}/inventory`"
        :aria-current="active === 'inventory' ? 'page' : undefined"
        >Inventory</NuxtLink
      >
    </nav>
  </header>
</template>

<style scoped lang="scss">
.hero-workspace-header {
  display: grid;
  justify-items: start;
  gap: var(--space-3);

  &__back {
    color: var(--color-text-muted);
  }

  &__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    max-width: 100%;
  }

  h1 {
    font-size: var(--font-size-2xl);
    overflow-wrap: anywhere;
  }

  &__tabs {
    display: flex;
    align-self: stretch;
    justify-self: stretch;
    flex-wrap: wrap;
    gap: var(--space-3);
    border-bottom: 1px solid var(--color-border-accent);
  }

  &__tabs a {
    padding: var(--space-2) var(--space-3);
    border-bottom: 2px solid transparent;
    color: var(--color-text-muted);
    text-decoration: none;
  }

  &__tabs a:hover,
  &__tabs a[aria-current="page"] {
    color: var(--color-text-highlight);
  }

  &__tabs a[aria-current="page"] {
    border-color: var(--color-text-highlight);
    font-weight: var(--font-weight-bold);
  }
}
</style>
