<script setup lang="ts">
export interface TopNavigationItem {
  label: string;
  to: string;
  /** Leads out of this application: the router must leave the address alone. */
  external?: boolean;
}

defineProps<{
  brand: string;
  brandTo: string;
  items: readonly TopNavigationItem[];
}>();
</script>

<template>
  <header class="top-navigation">
    <div class="layout-container top-navigation__content">
      <NuxtLink class="top-navigation__brand" :to="brandTo">
        <span class="top-navigation__torch" aria-hidden="true" />
        {{ brand }}
      </NuxtLink>
      <nav
        v-if="items.length"
        class="top-navigation__links"
        aria-label="Main navigation"
      >
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :external="item.external"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>
      <div v-if="$slots.actions" class="top-navigation__actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped lang="scss">
.top-navigation {
  position: sticky;
  z-index: var(--z-sticky);
  inset-block-start: 0;
  border-block-end: var(--pixel) solid var(--color-border-subtle);
  background: var(--color-surface-base);

  &__content {
    display: flex;
    flex-wrap: wrap;
    min-height: 4rem;
    align-items: center;
    gap: var(--space-2) var(--space-6);
    padding-block: var(--space-2);
  }

  &__brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-text-primary);
    font-family: var(--font-family-brand);
    font-size: 1.875rem;
    line-height: 1;
    text-decoration: none;

    &:hover {
      color: var(--color-text-highlight);
    }
  }

  // The wall torch of the dungeon, two screen pixels for one of the art.
  &__torch {
    inline-size: 24px;
    block-size: 48px;
    margin-block: -6px;
    background: url("~/assets/dongeon/objects.png") -276px -132px / 640px 960px;
    image-rendering: pixelated;

    @include bp.motion-safe {
      animation: top-navigation-torch 0.7s steps(5) infinite;
    }
  }

  &__links {
    display: flex;
    align-items: center;
    gap: var(--space-5);

    a {
      display: inline-flex;
      min-height: 2.75rem;
      align-items: center;
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      text-decoration: none;
    }

    a:hover,
    a.router-link-active {
      color: var(--color-text-highlight);
    }

    a.router-link-active {
      text-decoration: underline;
      text-decoration-thickness: var(--pixel);
      text-underline-offset: 0.4em;
    }
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-inline-start: auto;
  }
}

@keyframes top-navigation-torch {
  to {
    background-position-x: -596px;
  }
}

@media (max-width: 48rem) {
  .top-navigation {
    &__content {
      gap: var(--space-1) var(--space-4);
    }

    &__brand {
      font-size: 1.625rem;
    }

    &__links {
      order: 1;
      width: 100%;
      justify-content: space-between;
      gap: var(--space-2);
    }
  }
}
</style>
