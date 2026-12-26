<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import DungeonHall from "~/components/DungeonHall.vue";
import { formatSeed, missingSeedCharacters, seedError } from "~/features/dungeon/seed";
import { usePlayerApi } from "~/features/player/api/playerApi";
import { PlayerHubClient, playerHubUrl } from "~/features/player/api/playerHub";
import ActiveSessionNotice from "~/features/player/components/ActiveSessionNotice.vue";
import HeroSelectionModal from "~/features/player/components/HeroSelectionModal.vue";
import NewGamePlusBadge from "~/features/player/components/NewGamePlusBadge.vue";
import { useActiveSessionResume } from "~/features/player/composables/useActiveSessionResume";
import { lobbyPath } from "~/features/player/composables/useHeroDeletion";
import { useQuickRun } from "~/features/player/composables/useQuickRun";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import type { HeroSummary } from "~/features/player/types";
import { findSelectedHeroId } from "~/features/player/utils/selectedHero";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import { useHeroEquipment } from "~/features/reward/composables/useHeroEquipment";
import { ButtonSize, ButtonType, ButtonVariant } from "~/shared/ui/UiButton.vue";
import { createIdempotencyKey } from "~/shared/utils/idempotency";

definePageMeta({ layout: "default", alias: ["/", "/home"] });
useHead({ title: "Play" });

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const playerId = ref("me");
const heroes = ref<HeroSummary[]>([]);
const selectedId = ref<string | null>(null);
const loading = ref(true);
const loadError = ref("");
const error = ref("");
const submitting = ref(false);
const selectingHero = ref(false);
const heroPickerOpen = ref(false);
const inviteCode = useState("lantern.play.invite", () => "");
const replaySeed = useState("lantern.play.seed", () => "");
const replayMode = useState<"solo" | "party">("lantern.play.replay-mode", () => "solo");
const joinField = useTemplateRef<HTMLInputElement>("joinField");
const replayField = useTemplateRef<HTMLInputElement>("replayField");
const joinAction = useTemplateRef<ComponentPublicInstance>("joinAction");
const replayAction = useTemplateRef<ComponentPublicInstance>("replayAction");

const action = computed(() => {
  if (typeof route.query.seed === "string" || route.query.mode === "replay")
    return "replay";
  if (route.query.mode === "join") return "join";
  return null;
});
watch(
  () => route.query.seed,
  (seed) => {
    if (typeof seed === "string") replaySeed.value = formatSeed(seed);
  },
  { immediate: true },
);

const selectedHero = computed(
  () => heroes.value.find(({ id }) => id === selectedId.value) ?? null,
);
const equipped = useHeroEquipment(() => (selectedId.value ? [selectedId.value] : []));
const otherSessions = computed(() =>
  heroes.value.filter(
    ({ id, activeSession }) => id !== selectedId.value && activeSession,
  ),
);

let hub: PlayerHubClient | undefined;
function playerHub() {
  return (hub ??= new PlayerHubClient(
    playerHubUrl(config.public.apiGatewayUrl),
    () => undefined,
  ));
}
const { activeSessionId, resuming, resumeError, capture, clear, resume } =
  useActiveSessionResume(playerId, {
    getSessionSnapshot: (id) => playerHub().getSessionSnapshot(id),
    navigate: (path) =>
      router.push(
        path.startsWith("/dungeon/")
          ? path
          : { path, query: { from: action.value ?? undefined } },
      ),
  });
const quickRun = useQuickRun(playerId, {
  hub: playerHub,
  navigate: (path) => router.push(path),
  captureConflict: capture,
});
const busy = computed(
  () =>
    submitting.value ||
    quickRun.entering.value ||
    selectingHero.value ||
    resuming.value,
);
const canStart = computed(() =>
  Boolean(
    selectedHero.value &&
      !selectedHero.value.activeSession &&
      !selectedHero.value.isEngagedInActiveSession &&
      !busy.value,
  ),
);
const replaySeedInvalid = computed(() => seedError(replaySeed.value));
const replaySeedMissing = computed(() => missingSeedCharacters(replaySeed.value));
const hasValidReplaySeed = computed(
  () => !replaySeedInvalid.value && replaySeedMissing.value === 0,
);
const createHeroLocation = computed(
  () =>
    router.resolve({
      path: "/players/me/heroes/new",
      query: { from: "play", mode: action.value ?? undefined },
    }).fullPath,
);

