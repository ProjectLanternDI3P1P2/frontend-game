<script setup lang="ts">
import type { HeroProgress, HeroSummary } from "../types";
import DungeonHall from "~/components/DungeonHall.vue";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import type { InventoryItem } from "~/features/reward/types";
import HeroXpBar from "./HeroXpBar.vue";
import NewGamePlusBadge from "./NewGamePlusBadge.vue";
import { newGamePlusLabel } from "../utils/newGamePlus";

const props = defineProps<{
  hero: HeroSummary;
  equipped?: InventoryItem[];
  progress?: HeroProgress;
  selected?: boolean;
  to: string;
}>();

/** The level of Leaderboard when it answered, Player's otherwise: never both. */
const label = computed(() => {
  const { name, level, dungeonLevel } = props.hero;
  const xp = props.progress;
  return [
    `View ${name}'s hero sheet`,
    `level ${xp?.level ?? level}`,
    newGamePlusLabel(dungeonLevel),
    xp && `${xp.xpIntoLevel} / ${xp.xpForNextLevel} XP`,
  ]
    .filter(Boolean)
    .join(", ");
});

const createdAt = computed(() => {
  if (!props.hero.createdAt) return null;
  const date = new Date(props.hero.createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
});
</script>

<template>
  <NuxtLink
    class="hero-collection-card"
    :class="{
      'hero-collection-card--selected': selected,
      'hero-collection-card--engaged': hero.isEngagedInActiveSession,
    }"
    :to="to"
    :aria-label="label"
  >
    <DungeonHall class="hero-collection-card__portrait">
      <EquippedHero
        :class-code="hero.classCode"
        :appearance="hero.appearance"
        :equipped="equipped"
        :animated="false"
        :scale="3"
        :label="`${hero.name} portrait`"
      />
    </DungeonHall>
    <span
      v-if="selected || hero.isEngagedInActiveSession"
      class="hero-collection-card__flag"
    >
      {{ selected ? "Selected" : "In session" }}
    </span>
    <span class="hero-collection-card__name">{{ hero.name }}</span>
    <span class="hero-collection-card__class">
      {{ hero.classCode }} <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
    </span>
    <span class="hero-collection-card__details">
      <template v-if="!progress">Level {{ hero.level }}, </template
      >{{ hero.maximumHealth }} HP
    </span>
    <HeroXpBar v-if="progress" :progress="progress" compact />
    <span class="hero-collection-card__created">{{
      createdAt ? `Created ${createdAt}` : "Created —"
    }}</span>
  </NuxtLink>
</template>

<style scoped lang="scss">
.hero-collection-card {
  position: relative;
  display: grid;
  min-width: 0;
  align-content: start;
  padding-bottom: var(--space-4);
  background: var(--color-surface-raised);
  box-shadow: var(--frame-subtle);
  color: var(--color-text-primary);
  text-decoration: none;
  transition: background-color var(--duration-fast) var(--easing-standard);

  &:hover {
    background: var(--color-surface-overlay);
    box-shadow: var(--frame-strong);
    color: var(--color-text-primary);
  }

  &--selected,
  &--selected:hover {
    box-shadow: var(--frame-accent);
  }

  &:focus-visible {
    outline-offset: 5px;
  }

  > span {
    padding-inline: var(--space-4);
  }

  &__portrait {
    --hall-pixel: 3px;
    --hall-floor: 18;

    height: 10.5rem;
    margin-bottom: var(--space-3);
    padding-bottom: 0.75rem;
  }

  > .hero-collection-card__flag {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    padding: 0 var(--space-2);
    background: var(--color-arcane);
    color: var(--color-text-inverse);
    font-family: var(--font-family-display);
  }

  &--selected > .hero-collection-card__flag {
    background: var(--color-accent);
  }

  &__name {
    overflow: hidden;
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    line-height: var(--line-height-tight);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__class {
    text-transform: capitalize;
  }

  &__class,
  &__details,
  &__created {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    line-height: 1.45;
  }
}
</style>
