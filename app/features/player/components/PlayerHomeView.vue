<script setup lang="ts">
import DungeonHall from "~/components/DungeonHall.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { usePlayerApi } from "../api/playerApi";
import { PlayerHubClient, playerHubUrl } from "../api/playerHub";
import { useQuickRun } from "../composables/useQuickRun";
import { HERO_ROSTER_CAPACITY, type HeroSummary } from "../types";
import { findSelectedHeroId } from "../utils/selectedHero";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import NewGamePlusBadge from "./NewGamePlusBadge.vue";

const playerId = ref("me");
const heroesPath = `/players/${playerId.value}/heroes`;
const heroes = ref<HeroSummary[]>([]);
const equipped = useHeroEquipment(() => heroes.value.map(({ id }) => id));
const shownId = ref<string | null>(null);
const loading = ref(true);
const error = ref("");

const shown = computed(
  () => heroes.value.find((hero) => hero.id === shownId.value) ?? heroes.value[0],
);

const config = useRuntimeConfig();
let hub: PlayerHubClient | null = null;
const quickRun = useQuickRun(playerId, {
  hub: () =>
    (hub ??= new PlayerHubClient(
      playerHubUrl(config.public.apiGatewayUrl),
      () => undefined,
    )),
  navigate: (path) => navigateTo(path),
});

async function loadHeroes() {
  loading.value = true;
  error.value = "";
  try {
    heroes.value = await usePlayerApi().listHeroes(playerId.value);
    shownId.value = findSelectedHeroId(heroes.value);
  } catch (cause) {
    error.value =
      cause instanceof Error ? cause.message : "Unable to load your heroes.";
  } finally {
    loading.value = false;
  }
}

/** Shows a hero, and makes it the selected one unless a run already holds it. */
async function choose(hero: HeroSummary) {
  shownId.value = hero.id;
  quickRun.error.value = "";
  if (hero.isSelected || hero.isEngagedInActiveSession) return;
  try {
    await usePlayerApi().selectHero(playerId.value, hero.id);
    for (const other of heroes.value) other.isSelected = other.id === hero.id;
  } catch (cause) {
    quickRun.error.value =
      cause instanceof Error ? cause.message : "Unable to select this hero.";
  }
}

onMounted(loadHeroes);
onBeforeUnmount(() => void hub?.disconnect());
</script>

<template>
  <div class="player-home">
    <DungeonHall class="player-home__hall" torches>
      <EquippedHero
        v-if="shown"
        :key="shown.id"
        class="player-home__hero"
        :class-code="shown.classCode"
        :appearance="shown.appearance"
        :equipped="equipped[shown.id]"
        :scale="6"
        animated
        :label="`${shown.name}, ${shown.classCode}`"
      />
    </DungeonHall>

    <div class="layout-container player-home__content">
      <section class="player-home__pitch" aria-live="polite">
        <h1>Choose your hero</h1>
        <p v-if="loading">Loading heroes…</p>
        <div v-else-if="error" class="player-home__error" role="alert">
          <p>{{ error }}</p>
          <UiButton @click="loadHeroes">Retry</UiButton>
        </div>
        <template v-else-if="shown">
          <p class="player-home__name">{{ shown.name }}</p>
          <p class="player-home__facts">
            <span class="player-home__class">{{ shown.classCode }}</span> level
            {{ shown.level }}, {{ shown.maximumHealth }} HP
            <NewGamePlusBadge :dungeon-level="shown.dungeonLevel" />
          </p>
          <!-- Through a lobby: only Player's start brings the hero into the run, to fight. -->
          <UiButton
            :size="ButtonSize.LG"
            :busy="quickRun.entering.value"
            data-cy="enter-dungeon"
            @click="quickRun.enter(shown)"
          >
            {{ shown.activeSession ? "Resume the run" : "Enter the dungeon" }}
          </UiButton>
          <p v-if="quickRun.error.value" class="player-home__refusal" role="alert">
            {{ quickRun.error.value }}
          </p>
          <div class="player-home__more">
            <NuxtLink :to="`${heroesPath}/${shown.id}`">Hero sheet</NuxtLink>
            <NuxtLink :to="`${heroesPath}/${shown.id}/inventory`">Inventory</NuxtLink>
            <NuxtLink to="/players/play">Replay a dungeon code</NuxtLink>
          </div>
        </template>
        <template v-else>
          <p>The hall is empty. Create your first hero to go down.</p>
          <UiButton :to="`${heroesPath}/new`" :size="ButtonSize.LG">
            Create a hero
          </UiButton>
        </template>
      </section>

      <ul v-if="heroes.length" class="player-home__roster" aria-label="Your heroes">
        <li v-for="hero in heroes" :key="hero.id">
          <button
            type="button"
            class="player-home__pick"
            :aria-pressed="hero.id === shown?.id"
            @click="choose(hero)"
          >
            <EquippedHero
              :class-code="hero.classCode"
              :appearance="hero.appearance"
              :equipped="equipped[hero.id]"
              :animated="false"
              :scale="2"
            />
            <span class="player-home__pick-copy">
              <strong>{{ hero.name }}</strong>
              <small>
                {{
                  hero.isEngagedInActiveSession
                    ? "In a run"
                    : hero.isSelected
                      ? "Selected"
                      : `Level ${hero.level}`
                }}
                <NewGamePlusBadge :dungeon-level="hero.dungeonLevel" />
              </small>
            </span>
          </button>
        </li>
        <li v-if="heroes.length < HERO_ROSTER_CAPACITY" class="player-home__create">
          <UiButton :to="`${heroesPath}/new`" :variant="ButtonVariant.GHOST">
            Create a hero
          </UiButton>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped lang="scss">
