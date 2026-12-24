<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import UiButton, {
  ButtonSize,
  ButtonType,
  ButtonVariant,
} from "~/shared/ui/UiButton.vue";
import UiInput, { InputType } from "~/shared/ui/UiInput.vue";
import UiSelect from "~/shared/ui/UiSelect.vue";
import UiPixelIcon from "~/shared/ui/UiPixelIcon.vue";
import HeroJournal from "./HeroJournal.vue";
import type { RankingEntry } from "../api/leaderboardApi";
import {
  displayNumber,
  displayTime,
  metric,
  rankingLabels,
  siteLinks,
} from "../ranking";
import { useRankingPage } from "../useRankingPage";

const props = withDefaults(
  defineProps<{ publicSiteUrl?: string; preferredHeroId?: string }>(),
  {
    publicSiteUrl: "/",
    preferredHeroId: undefined,
  },
);
defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement>();
const views = ["ranking", "statistics", "achievements"] as const;
const view = ref<(typeof views)[number]>("ranking");
const search = ref("");
const { query, page, pages, catalogue, failed, busy, reset, refresh } = useRankingPage(
  () => view.value === "ranking",
);
const locale = globalThis.navigator?.language?.toLowerCase().startsWith("fr")
  ? "fr-FR"
  : "en-GB";
const t = computed(() => rankingLabels(locale, query.period));
const links = computed(() => siteLinks(props.publicSiteUrl, query));
const sorts = computed(() => {
  const available = catalogue.value
    .filter((item) => item.sortable)
    .map((item) => ({ label: t.value.sortLabel(item), value: item.key }));
  if (!available.some((item) => item.value === "score"))
    available.unshift({ label: t.value.score, value: "score" });
  return available;
});
const extraMetric = computed(() => {
  if (["score", "level"].includes(query.sort)) return;
  return catalogue.value.find(({ key }) => key === query.sort);
});
const ownHeroes = computed(() => new Set(page.value?.me.map((row) => row.heroId)));
const partialScore = computed(() =>
  page.value?.catalogue.some(
    (stat) => (stat.counted || stat.key === "score") && stat.covered === false,
  ),
);

function rank(row: RankingEntry) {
  return row.rank && row.rank > 0 ? "#" + displayNumber(row.rank, locale) : "—";
}

function extraValue(row: RankingEntry) {
  return extraMetric.value?.covered === false ? "—" : metric(row, query.sort, locale);
}

function clearSearch() {
  search.value = "";
  query.search = "";
}

onMounted(() => dialog.value?.showModal());
onBeforeUnmount(() => dialog.value?.close());
</script>

