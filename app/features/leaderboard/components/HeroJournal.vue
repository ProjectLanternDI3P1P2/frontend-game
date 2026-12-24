<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import UiInput, { InputType } from "~/shared/ui/UiInput.vue";
import UiSelect, { type SelectOption } from "~/shared/ui/UiSelect.vue";
import {
  useLeaderboardApi,
  type AchievementsPage,
  type StatisticsPage,
} from "../api/leaderboardApi";
import { families } from "../journal";
import type { RankingLocale } from "../messages";
import { displayTime, rankingLabels } from "../ranking";
import { usePrivateRead } from "../usePrivateRead";
import HeroStatistics from "./HeroStatistics.vue";
import HeroAchievements from "./HeroAchievements.vue";

const props = defineProps<{
  view: "statistics" | "achievements";
  locale: RankingLocale;
  preferredHeroId?: string;
}>();
const t = computed(() => rankingLabels(props.locale, "all-time"));
const player = usePlayerApi();
const api = useLeaderboardApi();
const {
  data: heroes,
  failed: rosterFailed,
  reload: reloadRoster,
} = usePrivateRead((signal) => player.listHeroes(undefined, signal));

// Keep the journal independent of both ranking filters and game selection.
// Only option indexes enter the DOM, never the owner's private identifiers.
const selection = ref<string>();
const heroOptions = computed(() =>
  (heroes.value ?? []).map((hero, index) => ({
    value: String(index),
    label: `${hero.name} · ${t.value.classLabel(hero.classCode)}`,
  })),
);
const heroIndex = computed(() => {
  const roster = heroes.value ?? [];
  const inRun = roster.findIndex((hero) => hero.id === props.preferredHeroId);
  const preferred = inRun >= 0 ? inRun : roster.findIndex((hero) => hero.isSelected);
  return selection.value ?? String(Math.max(0, preferred));
});
const hero = computed(() => heroes.value?.[Number(heroIndex.value)]);

const category = ref("1");
const focusNumber = ref<number>();
const search = ref("");
const status = ref("all");
const familyOptions = ref<SelectOption[]>([]);
const {
  data: page,
  failed,
  reload,
} = usePrivateRead<AchievementsPage | StatisticsPage>((signal) => {
  if (!hero.value) return;
  return props.view === "statistics"
    ? api.getStatistics(hero.value.id, Number(category.value), props.locale, signal)
    : api.getAchievements(hero.value.id, signal);
});
watch(page, (publication) => {
  // Retain only public menu labels while switching between families.
  if (publication && "category" in publication)
    familyOptions.value = families(publication.items);
});
watch(
  () => props.view,
  () => {
    search.value = "";
    focusNumber.value = undefined;
  },
);
const statuses = computed(() => {
  const filters = ["all", "unlocked", "locked"] as const;
  const options = filters.map((value) => ({
    value: String(value),
    label: t.value[value],
  }));
  if (
    page.value &&
    !("category" in page.value) &&
    page.value.items.some((item) => item.retired)
  ) {
    options.push({ value: "retired", label: t.value.retired });
  }
  return options;
});
watch(hero, () => {
  status.value = "all";
  focusNumber.value = undefined;
});
function openFamily(id: string | number, number?: number) {
  search.value = "";
  focusNumber.value = number;
  category.value = String(id);
}
</script>

<template>
  <div class="journal">
    <p v-if="rosterFailed" role="alert">
      {{ t.failedHero }}
      <UiButton :size="ButtonSize.SM" @click="reloadRoster">{{ t.retry }}</UiButton>
    </p>
    <output v-else-if="!heroes" :aria-label="t.hero">{{ t.loadingHero }}</output>
    <output v-else-if="!hero" :aria-label="t.hero">{{ t.noHeroes }}</output>
    <template v-else>
      <div class="journal__controls">
        <UiSelect
          id="journal-hero"
          :label="t.hero"
          :model-value="heroIndex"
          :options="heroOptions"
          @update:model-value="selection = $event"
        />
        <UiSelect
          v-if="view === 'statistics'"
          id="journal-family"
          :model-value="category"
          :disabled="!familyOptions.length"
          :label="t.family"
          :options="familyOptions"
          @update:model-value="openFamily"
        />
        <UiSelect
          v-else
          id="journal-status"
          v-model="status"
          :label="t.status"
          :options="statuses"
        />
        <UiInput
          id="journal-search"
          v-model="search"
          :type="InputType.SEARCH"
          :label="view === 'statistics' ? t.allFamilies : t.searchAchievements"
          :max-length="128"
          autocomplete="off"
        />
      </div>
      <p v-if="failed" role="alert">
        {{ t.failedPage }}
        <UiButton :size="ButtonSize.SM" @click="reload">{{ t.retry }}</UiButton>
      </p>
      <output v-else-if="!page" :aria-label="t[view]">{{ t.loadingPage }}</output>
      <!-- Tab reaches the native refresh button inside the scrollable results.
           Page Up/Down then scroll the journal, including read-only lists. -->
      <section
        v-else
        :key="status + search"
        class="journal__results"
        :aria-label="t[view]"
      >
        <div class="journal__publication">
          <time v-if="page.asOf" :datetime="page.asOf"
            ><span>{{ t.published }} </span>{{ displayTime(page.asOf, locale) }}</time
          >
          <UiButton
            :size="ButtonSize.SM"
            :variant="ButtonVariant.GHOST"
            @click="reload"
            >{{ t.refresh }}</UiButton
          >
        </div>
        <HeroStatistics
          v-if="'category' in page"
          :page="page"
          :locale="locale"
          :search="search"
          :focus-number="focusNumber"
          @focused="focusNumber = undefined"
          @open-family="openFamily"
        />
        <HeroAchievements
          v-else
          :items="page.items"
          :locale="locale"
          :search="search"
          :status="status"
        />
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.journal {
  flex: 1;
  min-block-size: 15rem;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;

  &__controls {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: end;
    gap: var(--space-3);

    @media (max-width: 44rem) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      > :last-child {
        grid-column: 1 / -1;
      }
    }

    & > * {
      min-inline-size: 0;
    }
  }

  &__results {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-block-size: 13rem;
    gap: var(--space-3);
    overflow: auto;
    padding: var(--space-1);

    > * {
      flex: none;
    }
    :deep(ul) {
      margin: 0;
      padding: 0;
      line-height: var(--line-height-tight);
      // Suppress only the bullet, preserving native list semantics.
      li::marker {
        content: "";
      }
    }
  }

  &__publication {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    column-gap: var(--space-2);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);

    time {
      margin-inline-end: auto;
    }
  }
  @media (max-width: 32rem) {
    gap: var(--space-2);
    &__publication time span {
      display: none;
    }
    &__controls :deep(select) {
      padding-inline: var(--space-2);
      font-size: var(--font-size-sm);
      text-overflow: ellipsis;
    }
  }
  output,
  [role="alert"] {
    padding: var(--space-4);
    text-align: center;
  }
}
</style>
