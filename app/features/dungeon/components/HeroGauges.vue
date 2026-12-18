<script setup lang="ts">
/**
 * Health and mana the player's hero has left in the run. The text says it all: the bars are
 * decorative. Shows nothing until the hero sheet gives the maximums, nor when it cannot be
 * read: the run goes on without gauges. One instance per hero: the sheet is read once.
 */
import type { HpTone } from "~/features/combat/combatRules";
import { hpTone } from "~/features/combat/combatRules";
import { usePlayerApi } from "~/features/player/api/playerApi";
import type { HeroSheet } from "~/features/player/types";
import UiProgressBar, { ProgressTone } from "~/shared/ui/UiProgressBar.vue";
import type { DungeonHeroState } from "../types";

const props = defineProps<{ hero: DungeonHeroState }>();
const emit = defineEmits<{
  /** The sheet just read: the page also draws the hero from it. */
  sheet: [sheet: HeroSheet];
}>();

const HP_TONES: Record<HpTone, ProgressTone> = {
  high: ProgressTone.SUCCESS,
  medium: ProgressTone.ACCENT,
  low: ProgressTone.DANGER,
};

const sheet = ref<HeroSheet>();
usePlayerApi()
  .getHeroSheet("me", props.hero.heroId)
  .then((answer) => {
    sheet.value = answer;
    emit("sheet", answer);
  })
  .catch(() => undefined);

const gauges = computed(() => {
  const maxHp = sheet.value?.maximumHealth ?? 0;
  const maxMana = sheet.value?.maximumMana ?? 0;
  const hp = Math.min(props.hero.currentHp ?? maxHp, maxHp);
  const mana = Math.min(props.hero.currentMana ?? maxMana, maxMana);
  return [
    { label: "HP", value: hp, max: maxHp, tone: HP_TONES[hpTone(hp, maxHp)] },
    { label: "MP", value: mana, max: maxMana, tone: ProgressTone.ARCANE },
  ].filter(({ max }) => max > 0);
});
</script>

<template>
  <div v-if="gauges.length" class="hero-gauges">
    <template v-for="{ label, value, max, tone } in gauges" :key="label">
      <span>{{ label }} {{ value }} / {{ max }}</span>
      <UiProgressBar aria-hidden="true" :value="value" :max="max" :tone="tone" />
    </template>
  </div>
</template>

<style scoped lang="scss">
.hero-gauges {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--space-1) var(--space-2);
  align-items: center;
  inline-size: 12rem;
  color: var(--color-text-primary);
  font-size: var(--font-size-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
  white-space: nowrap;

  // Both gauges on a single line, so that the header covers less of the board.
  @media (max-width: 480px) {
    grid-template-columns: repeat(2, auto minmax(0, 1fr));
    inline-size: 100%;
  }

  :deep(progress) {
    height: var(--space-2);
  }
}
</style>
