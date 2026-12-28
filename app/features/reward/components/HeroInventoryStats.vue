<script setup lang="ts">
import { useId } from "vue";
import HeroCombatStats from "~/features/player/components/HeroCombatStats.vue";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import type { HeroProgress, HeroSheet } from "~/features/player/types";
import UiIconButton, { IconButtonSize } from "~/shared/ui/UiIconButton.vue";
import type { HeroGaugeLevels } from "../inventoryRules";
import type { InventoryItem } from "../types";

defineProps<{
  hero: Pick<
    HeroSheet,
    "level" | "dungeonLevel" | "maximumHealth" | "maximumMana" | "attack" | "speed"
  >;
  progress?: HeroProgress;
  gauges?: HeroGaugeLevels | null;
  equipped?: readonly InventoryItem[];
  weaponBaseDamage?: number;
  framed?: boolean;
  mobileCollapsible?: boolean;
  expanded?: boolean;
}>();
const emit = defineEmits<{ "update:expanded": [expanded: boolean] }>();
const detailsId = useId();
</script>

<template>
  <div
    class="hero-inventory-stats"
    :class="{
      'hero-inventory-stats--framed': framed,
      'hero-inventory-stats--mobile-collapsible': mobileCollapsible,
      'hero-inventory-stats--mobile-collapsed': mobileCollapsible && !expanded,
    }"
  >
    <HeroXpBar :progress="progress">
      <template #level>
        <span class="hero-inventory-stats__level">Level {{ hero.level }}</span>
        <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
        <UiIconButton
          v-if="mobileCollapsible"
          class="hero-inventory-stats__toggle"
          :label="expanded ? 'Hide hero stats' : 'Show hero stats'"
          :size="IconButtonSize.SM"
          :aria-expanded="Boolean(expanded)"
          :aria-controls="detailsId"
          @click="emit('update:expanded', !expanded)"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </UiIconButton>
      </template>
    </HeroXpBar>
    <div :id="detailsId" class="hero-inventory-stats__details">
      <HeroVitalGauges
        :maximum-health="hero.maximumHealth"
        :maximum-mana="hero.maximumMana"
        :current-hp="gauges?.hp"
        :current-mana="gauges?.mana"
      />
      <HeroCombatStats
        class="hero-inventory-stats__combat"
        :hero="hero"
        :equipped="equipped"
        :weapon-base-damage="weaponBaseDamage"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.hero-inventory-stats {
  display: grid;
  min-inline-size: 0;
  gap: var(--space-2);

  &__level {
    font-family: var(--font-family-display);
    font-size: var(--font-size-sm);
    white-space: nowrap;
  }

  &__combat {
    font-size: var(--font-size-sm);
    line-height: var(--line-height-tight);
  }

  &__details {
    display: contents;
  }

  &__toggle {
    display: none;

    &[aria-expanded="true"] svg {
      rotate: 180deg;
    }
  }

  &--framed {
    gap: var(--space-3);
    padding: var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &--framed &__level {
    font-size: var(--font-size-lg);
  }

  @container (width < 39rem) {
    &--mobile-collapsible &__toggle {
      display: inline-grid;
    }

    &--mobile-collapsible &__level {
      font-size: var(--font-size-sm);
    }

    &--mobile-collapsible :deep(.hero-xp__points) {
      font-size: var(--font-size-xs);
    }

    &--mobile-collapsed &__details {
      display: none;
    }
  }
}
</style>
