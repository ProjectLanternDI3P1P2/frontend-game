<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { StatisticsPage } from "../api/leaderboardApi";
import { matchingStatistics, statisticFormatter } from "../journal";
import { messages, type RankingLocale } from "../messages";

const props = defineProps<{
  page: StatisticsPage;
  locale: RankingLocale;
  search: string;
  focusNumber?: number;
}>();
const emit = defineEmits<{
  openFamily: [category: number, number: number];
  focused: [];
}>();
const t = computed(() => messages[props.locale]);
const format = computed(() => statisticFormatter(props.locale));
const results = computed(() =>
  matchingStatistics(props.page.items, props.page.category, props.search),
);
const list = ref<HTMLElement>();
onMounted(() => {
  if (props.focusNumber !== undefined) {
    list.value?.querySelector<HTMLElement>("#statistic-" + props.focusNumber)?.focus();
    emit("focused");
  }
});
</script>

<template>
  <output v-if="!page.items.length" :aria-label="t.statistics">{{ t.noStats }}</output>
  <template v-else>
    <div class="summary" aria-live="polite">
      <h3>{{ search.trim() ? t.search : results[0]?.family }}</h3>
      <span
        >{{ results.length }} / {{ page.items.length }}
        {{ t.statistics.toLocaleLowerCase(locale) }}</span
      >
    </div>
    <output v-if="!results.length" :aria-label="t.search">{{ t.noResults }}</output>
    <ul
      v-else
      :key="search"
      ref="list"
      class="statistics"
      role="list"
      tabindex="0"
      :aria-label="t.statistics"
    >
      <li
        v-for="item in results"
        :id="'statistic-' + item.number"
        :key="item.number"
        tabindex="-1"
      >
        <div class="statistics__metric">
          <div>
            <strong>{{ item.label }}</strong>
            <small>
              <span :class="'scope scope--' + item.scope">{{ t[item.scope] }}</span>
              <template v-if="search.trim()"> · {{ item.family }}</template>
            </small>
          </div>
          <button
            v-if="item.category !== page.category || item.status === 'notRequested'"
            type="button"
            :aria-label="t.openFamily + ' · ' + item.label"
            @click="emit('openFamily', item.category, item.number)"
          >
            {{ t.openFamily }} →
          </button>
          <div v-else class="statistics__reading">
            <span v-if="item.status === 'unavailable'" class="missing">{{
              t.unavailable
            }}</span>
            <template v-else>
              <strong v-if="item.values.length === 1">
                {{ format(item.unit, item.values[0]!.value) }}
              </strong>
              <small v-if="item.values.length === 1 && item.values[0]?.label">{{
                item.values[0].label
              }}</small>
              <span v-if="item.status === 'partial'" class="partial">{{
                t.partialData
              }}</span>
              <span v-else-if="!item.values.length" class="missing">{{
                t.unavailable
              }}</span>
            </template>
          </div>
        </div>
        <details
          v-if="
            item.category === page.category &&
            (item.status === 'available' || item.status === 'partial') &&
            item.values.length > 1
          "
        >
          <summary>
            {{ t.breakdown }} · {{ item.values.length
            }}<span class="visually-hidden"> — {{ item.label }}</span>
          </summary>
          <dl>
            <div v-for="(row, index) in item.values" :key="index">
              <dt>{{ row.label || item.label }}</dt>
              <dd>{{ format(item.unit, row.value) }}</dd>
            </div>
          </dl>
        </details>
      </li>
    </ul>
  </template>
</template>

<style scoped lang="scss">
.summary,
.statistics__metric,
dl div {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  justify-content: space-between;
}
.summary {
  flex-wrap: wrap;
  gap: var(--space-1);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
.statistics {
  overflow: auto;
  min-block-size: 11rem;
  flex: 1;
  background: var(--color-surface-sunken);
  box-shadow: var(--frame-subtle);
  line-height: var(--line-height-tight);

  li {
    padding: var(--space-3) var(--space-4);
    &:nth-child(odd) {
      background: var(--color-surface-raised);
    }
    &:focus {
      outline-offset: -2px;
      background: var(--color-surface-overlay);
    }
  }
  small {
    display: block;
    margin-block-start: var(--space-1);
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }
  .scope--account {
    color: var(--color-arcane);
  }
  .scope--wallet,
  summary,
  button {
    color: var(--color-text-highlight);
  }
  button,
  summary {
    cursor: pointer;
    padding-block: var(--space-2);
    &:hover {
      text-decoration: underline;
    }
  }
  button {
    border: 0;
    background: transparent;
    flex-shrink: 0;
  }
  &__reading {
    max-inline-size: 50%;
    text-align: end;
    strong {
      color: var(--color-text-highlight);
    }
  }
  .missing,
  .partial {
    display: block;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }
  .partial {
    color: var(--color-arcane);
  }
  dl {
    border-inline-start: var(--pixel) solid var(--color-border-accent);
    padding-inline-start: var(--space-3);
    div {
      padding-block: var(--space-2);
    }
    dt {
      color: var(--color-text-muted);
    }
    dd {
      text-align: end;
    }
  }
  @media (max-width: 32rem) {
    li {
      padding: var(--space-3);
    }
    &__metric {
      gap: var(--space-2);
      flex-wrap: wrap;
    }
    button {
      padding-inline: 0;
    }
  }
}
</style>
