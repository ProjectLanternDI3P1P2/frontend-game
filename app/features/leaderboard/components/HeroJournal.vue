<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import UiInput, { InputType } from "~/shared/ui/UiInput.vue";
import UiSelect, { type SelectOption } from "~/shared/ui/UiSelect.vue";
import {
  useLeaderboardApi,
  type AchievementScope,
  type AchievementsPage,
  type StatisticsPage,
} from "../api/leaderboardApi";
import { achievementSummary, type AchievementFilters } from "../achievements";
import { families } from "../journal";
import type { RankingLocale } from "../messages";
import { displayTime, rankingLabels } from "../ranking";
import { usePrivateRead } from "../usePrivateRead";
import HeroStatistics from "./HeroStatistics.vue";
import HeroAchievements from "./HeroAchievements.vue";
import AchievementScopes from "./AchievementScopes.vue";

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
const familyOptions = ref<SelectOption[]>([]);

const chosenScope = ref<AchievementScope>("hero");
const noHero = computed(() => heroes.value?.length === 0);
const scope = computed<AchievementScope>(() => {
  if (props.view === "statistics") return "hero";
  return noHero.value ? "player" : chosenScope.value;
});

// Account grants are independent of the roster. A failed hero request must
// leave the account view usable, and changing heroes must not reload it.
const account = usePrivateRead((signal) =>
  props.view === "achievements" ? api.getAccountAchievements(signal) : undefined,
);
const personal = usePrivateRead<AchievementsPage | StatisticsPage>((signal) => {
  if (!hero.value) return;
  return props.view === "statistics"
    ? api.getStatistics(hero.value.id, Number(category.value), props.locale, signal)
    : api.getAchievements(hero.value.id, signal);
});
const summaries = computed(() => {
  const publication = personal.data.value;
  return {
    hero: achievementSummary(
      publication && !("category" in publication) ? publication.items : [],
    ),
    player: achievementSummary(account.data.value?.items ?? []),
  };
});
const current = computed(() => (scope.value === "player" ? account : personal));
const page = computed(() => current.value.data.value);
const failed = computed(() => current.value.failed.value);
const reload = () => current.value.reload();

function initialFilters(): AchievementFilters {
  return { search: "", status: "all", order: "default" };
}
const selections = reactive({
  statistics: initialFilters(),
  hero: initialFilters(),
  player: initialFilters(),
});
const filters = computed(() =>
  props.view === "statistics" ? selections.statistics : selections[scope.value],
);
const orders = computed(() => [
  { label: t.value.defaultOrder, value: "default" },
  { label: t.value.rarityOrder, value: "rarity" },
]);

watch(personal.data, (publication) => {
  // Retain only public menu labels while switching between families.
  if (publication && "category" in publication)
    familyOptions.value = families(publication.items);
});
watch(
  () => props.view,
  () => {
    focusNumber.value = undefined;
  },
);
const statuses = computed(() => {
  const states = ["all", "unlocked", "locked"] as const;
  const options = states.map((value) => ({
    value: String(value),
    label: t.value[value],
  }));
  if (
    filters.value.status === "retired" ||
    (page.value &&
      !("category" in page.value) &&
      page.value.items.some((item) => item.retired))
  ) {
    options.push({ value: "retired", label: t.value.retired });
  }
  return options;
});
watch(hero, () => {
  selections.hero = initialFilters();
  focusNumber.value = undefined;
});
function openFamily(id: string | number, number?: number) {
  selections.statistics.search = "";
  focusNumber.value = number;
  category.value = String(id);
}
</script>

<template>
  <div class="journal">
    <AchievementScopes
      v-if="view === 'achievements'"
      :locale="locale"
      :scope="scope"
      :summaries="summaries"
      :no-hero="noHero"
      @select="chosenScope = $event"
    />
    <p v-if="scope === 'hero' && rosterFailed" role="alert">
      {{ t.failedHero }}
      <UiButton :size="ButtonSize.SM" @click="reloadRoster">{{ t.retry }}</UiButton>
    </p>
    <output v-else-if="scope === 'hero' && !heroes" :aria-label="t.hero">{{
      t.loadingHero
    }}</output>
    <output v-else-if="scope === 'hero' && !hero" :aria-label="t.hero">{{
      t.noHeroes
    }}</output>
    <template v-else>
      <div
        class="journal__controls"
        :class="{
          'journal__controls--hero': view === 'achievements' && scope === 'hero',
        }"
      >
        <UiSelect
          v-if="scope === 'hero'"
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
        <template v-else>
          <UiSelect
            id="journal-status"
            v-model="filters.status"
            :label="t.status"
            :options="statuses"
          />
          <UiSelect
            id="journal-order"
            v-model="filters.order"
            :label="t.sort"
            :options="orders"
          />
        </template>
        <UiInput
          id="journal-search"
          v-model="filters.search"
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
        :key="scope + filters.status + filters.order + filters.search"
        class="journal__results"
        :aria-label="t[view]"
      >
        <div class="journal__publication">
          <time v-if="page.asOf" :datetime="page.asOf"
            ><span>{{ t.published }}</span> {{ displayTime(page.asOf, locale) }}</time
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
          :search="filters.search"
          :focus-number="focusNumber"
          @focused="focusNumber = undefined"
          @open-family="openFamily"
        />
        <HeroAchievements
          v-else
          :items="page.items"
          :locale="locale"
          :scope="scope"
          :filters="filters"
          :rarest="summaries[scope].rarest"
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

    @media (min-width: 44.01rem) {
      &--hero {
        grid-template-columns: 1.2fr 0.8fr 0.9fr 1.1fr;
      }
    }
    @media (max-width: 44rem) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      &:not(.journal__controls--hero) > :last-child {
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
    &__publication time {
      font-size: var(--font-size-xs);
    }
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
