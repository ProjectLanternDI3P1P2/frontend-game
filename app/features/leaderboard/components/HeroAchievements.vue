<script setup lang="ts">
import { computed } from "vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import UiProgressBar, { ProgressTone } from "~/shared/ui/UiProgressBar.vue";
import type { HeroAchievement } from "../api/leaderboardApi";
import { achievementList } from "../achievements";
import { messages, type RankingLocale } from "../messages";
import { displayNumber, displayTime } from "../ranking";

const props = defineProps<{
  items: HeroAchievement[];
  locale: RankingLocale;
  search: string;
  status: string;
}>();
const t = computed(() => messages[props.locale]);
const active = computed(() => props.items.filter((item) => !item.retired));
const granted = computed(() => active.value.filter((item) => item.grantedAt).length);
const results = computed(() =>
  achievementList(props.items, props.locale, props.status, props.search),
);
const percent = computed(
  () =>
    new Intl.NumberFormat(props.locale, { style: "percent", maximumFractionDigits: 1 }),
);
</script>

<template>
  <output v-if="!items.length" :aria-label="t.achievements">{{
    t.noAchievements
  }}</output>
  <template v-else>
    <div v-if="active.length" aria-live="polite">
      <UiProgressBar
        :value="granted"
        :max="active.length"
        :label="t.unlocked + ' · ' + granted + ' / ' + active.length"
        show-value
      />
    </div>
    <output v-if="!results.length" :aria-label="t.search">{{ t.noResults }}</output>
    <ul
      v-else
      :key="status + search"
      role="list"
      class="achievements"
      tabindex="0"
      :aria-label="t.achievements"
    >
      <li
        v-for="item in results"
        :key="item.achievementId + '/' + item.version"
        :class="{ earned: item.grantedAt }"
      >
        <div class="achievements__heading">
          <UiPixelIcon :name="item.grantedAt ? 'trophy' : 'hourglass'" />
          <h3>{{ item.title }}</h3>
        </div>
        <p class="achievements__grant">
          <template v-if="item.grantedAt"
            >{{ t.granted }} · {{ displayTime(item.grantedAt, locale) }}</template
          >
          <template v-else-if="!item.retired">{{ t.locked }}</template>
          <template v-if="item.retired"> · {{ t.retired }}</template>
        </p>
        <p>
          {{ item.condition }} ≥
          <strong>{{ displayNumber(item.target, locale) }}</strong>
        </p>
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
        <p
          v-if="
            !item.retired &&
            item.unlockRate != null &&
            item.unlockRate >= 0 &&
            item.unlockRate <= 1
          "
          class="achievements__rate"
        >
          {{ percent.format(item.unlockRate) }} {{ t.unlockRate }}
        </p>
      </li>
    </ul>
  </template>
</template>

<style scoped lang="scss">
.achievements {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  align-content: start;
  gap: var(--space-3);
  flex: 1;
  min-block-size: 13rem;
  padding: var(--pixel);
  overflow: auto;
  line-height: var(--line-height-tight);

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
