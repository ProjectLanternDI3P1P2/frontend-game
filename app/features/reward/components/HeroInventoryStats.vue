<script setup lang="ts">
import { maximums, secondaryBonuses } from "~/features/reward/equipmentStats";
import { equippedSets } from "../equipmentSets";
import EquipmentSetDetails from "./EquipmentSetDetails.vue";
import { computed, ref, useId, watch } from "vue";
import HeroCombatStats from "~/features/player/components/HeroCombatStats.vue";
import HeroSecondaryStats from "~/features/player/components/HeroSecondaryStats.vue";
import UiTabs from "~/shared/ui/UiTabs.vue";
import HeroVitalGauges from "~/features/player/components/HeroVitalGauges.vue";
import HeroXpBar from "~/features/player/components/HeroXpBar.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import type { HeroProgress, HeroSheet } from "~/features/player/types";
import UiIconButton, { IconButtonSize } from "~/shared/ui/UiIconButton.vue";
import type { HeroGaugeLevels } from "../inventoryRules";
import type { InventoryItem } from "../types";

const props = defineProps<{
  hero: Pick<
    HeroSheet,
    | "level"
    | "dungeonLevel"
    | "maximumHealth"
    | "maximumMana"
    | "attack"
    | "speed"
    | "classCode"
    | "attributePower"
  >;
  progress?: HeroProgress;
  xpStatus?: "loading" | "unavailable";
  gauges?: HeroGaugeLevels | null;
  equipped?: readonly InventoryItem[];
  inventory?: readonly InventoryItem[];
  weaponBaseDamage?: number;
  framed?: boolean;
  mobileCollapsible?: boolean;
  expanded?: boolean;
}>();
const emit = defineEmits<{ "update:expanded": [expanded: boolean]; retryXp: [] }>();
const detailsId = useId();
const sets = computed(() => Array.from(equippedSets(props.equipped ?? []).values()));
const tabs = computed(() => [
  { id: "combat", label: "Combat stats" },
  { id: "secondary", label: "Secondary stats" },
  ...(sets.value.length ? [{ id: "sets", label: "Sets" }] : []),
]);
const activeTab = ref("combat");
watch(sets, (available) => {
  if (!available.length && activeTab.value === "sets") activeTab.value = "combat";
});
const bonuses = computed(() =>
  props.hero.attributePower && props.equipped?.every((item) => item.stats != null)
    ? secondaryBonuses(props.hero, props.equipped)
    : undefined,
);
const combatProps = computed(() => ({
  hero: props.hero,
  equipped: props.equipped,
  weaponBaseDamage: props.weaponBaseDamage,
}));
const limits = computed(() => maximums(props.hero, props.equipped));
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
    <HeroXpBar :progress="progress" :pending="xpStatus === 'loading'">
      <template #level>
        <span class="hero-inventory-stats__level">Level {{ hero.level }}</span>
        <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
      </template>
      <template v-if="mobileCollapsible" #heading-action>
        <UiIconButton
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
    <button
      v-if="xpStatus === 'unavailable'"
      type="button"
      class="hero-inventory-stats__retry"
      @click="emit('retryXp')"
    >
      {{ progress ? "XP may be out of date" : "XP unavailable" }} <span>Retry</span>
    </button>
    <div :id="detailsId" class="hero-inventory-stats__details">
      <HeroVitalGauges
        :maximum-health="limits?.maxHp ?? hero.maximumHealth"
        :maximum-mana="limits?.maxMana"
        :current-hp="gauges?.hp"
        :current-mana="gauges?.mana"
      />
      <UiTabs
        v-if="bonuses"
        v-model="activeTab"
        label="Hero stats"
        :tabs="tabs"
        class="hero-inventory-stats__combat"
      >
        <div v-if="activeTab === 'sets'" class="hero-inventory-stats__sets">
          <EquipmentSetDetails
            v-for="{ set } in sets"
            :key="set.code"
            :set="set"
            :equipped="equipped ?? []"
            :inventory="inventory"
          />
        </div>
        <HeroSecondaryStats v-else-if="activeTab === 'secondary'" :bonuses="bonuses" />
        <HeroCombatStats v-else v-bind="combatProps"><slot /></HeroCombatStats>
      </UiTabs>
      <HeroCombatStats v-else class="hero-inventory-stats__combat" v-bind="combatProps"
        ><slot
      /></HeroCombatStats>
    </div>
  </div>
</template>

<style scoped lang="scss">
.hero-inventory-stats {
  display: grid;
  min-inline-size: 0;
  flex: none;
  gap: var(--space-2);

  &__level {
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    white-space: nowrap;
  }

  &__retry {
    justify-self: start;
    border: 0;
    padding: 0;
    background: transparent;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
    cursor: pointer;

    span {
      margin-inline-start: var(--space-1);
      color: var(--color-text-highlight);
      text-decoration: underline;
    }
  }

  &__sets {
    max-block-size: min(14rem, 27dvh);
    overflow-y: auto;
    overscroll-behavior: contain;
    :deep(.equipment-set) {
      row-gap: var(--pixel);
    }
    > :first-child {
      border-top: 0;
      padding-top: 0;
    }
  }

  &__combat {
    min-inline-size: 0;
    font-size: var(--font-size-sm);
    line-height: var(--line-height-tight);

    :deep(.ui-tabs__list) {
      overflow: visible;
    }

    :deep(.ui-tabs__tab) {
      flex: 1 1 auto;
      white-space: normal;
      padding: var(--space-2) var(--space-1);
      font-family: var(--font-family-body);
      &[aria-selected="true"] {
        font-weight: var(--font-weight-medium);
      }
    }

    :deep(.ui-tabs__panel) {
      padding-block: var(--space-2) var(--pixel);
    }

    :deep(.ui-tabs__panel:has(.hero-inventory-stats__sets)) {
      padding-block-start: var(--space-1);
    }
  }

  :deep(.hero-gauges) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    &:has(> :only-child) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  &__details {
    display: contents;
  }

  @media (max-height: 45rem) {
    &:not(.hero-inventory-stats--framed) {
      gap: var(--space-1);
    }

    &__combat :deep(.ui-tabs__tab) {
      padding-block: var(--space-1);
    }

    &__combat :deep(dl) {
      row-gap: 0.125rem;
    }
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

  @container (width >= 39rem) and (height < 36rem) {
    &--framed {
      gap: var(--space-2);
      padding: var(--space-2);
    }
  }

  @container (width < 39rem) {
    &--mobile-collapsible :deep(.hero-xp) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
    }

    &--mobile-collapsible :deep(.hero-xp__level) {
      grid-area: 1 / 1;
    }

    &--mobile-collapsible &__toggle {
      z-index: 1;
      display: flex;
      width: auto;
      height: auto;
      min-block-size: 2.25rem;
      grid-area: 1 / 1 / 2 / -1;
      align-self: stretch;
      align-items: center;
      justify-content: flex-end;
      padding-inline: var(--space-1);

      &:hover:not(:disabled) {
        background-color: transparent;
        color: var(--color-text-highlight);
      }
    }

    &--mobile-collapsible &__level {
      font-size: var(--font-size-sm);
    }

    &--mobile-collapsible :deep(.hero-xp__points) {
      grid-area: 1 / 2;
      margin-inline-end: calc(16px + var(--space-3));
      font-size: var(--font-size-xs);
    }

    &--mobile-collapsible :deep(.hero-xp__bar) {
      grid-area: 2 / 1 / 3 / -1;
    }

    &--mobile-collapsed &__details {
      display: none;
    }
  }
}
</style>
