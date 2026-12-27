<script setup lang="ts">
defineProps<{
  fullBleed?: boolean;
  holdContent?: boolean;
  scrollContent?: boolean;
  version: string;
  commit: string;
}>();
</script>

<template>
  <div class="site-shell">
    <a class="skip-link" href="#main">Skip to main content</a>
    <slot name="navigation" />

    <main
      id="main"
      class="site-shell__main"
      :class="fullBleed ? 'site-shell__main--full-bleed' : 'layout-container'"
    >
      <div
        v-show="!holdContent"
        class="site-shell__page"
        :class="{ 'scroll-pane site-shell__page--catalogue': scrollContent }"
      >
        <slot />
      </div>
      <p
        v-if="holdContent"
        data-testid="auth-loading"
        class="site-shell__loading"
        role="status"
      >
        Checking session…
      </p>
    </main>

    <footer class="site-shell__footer">
      <div class="layout-container site-shell__credits">
        <p>Redwood Games — Project Lantern</p>
        <NuxtLink to="/demo">UI kit</NuxtLink>
        <p class="site-shell__build">Build {{ version }} ({{ commit }})</p>
      </div>
    </footer>
  </div>
</template>

<style scoped lang="scss">
.site-shell {
  display: grid;
  block-size: 100%;
  grid-template-rows: auto minmax(0, 1fr) auto;

  &__main {
    display: grid;
    min-block-size: 0;
    grid-template-rows: minmax(0, 1fr);
    padding-block: clamp(var(--space-2), 2dvh, var(--space-5));

    &--full-bleed {
      padding-block: 0;
    }
  }

  &__page {
    display: grid;
    min-inline-size: 0;
    min-block-size: 0;
    grid-template-rows: minmax(0, 1fr);

    &--catalogue {
      display: block;
      padding: var(--pixel);
    }
  }

  &__loading {
    place-self: center;
    margin: 0;
    color: var(--color-text-muted);
    text-align: center;
  }

  &__footer {
    padding-block: var(--space-1);
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    background-color: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__credits {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-5);

    a {
      display: inline-flex;
      align-items: center;
      min-block-size: 2.125rem;
    }
  }

  &__build {
    margin-inline-start: auto;
    font-family: var(--font-family-mono);
    font-size: var(--font-size-xs);
  }
}

@media (max-width: 39rem), (max-height: 38rem) {
  .site-shell__build {
    display: none;
  }
  .site-shell__credits {
    gap: 0 var(--space-3);
  }
}
</style>