async function load() {
  loading.value = true;
  loadError.value = "";
  try {
    heroes.value = await usePlayerApi().listHeroes(playerId.value);
    selectedId.value = findSelectedHeroId(heroes.value);
  } catch (cause) {
    loadError.value = cause instanceof Error ? cause.message : "Unable to load heroes.";
  } finally {
    loading.value = false;
  }
}

function resetFeedback() {
  error.value = "";
  quickRun.error.value = "";
  clear();
}

async function showCode(nextAction: "join" | "replay") {
  resetFeedback();
  await router.replace({ path: PLAY_PATH, query: { mode: nextAction } });
  await nextTick();
  (nextAction === "join" ? joinField.value : replayField.value)?.focus();
}

async function closeCode() {
  const previous = action.value;
  resetFeedback();
  await router.replace(PLAY_PATH);
  await nextTick();
  (previous === "join" ? joinAction.value : replayAction.value)?.$el?.focus();
}

function typeReplaySeed(event: Event) {
  const input = event.target as HTMLInputElement;
  input.value = replaySeed.value = formatSeed(input.value);
}

async function depart(mode: "solo" | "create" | "join" | "replay") {
  const hero = selectedHero.value;
  if (!hero || !canStart.value) return;
  if (mode === "replay" && !hasValidReplaySeed.value) return;
  const code = inviteCode.value.trim().toUpperCase();
  if (mode === "join" && !code) return;
  resetFeedback();

  const dungeonSeed = mode === "replay" ? replaySeed.value : undefined;
  if (mode === "solo" || (mode === "replay" && replayMode.value === "solo")) {
    await quickRun.enter(hero, dungeonSeed);
    return;
  }

  submitting.value = true;
  try {
    const commandId = createIdempotencyKey();
    const session = await (mode === "join"
      ? playerHub().joinLobby({ commandId, heroId: hero.id, inviteCode: code })
      : playerHub().createSoloLobby({ commandId, heroId: hero.id, dungeonSeed }));
    await router.push({
      path: lobbyPath(playerId.value, session.sessionId),
      query: { from: mode === "create" ? undefined : mode },
    });
  } catch (cause) {
    if (!capture(cause)) {
      error.value =
        cause instanceof Error ? cause.message : "Unable to open the lobby.";
    }
  } finally {
    submitting.value = false;
  }
}

async function selectHero(hero: HeroSummary) {
  if (busy.value || hero.isEngagedInActiveSession) return;
  selectingHero.value = true;
  resetFeedback();
  try {
    if (hero.id !== selectedId.value)
      await usePlayerApi().selectHero(playerId.value, hero.id);
    selectedId.value = hero.id;
    heroPickerOpen.value = false;
  } catch (cause) {
    error.value =
      cause instanceof Error ? cause.message : "Unable to select this hero.";
  } finally {
    selectingHero.value = false;
  }
}

function sessionAction(state: NonNullable<HeroSummary["activeSession"]>["state"]) {
  if (state === "Lobby") return "Return to lobby";
  if (state === "Pending") return "View session";
  return "Resume run";
}

onMounted(load);
onBeforeUnmount(() => void hub?.disconnect());
</script>

