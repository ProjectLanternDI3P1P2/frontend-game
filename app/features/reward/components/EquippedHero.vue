<script setup lang="ts">
/**
 * The hero as its bag dresses it: the weapon, shield and outfit it has equipped, and a
 * glint in the colour of each ring or amulet, too small to be drawn.
 */
import { computed } from "vue";
import HeroSprite from "~/features/player/components/HeroSprite.vue";
import type { HeroAppearance } from "~/features/player/appearance";
import type { HeroClassCode } from "~/features/player/types";
import HeroJewels from "~/features/player/components/HeroJewels.vue";
import {
  heroGear,
  heroJewels,
  type EquipmentLook,
} from "~/features/player/equipmentLook";

const props = withDefaults(
  defineProps<{
    classCode?: HeroClassCode | null;
    appearance?: Partial<HeroAppearance> | null;
    equipped?: readonly EquipmentLook[];
    animated?: boolean;
    scale?: number;
    label?: string;
  }>(),
  {
    classCode: null,
    appearance: null,
    equipped: undefined,
    scale: 5,
    label: "",
    animated: true,
  },
);

const gear = computed(() => heroGear(props.equipped));
const jewels = computed(() => heroJewels(props.equipped));
</script>

<template>
  <div class="equipped-hero">
    <HeroSprite
      :class-code="classCode"
      :appearance="appearance"
      :gear="gear"
      :scale="scale"
      :animated="animated"
      :label="label"
    />
    <HeroJewels :tones="jewels" cropped />
    <slot />
  </div>
</template>

<style scoped lang="scss">
:where(.equipped-hero) {
  position: relative;
}
</style>
