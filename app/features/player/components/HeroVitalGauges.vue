<script setup lang="ts">
import { computed } from "vue";
import { hpTone, type HpTone } from "~/features/combat/combatRules";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import UiProgressBar, { ProgressTone } from "~/shared/ui/UiProgressBar.vue";

const props = defineProps<{
  maximumHealth: number;
  maximumMana?: number;
  /** A missing current value displays the maximum. */
  currentHp?: number | null;
  currentMana?: number | null;
}>();

const HP_TONES: Record<HpTone, ProgressTone> = {
  high: ProgressTone.SUCCESS,
  medium: ProgressTone.ACCENT,
  low: ProgressTone.DANGER,
};

const gauges = computed(() => {
  const maxHp = props.maximumHealth;
  const maxMana = props.maximumMana ?? 0;
  const hp = Math.min(props.currentHp ?? maxHp, maxHp);
  const mana = Math.min(props.currentMana ?? maxMana, maxMana);

  return [
    {
      label: "HP",
      icon: "heart" as const,
      value: hp,
      max: maxHp,
      tone: HP_TONES[hpTone(hp, maxHp)],
    },
    {
      label: "MP",
      icon: "drop" as const,
      value: mana,
      max: maxMana,
      tone: ProgressTone.ARCANE,
    },
  ].filter(({ max }) => max > 0);
});
</script>

<template>
  <div v-if="gauges.length" class="hero-gauges">
    <div
      v-for="{ label, icon, value, max, tone } in gauges"
      :key="label"
      class="hero-gauges__gauge"
      :class="`hero-gauges__gauge--${icon}`"
    >
      <span class="hero-gauges__label"
        ><UiPixelIcon class="hero-gauges__icon" :name="icon" />{{ label }} {{ value }} /
        {{ max }}</span
      >
      <UiProgressBar aria-hidden="true" :value="value" :max="max" :tone="tone" />
    </div>
  </div>
</template>

<style scoped lang="scss">
// Pixel gauges: a sunken groove in a notched frame, the text above, the icon before it.
.hero-gauges {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2) var(--space-3);
  color: var(--color-text-primary);
  font-size: var(--font-size-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
  white-space: nowrap;

  @include bp.from("md") {
    grid-template-columns: 1fr;
  }

  &__gauge {
    display: grid;
    gap: var(--space-1);
  }

  &__label {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  &__icon {
    inline-size: 0.875rem;
    block-size: 0.875rem;
  }

  &__gauge--heart &__icon {
    color: var(--color-health);
  }

  &__gauge--drop &__icon {
    color: var(--color-arcane);
  }

  :deep(progress) {
    height: calc(3 * var(--pixel));
    margin: var(--pixel);
    inline-size: calc(100% - 2 * var(--pixel));
    background-color: var(--color-surface-sunken);
    box-shadow: var(--frame-subtle);
  }

  :deep(progress::-webkit-progress-bar) {
    background-color: var(--color-surface-sunken);
  }
}
</style>