<template>
  <div class="play-page">
    <h1>Play</h1>
    <p v-if="loading" aria-live="polite">Loading your heroes…</p>
    <div v-else-if="loadError" class="play-page__error" role="alert">
      <p>{{ loadError }}</p>
      <UiButton :size="ButtonSize.SM" @click="load">Retry</UiButton>
    </div>
    <template v-else>
      <ActiveSessionNotice
        v-if="activeSessionId"
        :resuming="resuming"
        :error="resumeError"
        @resume="resume"
        @dismiss="clear"
      />
      <p
        v-if="error || quickRun.error.value || (!activeSessionId && resumeError)"
        class="play-page__error"
        role="alert"
      >
        {{ error || quickRun.error.value || resumeError }}
      </p>
      <div class="play-page__layout">
        <section class="play-page__hero" aria-label="Hero for your next game">
          <DungeonHall v-if="selectedHero" class="play-page__portrait" torches>
            <EquippedHero
              :key="selectedHero.id"
              :class-code="selectedHero.classCode"
              :appearance="selectedHero.appearance"
              :equipped="equipped[selectedHero.id]"
              :scale="5"
              animated
              :label="`${selectedHero.name} portrait`"
            />
          </DungeonHall>
          <div class="play-page__identity">
            <template v-if="selectedHero">
              <h2>{{ selectedHero.name }}</h2>
              <p>
                <span class="play-page__class">{{ selectedHero.classCode }}</span>
                level {{ selectedHero.level }}
                <NewGamePlusBadge :dungeon-level="selectedHero.dungeonLevel" />
              </p>
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="heroPickerOpen = true"
              >
                Change hero
              </UiButton>
            </template>
            <template v-else>
              <h2>{{ heroes.length ? "No hero selected" : "No heroes yet" }}</h2>
              <UiButton
                v-if="heroes.length"
                :size="ButtonSize.SM"
                @click="heroPickerOpen = true"
                >Choose a hero</UiButton
              >
              <UiButton v-else :to="createHeroLocation">Create a hero</UiButton>
            </template>
          </div>
        </section>

        <div class="play-page__actions">
          <section
            v-if="selectedHero?.activeSession"
            class="play-page__card"
            aria-labelledby="continue-session"
          >
            <h2 id="continue-session">
              {{
                selectedHero.activeSession.state === "Lobby"
                  ? "Lobby in progress"
                  : "Game in progress"
              }}
            </h2>
            <UiButton
              :busy="resuming"
              :disabled="busy && !resuming"
              @click="resume(selectedHero.activeSession.id)"
            >
              {{ sessionAction(selectedHero.activeSession.state) }}
            </UiButton>
          </section>
          <section
            v-if="!action && !selectedHero?.activeSession"
            class="play-page__actions"
            aria-label="Game modes"
          >
            <div class="play-page__modes">
              <article class="play-page__card">
                <h2>Solo</h2>
                <p>Enter the dungeon with your selected hero.</p>
                <UiButton
                  :busy="quickRun.entering.value"
                  :disabled="!canStart"
                  data-cy="enter-dungeon"
                  @click="depart('solo')"
                >
                  Play solo
                </UiButton>
              </article>
              <article class="play-page__card">
                <h2>Multiplayer</h2>
                <p>Invite friends and start when your group is ready.</p>
                <UiButton
                  :variant="ButtonVariant.SECONDARY"
                  :busy="submitting"
                  :disabled="!canStart"
                  data-cy="create-lobby"
                  @click="depart('create')"
                >
                  Create a multiplayer lobby
                </UiButton>
              </article>
            </div>
            <div class="play-page__links">
              <UiButton
                ref="joinAction"
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="showCode('join')"
                >Join a lobby</UiButton
              >
              <UiButton
                ref="replayAction"
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="showCode('replay')"
                >Replay a dungeon</UiButton
              >
            </div>
          </section>
          <section
            v-else-if="action"
            class="play-page__card"
            :aria-labelledby="`${action}-title`"
          >
            <UiButton
              :size="ButtonSize.SM"
              :variant="ButtonVariant.GHOST"
              :disabled="busy"
              @click="closeCode"
              >← Back</UiButton
            >
            <form
              v-if="action === 'join'"
              class="play-page__form"
              @submit.prevent="depart('join')"
            >
              <h2 id="join-title">Join a lobby</h2>
              <p>Enter the invitation code shared by the host.</p>
              <label for="invite-code">Lobby code</label>
              <input
                id="invite-code"
                ref="joinField"
                v-model="inviteCode"
                required
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
              />
              <UiButton
                :type="ButtonType.SUBMIT"
                :busy="submitting"
                :disabled="!canStart || !inviteCode.trim()"
                >Join lobby</UiButton
              >
            </form>
            <form v-else class="play-page__form" @submit.prevent="depart('replay')">
              <h2 id="replay-title">Replay a dungeon</h2>
              <p>Use a dungeon code to replay the same layout, solo or with friends.</p>
              <label for="dungeon-seed">Dungeon code</label>
              <input
                id="dungeon-seed"
                ref="replayField"
                :value="replaySeed"
                required
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="0KX4-M2T9-QZ7PA"
                :aria-invalid="Boolean(replaySeedInvalid)"
                :aria-describedby="replaySeed ? 'dungeon-seed-hint' : undefined"
                @input="typeReplaySeed"
              />
              <p
                v-if="replaySeed"
                id="dungeon-seed-hint"
                :class="{ 'play-page__invalid': replaySeedInvalid }"
              >
                {{
                  replaySeedInvalid ??
                  (hasValidReplaySeed
                    ? "Ready to replay."
                    : `${replaySeedMissing} more character${replaySeedMissing === 1 ? "" : "s"}.`)
                }}
              </p>
              <fieldset :disabled="busy">
                <legend>Play mode</legend>
                <label
                  ><input
                    v-model="replayMode"
                    type="radio"
                    name="replay-mode"
                    value="solo"
                  />
                  Solo</label
                >
                <label
                  ><input
                    v-model="replayMode"
                    type="radio"
                    name="replay-mode"
                    value="party"
                  />
                  Multiplayer</label
                >
              </fieldset>
              <UiButton
                :type="ButtonType.SUBMIT"
                :busy="quickRun.entering.value || submitting"
                :disabled="!canStart || !hasValidReplaySeed"
                data-cy="replay-dungeon"
              >
                {{ replayMode === "party" ? "Create replay lobby" : "Replay solo" }}
              </UiButton>
            </form>
          </section>
        </div>
      </div>
      <section
        v-if="otherSessions.length"
        class="play-page__sessions"
        aria-labelledby="other-sessions"
      >
        <h2 id="other-sessions">Ongoing sessions</h2>
        <ul>
          <li v-for="hero in otherSessions" :key="hero.id">
            <template v-if="hero.activeSession">
              <span>{{ hero.name }}</span>
              <UiButton
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="busy"
                @click="resume(hero.activeSession.id)"
              >
                {{ sessionAction(hero.activeSession.state) }}
              </UiButton>
            </template>
          </li>
        </ul>
      </section>
    </template>
    <HeroSelectionModal
      v-model="heroPickerOpen"
      :heroes="heroes"
      :selected-hero-id="selectedId"
      :busy="selectingHero"
      @select="selectHero"
    />
  </div>
