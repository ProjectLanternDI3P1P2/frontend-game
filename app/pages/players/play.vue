<script setup lang="ts">
import ActiveSessionNotice from "~/features/player/components/ActiveSessionNotice.vue";
import CampHeroInventory from "~/features/player/components/CampHeroInventory.vue";
import CampScenery from "~/features/player/components/CampScenery.vue";
import HeroPortraitPlaceholder from "~/features/player/components/HeroPortraitPlaceholder.vue";
import HeroSheetView from "~/features/player/components/HeroSheetView.vue";
import PlayCodeModal from "~/features/player/components/PlayCodeModal.vue";
import {
  sessionAction,
  usePlayPreparation,
} from "~/features/player/composables/usePlayPreparation";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import { HERO_ROSTER_CAPACITY, type HeroSummary } from "~/features/player/types";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import { useToast } from "~/shared/composables/useToast";
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";

definePageMeta({ layout: "default", fullBleed: true, alias: ["/", "/home"] });
useHead({ title: "Camp" });

const route = useRoute();
const router = useRouter();
const codeAction = computed(() => {
  if (typeof route.query.seed === "string" || route.query.mode === "replay")
    return "replay";
  if (route.query.mode === "join") return "join";
  return undefined;
});
const tab = computed(() => (route.query.tab === "inventory" ? "inventory" : "sheet"));
const requestedHeroId = computed(() =>
  typeof route.query.hero === "string" ? route.query.hero : undefined,
);
const {
  heroes,
  selectedId,
  loading,
  loadError,
  load,
  message,
  pendingMode,
  busy,
  inviteCode,
  replaySeed,
  replayMode,
  depart,
  canDepart,
  resetFeedback,
  activeSessionId,
  resuming,
  resumeError,
  resume,
  clear,
} = usePlayPreparation();
const equipped = useHeroEquipment(() => heroes.value.map(({ id }) => id));
const viewedHero = computed(() => {
  const id = requestedHeroId.value ?? selectedId.value;
  return id ? heroes.value.find((hero) => hero.id === id) : heroes.value[0];
});
const roster = useTemplateRef<HTMLElement>("roster");
const { info, remove } = useToast();
let codeTrigger: HTMLElement | null = null;
let sessionToastId: string | undefined;

watch(
  [roster, () => viewedHero.value?.id],
  ([list]) => {
    list
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  },
  { flush: "post" },
);

function campLocation(
  hero: string | undefined,
  view = tab.value,
  mode?: "join" | "replay",
) {
  return router.resolve({
    path: PLAY_PATH,
    query: {
      hero,
      tab: view === "inventory" ? view : undefined,
      mode,
    },
  });
}

async function chooseHero(hero: HeroSummary) {
  if (busy.value) return;
  resetFeedback();
  await router.push(campLocation(hero.id).fullPath);
  if (sessionToastId) remove(sessionToastId);
  sessionToastId = hero.activeSession
    ? info(`Choose “${sessionAction(hero.activeSession.state)}” to continue.`, {
        title: `${hero.name} is in an active session`,
        duration: 5_000,
      })
    : undefined;
}

function showCode(mode: "join" | "replay", event: MouseEvent) {
  resetFeedback();
  codeTrigger = event.currentTarget as HTMLElement;
  return router.push(campLocation(requestedHeroId.value, tab.value, mode).fullPath);
}

function closeCode() {
  if (busy.value) return;
  const camp = campLocation(requestedHeroId.value);
  const previous = router.options.history.state.back;
  if (typeof previous === "string" && router.resolve(previous).name === camp.name) {
    const origin = router.resolve(previous);
    if (!origin.query.mode && !origin.query.seed) {
      router.back();
      return;
    }
  }
  return router.replace(camp.fullPath);
}

watch(
  codeAction,
  (mode) => {
    if (mode) return;
    if (!activeSessionId.value) resetFeedback();
    codeTrigger?.focus();
    codeTrigger = null;
  },
  { flush: "post" },
);

async function afterDeletion() {
  await load();
  await router.replace(campLocation(undefined).fullPath);
}

function onHeroRenamed(id: string, name: string) {
  const hero = heroes.value.find((entry) => entry.id === id);
  if (hero) hero.name = name;
}
</script>