.player-home {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;

  @include bp.from("lg") {
    min-block-size: max(40rem, calc(100svh - 8.5rem));
  }

  &__hall {
    block-size: 20rem;

    @include bp.from("lg") {
      --hall-light-x: 68%;
      --hall-pixel: 5px;

      position: absolute;
      inset: 0 0 8.5rem;
      block-size: auto;
    }
  }

  &__hero {
    margin-block-end: 3.5rem;

    @include bp.from("lg") {
      position: absolute;
      inset-inline-start: 68%;
      inset-block-end: 5.5rem;
      margin: 0;
      translate: -50% 0;
    }
  }

  &__content {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-6);
    padding-block: var(--space-5);
  }

  &__pitch {
    display: grid;
    flex: 1;
    align-content: center;
    justify-items: start;
    gap: var(--space-3);
    max-inline-size: 28rem;

    h1 {
      color: var(--color-text-muted);
      font-size: var(--font-size-lg);
    }

    p {
      margin: 0;
    }
  }

  &__name {
    display: -webkit-box;
    max-inline-size: 100%;
    overflow: hidden;
    font-family: var(--font-family-display);
    font-size: var(--font-size-3xl);
    line-height: 0.9;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  &__facts {
    margin-block-end: var(--space-3) !important;
    font-size: 1.1875rem;
  }

  &__class {
    text-transform: capitalize;
  }

  &__refusal {
    color: var(--color-danger);
  }

  &__more {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-5);

    a {
      display: inline-flex;
      min-block-size: 2.75rem;
      align-items: center;
      color: var(--color-text-primary);

      &:hover {
        color: var(--color-text-highlight);
      }
    }
  }

  &__error {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
  }

  &__roster {
    display: flex;
    gap: var(--space-4);
    margin: 0;
    padding: var(--pixel);
    overflow-x: auto;
    list-style: none;
  }

  &__create {
    display: grid;
    flex: none;
    align-items: center;
  }

  &__pick {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    inline-size: 12.5rem;
    block-size: 6rem;
    border: 0;
    padding: var(--space-2) var(--space-3);
    background-color: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);
    text-align: start;
    cursor: pointer;

    &:hover {
      background-color: var(--color-surface-overlay);
    }

    &[aria-pressed="true"] {
      background-color: var(--color-surface-overlay);
      box-shadow: var(--frame-accent);
    }

    &:focus-visible {
      outline-offset: -6px;
    }
  }

  &__pick-copy {
    display: grid;
    min-inline-size: 0;

    strong {
      overflow: hidden;
      font-family: var(--font-family-display);
      font-size: 1.25rem;
      font-weight: var(--font-weight-regular);
      line-height: var(--line-height-tight);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    small {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
    }
  }
}
</style>
