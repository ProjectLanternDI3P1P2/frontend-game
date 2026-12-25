<script setup lang="ts">
import { computed } from "vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import UiProgressBar, { ProgressTone } from "~/shared/ui/UiProgressBar.vue";
import type { AchievementScope, HeroAchievement } from "../api/leaderboardApi";
import {
  achievementLabels,
  achievementList,
  formatRate,
  type AchievementFilters,
} from "../achievements";
import { messages, type RankingLocale } from "../messages";
import { displayNumber, displayTime } from "../ranking";

const props = defineProps<{
  items: HeroAchievement[];
  locale: RankingLocale;
  scope: AchievementScope;
  filters: AchievementFilters;
  rarest?: HeroAchievement;
}>();
const t = computed(() => messages[props.locale]);
const classes = ["warrior", "mage", "shaman"] as const;
const results = computed(() =>
  achievementList(props.items, props.locale, props.filters).map((item) => ({
    ...item,
    rate: formatRate(item, props.locale),
  })),
);
</script>

<template>
  <output v-if="!items.length" :aria-label="t.achievements">{{
    scope === "player" ? t.noAccountAchievements : t.noAchievements
  }}</output>
  <template v-else>
    <p v-if="rarest" class="rarest">
      <UiPixelIcon name="trophy" />
      <span
        >{{ t.rarestGrant }} ·
        <strong>{{ achievementLabels(rarest, locale).title }}</strong> ·
        {{ formatRate(rarest, locale) }}</span
      >
    </p>
    <output v-if="!results.length" :aria-label="t.search">{{ t.noResults }}</output>
    <ul v-else class="achievements">
      <li
        v-for="item in results"
        :key="item.achievementId + '/' + item.version"
        :class="{ earned: item.grantedAt }"
      >
        <div class="achievements__heading">
          <UiPixelIcon :name="item.grantedAt ? 'trophy' : 'hourglass'" />
          <h3>{{ item.title }}</h3>
          <strong v-if="item.heroClass" class="achievements__specialty">{{
            t[item.heroClass]
          }}</strong>
        </div>
        <p class="achievements__grant">
          <template v-if="item.grantedAt"
            >{{ t.granted }} · {{ displayTime(item.grantedAt, locale) }}</template
          >
          <template v-else-if="!item.retired">{{ t.locked }}</template>
          <template v-if="item.retired"> · {{ t.retired }}</template>
        </p>
        <p>{{ item.condition }}</p>
        <div v-if="item.classProgress != null" class="achievements__classes">
          <span
            v-for="code in classes"
            :key="code"
            :class="{ completed: item.classProgress.includes(code) }"
          >
            {{ t[code] }} ·
            {{ item.classProgress.includes(code) ? t.classEarned : t.classRemaining }}
          </span>
        </div>
        <UiProgressBar
          v-if="item.complete && item.value != null && item.target > 0"
          :value="Math.min(item.value, item.target)"
          :max="item.target"
          :tone="item.grantedAt ? ProgressTone.SUCCESS : ProgressTone.ACCENT"
          :label="
            t.progress +
            ' · ' +
            displayNumber(item.value, locale) +
            ' / ' +
            displayNumber(item.target, locale)
          "
        />
        <p v-else class="achievements__missing">
          {{ t.progress }} · {{ t.unavailable }}
        </p>
        <p v-if="item.rate" class="achievements__rate">
          {{ item.rate }} {{ scope === "player" ? t.accountUnlockRate : t.unlockRate }}
        </p>
      </li>
    </ul>
  </template>
</template>

<style scoped lang="scss">
.rarest {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  svg,
  strong {
    color: var(--color-text-highlight);
  }
}
.achievements {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  align-content: start;
  gap: var(--space-3);

  li {
    padding: var(--space-4);
    background-color: var(--color-surface-raised);
    border-inline-start: calc(2 * var(--pixel)) solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  &__heading {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    color: var(--color-text-muted);
    h3 {
      min-inline-size: 0;
    }
  }
  &__classes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    color: var(--color-text-muted);
    .completed {
      color: var(--color-success);
    }
  }
  &__specialty,
  &__classes span {
    background: var(--color-surface-sunken);
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-xs);
  }
  &__specialty {
    flex-shrink: 0;
    margin-inline-start: auto;
    color: var(--color-arcane);
  }
  &__grant,
  &__rate,
  &__missing {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }
  &__grant {
    margin-block-end: var(--space-1);
  }
  &__missing {
    color: var(--color-arcane);
  }
  &__rate {
    margin-block-start: auto;
  }
  .earned {
    border-color: var(--color-accent);
    background: var(--color-surface-overlay);
    h3,
    svg {
      color: var(--color-text-highlight);
    }
    .achievements__grant {
      color: var(--color-success);
    }
  }
}
</style>