<template>
  <div
    class="camp layout-container"
    :class="{ 'camp--inventory': tab === 'inventory' && viewedHero }"
    :inert="Boolean(codeAction) && !loading && !loadError"
  >
    <CampScenery class="camp__scenery" view="room" />
    <h1 class="visually-hidden">Camp</h1>
    <p v-if="loading" aria-live="polite">Loading your heroes…</p>
    <div v-else-if="loadError" class="camp__notice" role="alert">
      <p>{{ loadError }}</p>
      <UiButton :size="ButtonSize.SM" @click="load">Retry</UiButton>
    </div>
    <template v-else>
      <div class="camp__workspace">
        <section class="camp__roster" aria-labelledby="camp-roster-title">
          <h2 id="camp-roster-title">
            My heroes <small>{{ heroes.length }}/{{ HERO_ROSTER_CAPACITY }}</small>
          </h2>
          <ul v-if="heroes.length" ref="roster" class="camp__heroes scroll-pane">
            <li v-for="hero in heroes" :key="hero.id">
              <button
                type="button"
                class="camp__hero"
                :aria-pressed="hero.id === viewedHero?.id"
                :disabled="busy"
                @click="chooseHero(hero)"
              >
                <HeroPortraitPlaceholder
                  class="camp__hero-thumbnail"
                  :class-code="hero.classCode"
                  :appearance="hero.appearance"
                  :equipment="equipped[hero.id]"
                />
                <span class="camp__hero-label">
                  <strong :title="hero.name">{{ hero.name }}</strong>
                  <small>{{
                    hero.activeSession ? "In session" : `Level ${hero.level}`
                  }}</small>
                </span>
              </button>
            </li>
          </ul>
          <UiButton
            v-if="heroes.length < HERO_ROSTER_CAPACITY"
            class="camp__create"
            to="/players/me/heroes/new"
            :size="ButtonSize.SM"
            :variant="ButtonVariant.SECONDARY"
            >Create a hero</UiButton
          >
        </section>
        <section
          v-if="viewedHero"
          class="camp__hero-space"
          aria-label="Selected hero workspace"
        >
          <nav class="camp__tabs" aria-label="Hero views">
            <NuxtLink
              :to="campLocation(viewedHero.id, 'sheet').fullPath"
              :aria-current="tab === 'sheet' ? 'page' : undefined"
              >Hero sheet</NuxtLink
            >
            <NuxtLink
              :to="campLocation(viewedHero.id, 'inventory').fullPath"
              :aria-current="tab === 'inventory' ? 'page' : undefined"
              >Inventory</NuxtLink
            >
          </nav>
          <div
            :key="`${viewedHero.id}:${tab}`"
            class="camp__hero-view"
            :class="tab === 'inventory' ? 'camp__hero-view--inventory' : 'scroll-pane'"
          >
            <CampHeroInventory
              v-if="tab === 'inventory'"
              :key="viewedHero.id"
              :hero="viewedHero"
            />
            <HeroSheetView
              v-else
              :key="viewedHero.id"
              player-id="me"
              :hero-id="viewedHero.id"
              @deleted="afterDeletion"
              @renamed="onHeroRenamed(viewedHero.id, $event)"
            />
          </div>
        </section>
        <section v-else class="camp__empty">
          <h2>{{ heroes.length ? "Hero unavailable" : "No heroes yet" }}</h2>
          <p>
            {{
              heroes.length
                ? "Choose another hero from the roster."
                : "Create a hero to prepare your first run."
            }}
          </p>
        </section>
      </div>

      <section
        v-if="viewedHero || codeAction"
        class="camp__departure"
        aria-labelledby="camp-departure-title"
      >
        <div
          v-if="!codeAction && (message || activeSessionId)"
          class="camp__feedback scroll-pane"
        >
          <ActiveSessionNotice
            v-if="activeSessionId"
            :resuming="resuming"
            :error="resumeError"
            @resume="resume"
            @dismiss="clear"
          />
          <p v-if="message" class="camp__notice" role="alert">{{ message }}</p>
        </div>
        <div class="camp__departure-bar">
          <div class="camp__departure-intro">
            <div class="camp__passage">
              <CampScenery view="passage" />
            </div>
            <h2 id="camp-departure-title">Dungeon departure</h2>
          </div>
          <div class="camp__actions">
            <UiButton
              v-if="viewedHero?.activeSession"
              :size="ButtonSize.SM"
              :busy="resuming"
              :disabled="busy && !resuming"
              @click="resume(viewedHero.activeSession.id)"
            >
              {{ sessionAction(viewedHero.activeSession.state) }}
            </UiButton>
            <template v-else>
              <UiButton
                :size="ButtonSize.SM"
                :busy="pendingMode === 'solo'"
                :disabled="!canDepart(viewedHero)"
                data-cy="enter-dungeon"
                aria-label="Play solo"
                @click="depart('solo', viewedHero)"
              >
                <span class="camp__action-label">Play solo</span>
                <span class="camp__action-short" aria-hidden="true">Solo</span>
              </UiButton>
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.SECONDARY"
                :busy="pendingMode === 'create'"
                :disabled="!canDepart(viewedHero)"
                data-cy="create-lobby"
                aria-label="Create a multiplayer lobby"
                @click="depart('create', viewedHero)"
              >
                <span class="camp__action-label">Create lobby</span>
                <span class="camp__action-short" aria-hidden="true">Host</span>
              </UiButton>
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                aria-label="Join a lobby"
                aria-haspopup="dialog"
                @click="showCode('join', $event)"
              >
                <span class="camp__action-label">Join a lobby</span>
                <span class="camp__action-short" aria-hidden="true">Join</span>
              </UiButton>
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                aria-label="Replay a dungeon"
                aria-haspopup="dialog"
                @click="showCode('replay', $event)"
              >
                <span class="camp__action-label">Replay a dungeon</span>
                <span class="camp__action-short" aria-hidden="true">Replay</span>
              </UiButton>
            </template>
          </div>
        </div>
      </section>
      <PlayCodeModal
        v-if="codeAction"
        :key="codeAction"
        v-model:invite="inviteCode"
        v-model:seed="replaySeed"
        v-model:replay-mode="replayMode"
        :kind="codeAction"
        :busy="busy"
        :enabled="canDepart(viewedHero)"
        @submit="depart(codeAction, viewedHero)"
        @close="closeCode"
      >
        <template #feedback>
          <ActiveSessionNotice
            v-if="activeSessionId"
            :resuming="resuming"
            :error="resumeError"
            @resume="resume"
            @dismiss="clear"
          />
          <p v-if="message" class="camp__notice" role="alert">{{ message }}</p>
        </template>
      </PlayCodeModal>
    </template>
  </div>
