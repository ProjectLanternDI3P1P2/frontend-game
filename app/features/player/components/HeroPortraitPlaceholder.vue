<script setup lang="ts">
import type { HeroAppearance } from "../appearance";
import { heroGear, heroJewels, type EquipmentLook } from "../equipmentLook";
import type { HeroClassCode } from "../types";
import HeroJewels from "./HeroJewels.vue";
import HeroSprite from "./HeroSprite.vue";

/**
 * Framed hero portrait. Kept under its historical name so every screen picks up the sprite;
 * without an appearance it draws the default look with the class headwear.
 */
withDefaults(
  defineProps<{
    classCode: HeroClassCode;
    appearance?: Partial<HeroAppearance> | null;
    label?: string;
    equipment?: readonly EquipmentLook[];
  }>(),
  { appearance: null, equipment: undefined, label: "Hero portrait" },
);
</script>

<template>
  <span class="hero-portrait" :class="`hero-portrait--${classCode}`">
    <HeroSprite
      :class-code="classCode"
      :appearance="appearance"
      :gear="heroGear(equipment)"
    />
    <HeroJewels :tones="heroJewels(equipment)" cropped />
    <span class="visually-hidden">{{ label }}</span>
  </span>
</template>

<style scoped lang="scss">
.hero-portrait {
  display: grid;
  position: relative;
  width: 3.25rem;
  height: 3.25rem;
  place-items: center;
  background: var(--color-surface-sunken);
}
</style>
