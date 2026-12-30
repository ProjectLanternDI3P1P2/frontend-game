<script setup lang="ts">
defineProps<{
  fullBleed?: boolean;
  holdContent?: boolean;
  scrollContent?: boolean;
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
  </div>
</template>

<style scoped lang="scss">
.site-shell {
  display: grid;
  block-size: 100%;
  grid-template-rows: auto minmax(0, 1fr);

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
}
</style>