</template>

<style scoped lang="scss">
.camp {
  position: relative;
  display: flex;
  min-block-size: 0;
  min-inline-size: 0;
  flex-direction: column;
  isolation: isolate;
  gap: clamp(var(--space-2), 1.6dvh, var(--space-4));
  padding-block: clamp(var(--space-2), 2dvh, var(--space-5));

  & > &__scenery {
    z-index: -1;
    inset-inline: 50% auto;
    inline-size: 100vw;
    translate: -50% 0;
  }

  h2 {
    font-size: var(--font-size-xl);
  }
  small {
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  &__workspace {
    display: grid;
    flex: 1;
    min-block-size: 0;
    isolation: isolate;
    gap: var(--space-3);
    grid-template-rows: auto minmax(0, 1fr);

    @include bp.from("lg") {
      grid-template-columns: minmax(12rem, 0.75fr) minmax(0, 3fr);
      grid-template-rows: minmax(0, 1fr);
    }
  }

  &__roster,
  &__departure,
  &__empty {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: color-mix(in srgb, var(--color-surface-raised) 94%, transparent);
    box-shadow: var(--frame-strong);
  }

  &__roster {
    min-block-size: 0;
    gap: var(--space-2);
    padding: var(--space-2);
    align-items: center;
    grid-template-areas: "title create" "heroes heroes";
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto minmax(0, 1fr);

    @include bp.from("lg") {
      grid-template-areas: "title" "heroes" "create";
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      align-items: stretch;
      padding: var(--space-3);
    }
  }
  &__roster h2 {
    display: flex;
    grid-area: title;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-2);
    font-size: var(--font-size-lg);
  }

  &__create {
    grid-area: create;
    justify-self: start;
  }

  &__heroes {
    display: grid;
    grid-area: heroes;
    grid-auto-flow: column;
    grid-auto-columns: minmax(8.5rem, max-content);
    width: 100%;
    padding: var(--pixel);
    margin: 0;
    gap: var(--space-2);
    list-style: none;

    @include bp.from("lg") {
      grid-auto-flow: row;
      grid-auto-columns: auto;
      grid-template-columns: minmax(0, 1fr);
      align-content: start;
    }
  }

  &__hero {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-height: 3rem;
    width: 100%;
    padding: var(--space-2);
    border: 0;
    background: var(--color-surface-overlay);
    box-shadow: var(--frame-subtle);
    color: var(--color-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  &__hero[aria-pressed="true"],
  &__hero:hover {
    box-shadow: var(--frame-accent);
  }
  &__hero-label {
    display: grid;
    min-width: 0;
  }
  &__hero-label strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__hero-thumbnail {
    flex: none;
    inline-size: 2.25rem;
    block-size: 2.25rem;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);

    :deep(.hero-sprite) {
      /* Fit the 48×40 armed frame at the same scale as the unarmed frame. */
      block-size: calc(100% * 40 / 48);
      inline-size: auto;
    }
  }
  &__hero-space {
    display: grid;
    min-width: 0;
    min-block-size: 0;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-2);
    background: color-mix(in srgb, var(--color-surface-base) 85%, transparent);
    box-shadow: var(--frame-subtle);
  }

  &__hero-view {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    padding: var(--space-2);
  }

  &__hero-view--inventory {
    min-block-size: 0;
    min-inline-size: 0;
    grid-template-rows: minmax(0, 1fr);
    align-content: stretch;
    overflow: clip;
  }

  &__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    border-bottom: 1px solid var(--color-border-accent);
    background: var(--color-surface-raised);
  }

  &__tabs a {
    padding: var(--space-2) var(--space-3);
    border-bottom: 2px solid transparent;
    color: var(--color-text-muted);
    text-decoration: none;
  }

  &__tabs a[aria-current="page"] {
    border-color: var(--color-text-highlight);
    color: var(--color-text-highlight);
    font-weight: var(--font-weight-bold);
  }

  &__departure {
    flex: none;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    background:
      linear-gradient(90deg, rgb(71 38 29 / 62%), transparent 58%),
      var(--color-surface-raised);
  }

  &__departure-bar,
  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  &__departure-bar {
    justify-content: space-between;
  }

  &__departure-intro {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  &__passage {
    position: relative;
    display: none;
    inline-size: 7rem;
    block-size: 4.25rem;
    box-shadow: var(--frame-subtle);

    @media (min-width: 64rem) and (min-height: 42rem) {
      display: block;
    }
  }

  &__action-short {
    display: none;
  }

  &__feedback {
    max-block-size: 24dvh;
    padding: var(--pixel);
  }

  &__empty {
    display: block;
    overflow: auto;
  }

  @media (max-width: 41rem) {
    &__departure-intro {
      display: contents;
    }

    &__roster h2 {
      font-size: 1.125rem;
    }
    &__create {
      padding-inline: var(--space-2);
    }

    &__hero {
      min-block-size: 2.5rem;
      padding: var(--space-1);
    }
    &__departure h2 {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    &__actions {
      display: grid;
      inline-size: 100%;
      grid-template-columns: repeat(2, minmax(0, 1fr));

      :deep(.ui-button) {
        min-inline-size: 0;
        padding-inline: var(--space-2);
        line-height: 1.1;
      }
    }
  }

  @media (max-width: 28rem) {
    &__actions {
      display: flex;
      flex-wrap: nowrap;
      gap: var(--space-1);
    }
    &__actions :deep(.ui-button) {
      flex: 1 1 0;
      padding-inline: var(--space-1);
      font-size: var(--font-size-sm);
    }
    &__action-label {
      display: none;
    }
    &__action-short {
      display: inline;
    }
  }
  &__notice {
    padding: var(--space-3);
    box-shadow: var(--frame-danger);
  }

  @media (width < 64rem) and (height <= 42rem) {
    &--inventory &__roster {
      grid-template: "heroes create" auto / minmax(0, 1fr) auto;
      padding: var(--space-1);
    }

    &--inventory &__roster h2 {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }

  @media (40rem <= width < 64rem) and (height <= 30rem) {
    &--inventory &__workspace {
      grid-template: minmax(0, 1fr) / 10rem minmax(0, 1fr);
    }

    &--inventory &__roster {
      grid-template: "heroes" minmax(0, 1fr) "create" auto / minmax(0, 1fr);
    }

    &--inventory &__heroes {
      grid-auto-flow: row;
      grid-auto-columns: auto;
      align-content: start;
    }

    &--inventory &__departure h2 {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
}
</style>