</template>

<style scoped lang="scss">
.play-page {
  display: grid;
  gap: var(--space-5);
  padding-block: var(--space-5);

  h1 {
    font-size: var(--font-size-2xl);
  }
  h2 {
    font-size: var(--font-size-xl);
  }
  p {
    color: var(--color-text-muted);
  }

  &__layout,
  &__modes {
    display: grid;
    gap: var(--space-5);
    align-items: start;
  }

  @include bp.from("md") {
    &__modes {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @include bp.from("lg") {
    &__layout {
      grid-template-columns: minmax(14rem, 0.9fr) minmax(0, 2fr);
    }
  }

  &__hero,
  &__card,
  &__sessions {
    min-width: 0;
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &__portrait {
    min-height: 12rem;
  }
  &__class {
    text-transform: capitalize;
  }

  &__actions,
  &__identity,
  &__card,
  &__form,
  &__sessions {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
  }

  &__actions {
    justify-items: stretch;
  }

  &__identity,
  &__card,
  &__sessions {
    padding: var(--space-5);
  }
  &__identity h2 {
    overflow-wrap: anywhere;
  }
  &__modes {
    align-items: stretch;
  }
  &__modes > article {
    grid-template-rows: auto 1fr auto;
  }

  &__links,
  &__sessions li {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  &__form {
    width: 100%;
    max-width: 28rem;

    > input {
      width: 100%;
      min-width: 0;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-accent);
      background: var(--color-surface-base);
      color: var(--color-text-primary);
      font: inherit;
    }

    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
    }
    fieldset label {
      display: flex;
      align-items: center;
      gap: var(--space-1);
    }
  }

  &__sessions ul {
    display: grid;
    padding: 0;
    gap: var(--space-2);
  }
  &__sessions li {
    justify-content: space-between;
  }

  &__error {
    padding: var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-danger);
  }

  p#{&}__invalid {
    color: var(--color-danger);
  }
}
</style>