<template>
  <dialog
    ref="dialog"
    class="ranking"
    :class="{ 'ranking--journal': view !== 'ranking' }"
    :lang="locale"
    aria-labelledby="ranking-title"
    @cancel.prevent="$emit('close')"
  >
    <header>
      <h2 id="ranking-title">
        <UiPixelIcon name="trophy" />{{ view === "ranking" ? t.title : t.journal }}
      </h2>
      <UiButton
        :size="ButtonSize.SM"
        :variant="ButtonVariant.GHOST"
        @click="$emit('close')"
        >{{ t.close }}</UiButton
      >
    </header>
    <fieldset class="ranking__views">
      <legend class="visually-hidden">{{ t.views }}</legend>
      <button
        v-for="name in views"
        :key="name"
        type="button"
        :aria-pressed="name === view"
        @click="view = name"
      >
        {{ t[name] }}
      </button>
    </fieldset>
    <HeroJournal
      v-if="view !== 'ranking'"
      :view="view"
      :locale="locale"
      :preferred-hero-id="preferredHeroId"
    />
    <template v-else>
      <div class="ranking__filters">
        <UiSelect
          id="ranking-period"
          v-model="query.period"
          :label="t.period"
          :options="t.periods"
        />
        <UiSelect
          id="ranking-class"
          v-model="query.heroClass"
          :label="t.heroClass"
          :options="t.classes"
        />
        <UiSelect
          id="ranking-sort"
          v-model="query.sort"
          :label="t.sort"
          :options="sorts"
        />
      </div>

      <form
        class="ranking__search"
        role="search"
        @submit.prevent="query.search = search.trim()"
      >
        <UiInput
          id="ranking-search"
          v-model="search"
          :type="InputType.SEARCH"
          :label="t.searchLabel"
          :max-length="64"
          autocomplete="off"
        />
        <UiButton :size="ButtonSize.SM" :type="ButtonType.SUBMIT">{{
          t.search
        }}</UiButton>
        <UiButton
          v-if="search || query.search"
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          @click="clearSearch"
          >{{ t.clear }}</UiButton
        >
      </form>

      <output v-if="reset" for="ranking-sort" :aria-label="t.sort">{{
        t.reset
      }}</output>
      <p v-if="failed" role="alert">
        {{ page ? t.stale : t.failed }}
        <UiButton :size="ButtonSize.SM" @click="refresh">{{ t.retry }}</UiButton>
      </p>
      <output v-if="!page && busy" aria-labelledby="ranking-title">{{
        t.loading
      }}</output>
      <template v-if="page">
        <div class="ranking__summary">
          <p class="ranking__publication">
            <span v-if="page.periodInfo?.startAt || page.periodInfo?.endAt">
              {{ displayTime(page.periodInfo.startAt, locale) }} –
              {{ displayTime(page.periodInfo.endAt, locale) }}
            </span>
            <span v-if="page.consolidatedAt"
              >{{ t.published }} {{ displayTime(page.consolidatedAt, locale) }}.</span
            >
            {{ t.xpNote }}
            <strong v-if="page.periodInfo?.complete === false">{{ t.partial }}</strong>
            <strong v-if="partialScore">{{ t.missing }}</strong>
          </p>
          <UiButton
            v-if="!failed"
            :busy="busy"
            :size="ButtonSize.SM"
            :variant="ButtonVariant.GHOST"
            @click="refresh"
            >{{ t.refresh }}</UiButton
          >
        </div>
        <div
          v-if="page.entries.length"
          class="ranking__scroll"
          tabindex="0"
          role="region"
          :aria-label="t.heroes"
        >
          <table>
            <caption class="visually-hidden">
              {{
                t.heroes
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ t.rank }}</th>
                <th scope="col">{{ t.names }}</th>
                <th scope="col">{{ t.level }}</th>
                <th scope="col">{{ t.score }}</th>
                <th v-if="extraMetric" scope="col">{{ t.sortLabel(extraMetric) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in page.entries"
                :key="row.heroId"
                :class="{ ranking__mine: ownHeroes.has(row.heroId) }"
              >
                <td>{{ rank(row) }}</td>
                <th scope="row">
                  {{ row.heroName }}
                  <strong v-if="ownHeroes.has(row.heroId)">({{ t.you }})</strong>
                  <small
                    >{{ row.playerName || t.anonymous }} ·
                    {{ t.classLabel(row.heroClass) }}</small
                  >
                </th>
                <td>{{ displayNumber(row.level, locale) }}</td>
                <td>{{ displayNumber(row.score, locale) }}</td>
                <td v-if="extraMetric">{{ extraValue(row) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <output v-else aria-labelledby="ranking-title">{{ t.empty }}</output>
        <nav v-if="pages > 1" class="ranking__pagination" :aria-label="t.heroes">
          <UiButton
            :size="ButtonSize.SM"
            :disabled="query.page === 1"
            @click="query.page--"
            >{{ t.previous }}</UiButton
          >
          <span aria-live="polite"
            >{{ t.page }} {{ query.page }} / {{ pages }} ·
            {{ displayNumber(page.totalCount, locale) }}
            {{ t.heroes.toLocaleLowerCase(locale) }}</span
          >
          <UiButton
            :size="ButtonSize.SM"
            :disabled="query.page === pages"
            @click="query.page++"
            >{{ t.next }}</UiButton
          >
        </nav>
        <section v-if="page.me.length" class="ranking__personal" :aria-label="t.mine">
          <h3>{{ t.mine }}</h3>
          <p v-for="mine in page.me" :key="mine.heroId">
            <strong>{{ rank(mine) }} {{ mine.heroName }}</strong>
            · {{ t.level }} {{ displayNumber(mine.level, locale) }} · {{ t.score }}
            {{ displayNumber(mine.score, locale) }}
            <template v-if="extraMetric">
              · {{ t.sortLabel(extraMetric) }} {{ extraValue(mine) }}</template
            >
          </p>
        </section>
      </template>
      <footer>
        <a
          :href="links.ranking"
          target="_blank"
          rel="noopener noreferrer"
          :title="t.newTab"
          >{{ t.full }} ↗</a
        >
        <a
          :href="links.achievements"
          target="_blank"
          rel="noopener noreferrer"
          :title="t.newTab"
          >{{ t.siteAchievements }} ↗</a
        >
      </footer>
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

  &--journal {
    inline-size: min(60rem, calc(100vw - var(--space-5)));
    block-size: min(49rem, 90dvh);
    &[open] {
      display: flex;
      flex-direction: column;
      > * {
        flex-shrink: 0;
      }
    }
  }

  h2 {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    svg {
      color: var(--color-accent);
    }
  }

  &__views {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    background: var(--color-surface-sunken);
    min-inline-size: 0;
    margin: 0 0 var(--space-4);
    padding: 0;
    border: 0;
    box-shadow: var(--frame-subtle);
    button {
      min-block-size: 2.75rem;
      padding: var(--space-1);
      border: 0;
      background: transparent;
      color: var(--color-text-muted);
      font: clamp(1.05rem, 5vw, var(--font-size-lg)) / 1.1 var(--font-family-display);
      overflow-wrap: anywhere;
      cursor: pointer;
      &:hover {
        color: var(--color-text-primary);
      }
      &[aria-pressed="true"] {
        color: var(--color-text-highlight);
        background: var(--color-surface-overlay);
        box-shadow: inset 0 calc(-2 * var(--pixel)) var(--color-accent);
      }
    }
  }

  header,
  footer,
  &__search,
  &__summary,
  &__pagination,
  &__filters {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-wrap: wrap;
    margin-block-end: var(--space-3);
  }

  footer {
    margin-block: var(--space-3) 0;
    a {
      color: var(--color-text-highlight);
      text-underline-offset: 0.2em;
      padding-block: var(--space-2);
    }
  }

  &__search {
    align-items: flex-end;
  }

  &__search > label,
  &__publication {
    flex: 1 1 13rem;
    min-inline-size: 0;
  }

  output,
  &__publication span,
  &__publication strong {
    display: block;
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
    max-block-size: 36dvh;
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

  @media (max-width: 32rem) {
    inline-size: calc(100vw - var(--space-5));
    max-inline-size: 100vw;
    max-block-size: calc(100dvh - var(--space-5));
    padding: var(--space-3);
    &--journal {
      block-size: calc(100dvh - var(--space-5));
    }
    h2 {
      font-size: clamp(1.25rem, 6.3vw, 1.5rem);
      gap: var(--space-2);
    }
    header {
      gap: var(--space-1);
    }
    &:lang(en) .ranking__views {
      grid-template-columns: 0.9fr 1fr 1.3fr;
    }
    &:lang(fr) .ranking__views {
      grid-template-columns: 1.1fr 1.2fr 0.85fr;
    }
  }
}
</style>
