<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import UiSelect from "~/shared/ui/UiSelect.vue";
import { useLeaderboardApi, type RankingPage } from "../api/leaderboardApi";
import {
  classes,
  displayTime,
  metric,
  periods,
  readFilters,
  saveFilters,
} from "../ranking";

defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement>();
const api = useLeaderboardApi();
const filters = reactive(readFilters());
const page = ref<RankingPage>();
const failed = ref(false);
const sorts = ref([{ label: "Score", value: "score" }]);
const extraMetric = computed(() => {
  if (["score", "level"].includes(filters.sort)) return;
  return sorts.value.find(({ value }) => value === filters.sort)?.label;
});
const ownHeroes = computed(() => new Set(page.value?.me.map((row) => row.heroId)));
const partialScore = computed(() =>
  page.value?.catalogue.some((stat) => stat.counted && stat.covered === false),
);
let request: AbortController | undefined;

async function load() {
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  failed.value = false;
  page.value = undefined;
  saveFilters(filters);
  try {
    const response = await api.getPage(filters, signal);
    if (signal.aborted) return;
    // A server upgraded later than this client might still return lifetime totals.
    if ((response.periodInfo?.kind ?? "all-time") !== filters.period) {
      failed.value = true;
      return;
    }
    sorts.value = response.catalogue
      .filter((item) => item.sortable)
      .map((item) => ({ label: item.label, value: item.key }));
    page.value = response;
  } catch {
    if (!signal.aborted) failed.value = true;
  }
}

watch(filters, load);
onMounted(() => {
  dialog.value?.showModal();
  void load();
});
onBeforeUnmount(() => {
  request?.abort();
  dialog.value?.close();
});
</script>

<template>
  <dialog
    ref="dialog"
    class="ranking"
    aria-labelledby="ranking-title"
    @cancel.prevent="$emit('close')"
  >
    <header>
      <h2 id="ranking-title">Leaderboard</h2>
      <UiButton
        :size="ButtonSize.SM"
        :variant="ButtonVariant.GHOST"
        @click="$emit('close')"
        >Close</UiButton
      >
    </header>
    <div class="ranking__filters">
      <UiSelect
        id="ranking-period"
        v-model="filters.period"
        label="Period"
        :options="periods"
      />
      <UiSelect
        id="ranking-class"
        v-model="filters.heroClass"
        label="Class"
        :options="classes"
      />
      <UiSelect
        id="ranking-sort"
        v-model="filters.sort"
        label="Sort by"
        :options="sorts"
      />
    </div>

    <p v-if="failed" role="alert">
      Could not load this ranking.
      <UiButton :size="ButtonSize.SM" @click="load">Retry</UiButton>
    </p>
    <p v-else-if="!page" role="status">Loading rankings…</p>
    <template v-else>
      <p class="ranking__publication">
        <template v-if="page.consolidatedAt"
          >Published {{ displayTime(page.consolidatedAt) }}.
        </template>
        Live XP may include newer fights.
        <strong v-if="page.periodInfo?.complete === false"
          >Partial period coverage.</strong
        >
        <strong v-if="partialScore">Some score components are unavailable.</strong>
      </p>
      <div
        v-if="page.entries.length"
        class="ranking__scroll"
        tabindex="0"
        role="region"
        aria-label="Top 50 heroes"
      >
        <table>
          <caption class="visually-hidden">
            Top 50 heroes
          </caption>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Hero / player</th>
              <th scope="col">Level</th>
              <th scope="col">Score</th>
              <th v-if="extraMetric" scope="col">{{ extraMetric }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in page.entries"
              :key="row.heroId"
              :class="{ ranking__mine: ownHeroes.has(row.heroId) }"
            >
              <td>#{{ row.rank }}</td>
              <th scope="row">
                {{ row.heroName }}
                <strong v-if="ownHeroes.has(row.heroId)">(you)</strong>
                <small>{{ row.playerName || "Anonymous" }} · {{ row.heroClass }}</small>
              </th>
              <td>{{ row.level }}</td>
              <td>{{ row.score.toLocaleString("en-GB") }}</td>
              <td v-if="extraMetric">{{ metric(row, filters.sort) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else role="status">No heroes are ranked for these filters yet.</p>
      <section v-if="page.me.length" class="ranking__personal" aria-label="My rank">
        <h3>My rank</h3>
        <p v-for="mine in page.me" :key="mine.heroId">
          <strong>#{{ mine.rank }} {{ mine.heroName }}</strong>
          · Level {{ mine.level }} · Score {{ mine.score.toLocaleString("en-GB") }}
          <template v-if="extraMetric">
            · {{ extraMetric }} {{ metric(mine, filters.sort) }}</template
          >
        </p>
      </section>
    </template>
  </dialog>
</template>

<style scoped lang="scss">
.ranking {
  inline-size: min(45rem, calc(100vw - var(--space-6)));
  max-block-size: 90dvh;
  margin: auto;
  padding: var(--space-4);
  border: 0;
  background: var(--color-surface-base);
  color: var(--color-text-primary);
  box-shadow: var(--frame-strong), var(--shadow-md);

  &::backdrop {
    background: rgb(0 0 0 / 70%);
  }

  header,
  &__filters {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-wrap: wrap;
    margin-block-end: var(--space-3);
  }

  &__filters > * {
    flex: 1 1 9rem;
    min-inline-size: 0;
  }

  &__publication,
  small {
    display: block;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
  }

  &__scroll {
    margin-block: var(--space-3);
    overflow: auto;
    max-block-size: 42dvh;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  td,
  th {
    padding: var(--space-2);
    text-align: right;
    border-bottom: var(--pixel) solid var(--color-border-subtle);

    &:nth-child(2) {
      text-align: left;
      overflow-wrap: anywhere;
      min-inline-size: 8rem;
    }
  }

  thead th {
    position: sticky;
    top: 0;
    background: var(--color-surface-raised);
  }

  &__mine,
  &__personal {
    background: var(--color-surface-overlay);
    color: var(--color-text-highlight);
  }

  &__personal {
    padding: var(--space-3);
    box-shadow: var(--frame-accent);
    overflow-wrap: anywhere;
  }
}
</style>
