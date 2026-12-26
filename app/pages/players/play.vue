<script setup lang="ts">
import ActiveSessionNotice from "~/features/player/components/ActiveSessionNotice.vue";
import HeroPortraitPlaceholder from "~/features/player/components/HeroPortraitPlaceholder.vue";
import HeroSheetView from "~/features/player/components/HeroSheetView.vue";
import PlayCodeForm from "~/features/player/components/PlayCodeForm.vue";
import {
  sessionAction,
  usePlayPreparation,
} from "~/features/player/composables/usePlayPreparation";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import { HERO_ROSTER_CAPACITY } from "~/features/player/types";
import HeroInventoryView from "~/features/reward/components/HeroInventoryView.vue";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";

definePageMeta({ layout: "default", alias: ["/", "/home"] });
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
const campReturn = computed(
  () =>
    router.resolve({
      path: PLAY_PATH,
      query: {
        hero: requestedHeroId.value,
        tab: tab.value === "inventory" ? "inventory" : undefined,
        mode: codeAction.value,
      },
    }).fullPath,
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
} = usePlayPreparation(() => campReturn.value);
const equipped = useHeroEquipment(() => heroes.value.map(({ id }) => id));
const viewedHero = computed(() => {
  const id = requestedHeroId.value ?? selectedId.value;
  return id ? heroes.value.find((hero) => hero.id === id) : heroes.value[0];
});
const createHeroPath = computed(
  () =>
    router.resolve({
      path: "/players/me/heroes/new",
      query: {
        from: "play",
        returnTo: requestedHeroId.value
          ? campLocation(undefined, tab.value, codeAction.value).fullPath
          : campReturn.value,
      },
    }).fullPath,
);
const codePanel = useTemplateRef<HTMLElement>("codePanel");

function campLocation(
  hero: string | undefined,
  view = tab.value,
  mode: "join" | "replay" | null | undefined = codeAction.value,
) {
  return router.resolve({
    path: PLAY_PATH,
    query: {
      hero,
      tab: view === "inventory" ? view : undefined,
      mode: mode ?? undefined,
    },
  });
}

async function chooseHero(id: string) {
  if (busy.value) return;
  resetFeedback();
  await router.push(campLocation(id).fullPath);
}

async function showCode(mode: "join" | "replay" | null) {
  resetFeedback();
  await router.replace(campLocation(requestedHeroId.value, tab.value, mode).fullPath);
  await nextTick();
  if (mode) codePanel.value?.querySelector("input")?.focus();
}

async function afterDeletion() {
  await load();
  await router.replace(campLocation(undefined).fullPath);
}
</script>

<template>
  <div class="camp">
    <h1>Camp</h1>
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
          <ul v-if="heroes.length" class="camp__heroes">
            <li v-for="hero in heroes" :key="hero.id">
              <button
                type="button"
                class="camp__hero"
                :aria-pressed="hero.id === viewedHero?.id"
                :disabled="busy"
                @click="chooseHero(hero.id)"
              >
                <HeroPortraitPlaceholder
                  :class-code="hero.classCode"
                  :appearance="hero.appearance"
                  :equipment="equipped[hero.id]"
                />
                <span>
                  <strong>{{ hero.name }}</strong>
                  <small>{{
                    hero.activeSession ? "In session" : `Level ${hero.level}`
                  }}</small>
                </span>
              </button>
            </li>
          </ul>
          <UiButton
            v-if="heroes.length < HERO_ROSTER_CAPACITY"
            :to="createHeroPath"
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
          <template v-if="tab === 'inventory'">
            <h2>{{ viewedHero.name }}</h2>
            <HeroInventoryView
              :key="viewedHero.id"
              :hero-id="viewedHero.id"
              :hero="viewedHero"
            />
          </template>
          <HeroSheetView
            v-else
            :key="viewedHero.id"
            player-id="me"
            :hero-id="viewedHero.id"
            :return-to="campReturn"
            @deleted="afterDeletion"
          />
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
        :class="{
          'camp__departure--expanded': codeAction || message || activeSessionId,
        }"
        aria-labelledby="camp-departure-title"
      >
        <ActiveSessionNotice
          v-if="activeSessionId"
          :resuming="resuming"
          :error="resumeError"
          @resume="resume"
          @dismiss="clear"
        />
        <p v-if="message" class="camp__notice" role="alert">{{ message }}</p>
        <div class="camp__departure-bar">
          <h2 id="camp-departure-title">Dungeon departure</h2>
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
                @click="depart('solo', viewedHero)"
                >Play solo</UiButton
              >
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.SECONDARY"
                :busy="pendingMode === 'create'"
                :disabled="!canDepart(viewedHero)"
                data-cy="create-lobby"
                @click="depart('create', viewedHero)"
                >Create a multiplayer lobby</UiButton
              >
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="showCode('join')"
                >Join a lobby</UiButton
              >
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="showCode('replay')"
                >Replay a dungeon</UiButton
              >
            </template>
          </div>
        </div>
        <section
          v-if="codeAction"
          ref="codePanel"
          class="camp__code"
          aria-labelledby="camp-code-title"
        >
          <div class="camp__departure-bar">
            <h3 id="camp-code-title">
              {{ codeAction === "join" ? "Join a lobby" : "Replay a dungeon" }}
            </h3>
            <UiButton
              :size="ButtonSize.SM"
              :variant="ButtonVariant.GHOST"
              :disabled="busy"
              @click="showCode(null)"
              >Close</UiButton
            >
          </div>
          <PlayCodeForm
            v-model:invite="inviteCode"
            v-model:seed="replaySeed"
            v-model:replay-mode="replayMode"
            :kind="codeAction"
            :busy="pendingMode === codeAction"
            :enabled="canDepart(viewedHero)"
            @submit="depart(codeAction, viewedHero)"
          />
        </section>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.camp {
  display: grid;
  gap: var(--space-5);
  padding-block: var(--space-4);

  h1 {
    font-size: var(--font-size-2xl);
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
    isolation: isolate;
    gap: var(--space-5);
    align-items: start;

    @include bp.from("lg") {
      grid-template-columns: minmax(12rem, 0.75fr) minmax(0, 3fr);
    }
  }

  &__roster,
  &__departure,
  &__empty {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &__roster {
    justify-items: start;
  }
  &__roster h2 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  &__heroes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    width: 100%;
    padding: 0;
    margin: 0;
    gap: var(--space-2);
    list-style: none;

    @include bp.from("lg") {
      grid-template-columns: 1fr;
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
  &__hero span {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  &__hero :deep(.hero-portrait) {
    flex: 0 0 2.25rem;
    width: 2.25rem;
    height: 2.25rem;
  }
  &__hero-space {
    display: grid;
    min-width: 0;
    gap: var(--space-4);
  }

  &__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    border-bottom: 1px solid var(--color-border-accent);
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
    position: sticky;
    inset-block-end: 0;
    z-index: 1;
  }
  &__departure--expanded {
    position: static;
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
  &__code {
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-3);
    border-top: 1px solid var(--color-border-accent);
  }
  &__notice {
    padding: var(--space-3);
    box-shadow: var(--frame-danger);
  }
}
</style>
