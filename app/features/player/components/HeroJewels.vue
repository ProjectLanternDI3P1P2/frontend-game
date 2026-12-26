<script setup lang="ts">
import type { JewelTone } from "../equipmentLook";

defineProps<{ tones?: readonly JewelTone[]; cropped?: boolean }>();
</script>

<template>
  <span
    v-if="tones?.length"
    class="hero-jewels"
    :class="{ 'hero-jewels--cropped': cropped }"
    aria-hidden="true"
  >
    <span
      v-for="(tone, index) in tones"
      :key="index"
      class="hero-jewels__glint"
      :style="{ '--glint': `var(--color-rarity-${tone})`, '--index': index }"
    />
  </span>
</template>

<style scoped lang="scss">
.hero-jewels {
  --offset: 9%;
  --step: 6%;
  --top: 51%;

  position: absolute;
  z-index: 6;
  inset: 0;
  pointer-events: none;

  &--cropped {
    --offset: 12%;
    --step: 8%;
    --top: 62.5%;
  }

  &__glint {
    position: absolute;
    inset-block-start: calc(var(--top) + var(--step) * var(--index));
    inset-inline-start: calc(50% - var(--offset) + var(--offset) * var(--index));
    inline-size: 5%;
    aspect-ratio: 1;
    background:
      linear-gradient(var(--glint) 0 0) 50% / 100% 33.4% no-repeat,
      linear-gradient(var(--glint) 0 0) 50% / 33.4% 100% no-repeat;

    @include bp.motion-safe {
      animation: hero-glint 2.4s calc(var(--index) * 0.9s) steps(6) infinite;
    }
  }
}

@keyframes hero-glint {
  0%,
  60%,
  100% {
    opacity: 0.3;
    scale: 0.6;
  }
  30% {
    opacity: 1;
    scale: 1;
  }
}
</style>
