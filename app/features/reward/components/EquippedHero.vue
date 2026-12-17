<script setup lang="ts">
/**
 * The hero as its bag dresses it: the weapon, shield and outfit it has equipped, and a
 * glint in the colour of each ring or amulet, too small to be drawn.
 */
import { computed } from "vue";
import HeroSprite from "~/features/player/components/HeroSprite.vue";
import type { HeroAppearance } from "~/features/player/appearance";
import type { HeroClassCode } from "~/features/player/types";
import { rarityTone } from "../inventoryRules";
import { heroGear, isJewel } from "../itemLooks";
import type { InventoryItem } from "../types";

const props = withDefaults(
  defineProps<{
    classCode?: HeroClassCode | null;
    appearance?: Partial<HeroAppearance> | null;
    equipped: readonly InventoryItem[];
    scale?: number;
    label?: string;
  }>(),
  { classCode: null, appearance: null, scale: 5, label: "" },
);

const gear = computed(() => heroGear(props.equipped));
const jewels = computed(() => props.equipped.filter(isJewel));
</script>

<template>
  <div class="equipped-hero">
    <HeroSprite
      :class-code="classCode"
      :appearance="appearance"
      :gear="gear"
      :scale="scale"
      animated
      :label="label"
    />
    <span
      v-for="(jewel, index) in jewels"
      :key="jewel.id"
      class="equipped-hero__glint"
      :style="`--glint:var(--color-rarity-${rarityTone(jewel.rarity)});--index:${index};--scale:${scale}px`"
      aria-hidden="true"
    />
    <slot />
  </div>
</template>

<style scoped lang="scss">
.equipped-hero {
  position: relative;

  // A four-pointed glint: at the neck, then at the hand.
  &__glint {
    position: absolute;
    inset-block-end: calc((13 - 4 * var(--index)) * var(--scale));
    inset-inline-start: calc(50% + (-1 + 6 * var(--index)) * var(--scale));
    inline-size: calc(3 * var(--scale));
    block-size: calc(3 * var(--scale));
    background:
      linear-gradient(var(--glint) 0 0) 50% / 100% 33.4% no-repeat,
      linear-gradient(var(--glint) 0 0) 50% / 33.4% 100% no-repeat;

    @include bp.motion-safe {
      animation: equipped-hero-glint 2.4s calc(var(--index) * 0.9s) steps(6) infinite;
    }
  }

  :slotted(*) {
    pointer-events: none;
  }
}

@keyframes equipped-hero-glint {
  0%,
  60%,
  100% {
    opacity: 0.25;
    scale: 0.6;
  }
  30% {
    opacity: 1;
    scale: 1;
  }
}
</style>
