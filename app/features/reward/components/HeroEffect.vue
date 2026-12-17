<script setup lang="ts">
/**
 * What happens on the hero when a consumable is drunk or a piece is put on: one burst,
 * then nothing. Give it a new `key` to play it again. Decorative, the outcome is also
 * written; under `prefers-reduced-motion` the colour shows for a moment, without movement.
 */
import type { ConsumableEffect } from "../itemLooks";

defineProps<{ kind: ConsumableEffect | "equip" }>();

/** Pixel drawings on an 8 x 8 grid. */
const PLUS = "M3 1h2v2h2v2H5v2H3V5H1V3h2z";
const CHEVRON = "M3 1h2v1h1v1h1v1h1v2H7V5H6V4H5V3H3v1H2v1H1v1H0V4h1V3h1V2h1z";
const STAR = "M3 0h2v3h3v2H5v3H3V5H0V3h3z";
const DROP = "M3 0h2v2h1v2h1v3H6v1H2V7H1V4h1V2h1z";
const SHAPES = {
  health: PLUS,
  mana: DROP,
  regeneration: PLUS,
  strength: CHEVRON,
  protection: STAR,
  mystery: STAR,
  equip: STAR,
};
/** Spread by hand, as percentages of the width: no two bursts need to differ. */
const PARTICLES = [8, 78, 30, 60, 46, 92, 18, 70, 38, 86, 2, 54];
</script>

<template>
  <span :class="['hero-effect', `hero-effect--${kind}`]" aria-hidden="true">
    <span class="hero-effect__aura" />
    <span v-if="kind === 'protection'" class="hero-effect__dome" />
    <svg
      v-for="(left, index) in PARTICLES"
      :key="index"
      class="hero-effect__particle"
      viewBox="0 0 8 8"
      shape-rendering="crispEdges"
      :style="`--left:${left}%;--delay:${index * 70}ms;--size:${index % 3 ? 16 : 24}px;--from:${(index * 37) % 50}%`"
    >
      <path :d="SHAPES[kind]" fill="currentColor" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
.hero-effect {
  position: absolute;
  z-index: var(--z-content);
  inset: 0;
  color: var(--hero-effect-color);
  pointer-events: none;

  &--health {
    --hero-effect-color: var(--color-health);
  }
  &--mana {
    --hero-effect-color: var(--color-mana);
  }
  &--regeneration {
    --hero-effect-color: var(--color-success);
  }
  &--strength {
    --hero-effect-color: var(--color-accent);
  }
  &--protection,
  &--equip {
    --hero-effect-color: var(--color-text-highlight);
  }
  &--mystery {
    --hero-effect-color: var(--color-arcane);
  }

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
    animation: hero-effect-aura 1400ms steps(7) both;
  }

  &--equip &__aura {
    animation-duration: 600ms;
  }

  // A shell of light that closes around the hero, then bursts.
  &__dome {
    position: absolute;
    inset: -4% -8%;
    border: calc(2 * var(--pixel)) solid currentcolor;
    border-radius: 50% 50% 12% 12%;
    animation: hero-effect-dome 1500ms steps(8) both;
  }

  &__particle {
    position: absolute;
    inset-block-end: var(--from);
    inset-inline-start: var(--left);
    inline-size: var(--size);
    block-size: var(--size);
    opacity: 0;
    animation: hero-effect-rise 1100ms var(--delay) steps(9) both;
  }

  // Mana falls on the hero; what protects or is put on twinkles in place.
  &--mana &__particle {
    animation-name: hero-effect-fall;
  }

  &--protection &__particle,
  &--mystery &__particle,
  &--equip &__particle {
    inset-block-end: calc(var(--from) * 1.7);
    animation-name: hero-effect-twinkle;
    animation-duration: 600ms;
  }

  &--equip &__particle {
    animation-delay: calc(var(--delay) * 0.4);
  }

  @media (prefers-reduced-motion: reduce) {
    &__particle,
    &__dome {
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

@keyframes hero-effect-rise {
  0% {
    opacity: 0;
    translate: 0 0;
  }
  20% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    translate: 0 -7rem;
  }
}

@keyframes hero-effect-fall {
  0% {
    opacity: 0;
    translate: 0 -9rem;
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    translate: 0 0;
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

@keyframes hero-effect-dome {
  0% {
    opacity: 0;
    scale: 1.35;
  }
  35%,
  75% {
    opacity: 0.9;
    scale: 1;
  }
  100% {
    opacity: 0;
    scale: 1.15;
  }
}
</style>
