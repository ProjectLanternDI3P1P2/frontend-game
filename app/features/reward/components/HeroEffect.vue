<script setup lang="ts">
/**
 * What happens on the hero when a piece is put on: one burst, then nothing. Give it a new
 * `key` to play it again. Decorative, the outcome is also written; under
 * `prefers-reduced-motion` the colour shows for a moment, without movement.
 */

/** A pixel star on an 8 x 8 grid. */
const STAR = "M3 0h2v3h3v2H5v3H3V5H0V3h3z";
/** Spread by hand, as percentages of the width: no two bursts need to differ. */
const PARTICLES = [8, 78, 30, 60, 46, 92, 18, 70, 38, 86, 2, 54];
</script>

<template>
  <span class="hero-effect" aria-hidden="true">
    <span class="hero-effect__aura" />
    <svg
      v-for="(left, index) in PARTICLES"
      :key="index"
      class="hero-effect__particle"
      viewBox="0 0 8 8"
      shape-rendering="crispEdges"
      :style="`--left:${left}%;--delay:${index * 28}ms;--size:${index % 3 ? 16 : 24}px;--from:${(index * 37) % 50}%`"
    >
      <path :d="STAR" fill="currentColor" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
.hero-effect {
  position: absolute;
  z-index: var(--z-content);
  inset: 0;
  color: var(--color-text-highlight);
  pointer-events: none;

  // A wash of the colour over the hero, in steps like every light of the dungeon.
  &__aura {
    position: absolute;
    inset: -12% -18%;
    background: radial-gradient(
      ellipse at 50% 60%,
      color-mix(in srgb, currentcolor 42%, transparent) 30%,
      color-mix(in srgb, currentcolor 26%, transparent) 30% 48%,
      color-mix(in srgb, currentcolor 14%, transparent) 48% 66%,
      transparent 66%
    );
    opacity: 0;
    animation: hero-effect-aura 600ms steps(7) both;
  }

  // What is put on twinkles in place.
  &__particle {
    position: absolute;
    inset-block-end: calc(var(--from) * 1.7);
    inset-inline-start: var(--left);
    inline-size: var(--size);
    block-size: var(--size);
    opacity: 0;
    animation: hero-effect-twinkle 600ms var(--delay) steps(9) both;
  }

  @media (prefers-reduced-motion: reduce) {
    &__particle {
      display: none;
    }

    // The global rule shortens every animation to nothing: this one only holds a colour.
    &__aura {
      animation: hero-effect-hold 900ms steps(1) both !important;
    }
  }
}

@keyframes hero-effect-aura {
  0% {
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes hero-effect-hold {
  0% {
    opacity: 0.8;
  }
  100% {
    opacity: 0;
  }
}

@keyframes hero-effect-twinkle {
  0%,
  100% {
    opacity: 0;
    scale: 0.4;
  }
  50% {
    opacity: 1;
    scale: 1;
  }
}
</style>
