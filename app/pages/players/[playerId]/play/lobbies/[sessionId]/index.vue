<script setup lang="ts">
import UiButton, { ButtonSize, ButtonVariant } from "~/shared/ui/UiButton.vue";
import {
  PlayerHubClient,
  PlayerHubError,
  playerHubUrl,
} from "~/features/player/api/playerHub";
import ActiveSessionNotice from "~/features/player/components/ActiveSessionNotice.vue";
import CampScenery from "~/features/player/components/CampScenery.vue";
import EquippedHero from "~/features/reward/components/EquippedHero.vue";
import type { InventoryItem } from "~/features/reward/types";
import { nextTick, shallowRef, useTemplateRef } from "vue";
import HeroSelectionModal from "~/features/player/components/HeroSelectionModal.vue";
import HeroSheetModal from "~/features/player/components/HeroSheetModal.vue";
import { useCampNavigation } from "~/features/player/composables/useCampNavigation";
import LobbyMemberCard from "~/features/player/components/LobbyMemberCard.vue";
import LobbyInventoryModal from "~/features/player/components/LobbyInventoryModal.vue";
import LobbyLeaveModal from "~/features/player/components/LobbyLeaveModal.vue";
import { usePlayerApi } from "~/features/player/api/playerApi";
import {
  runningDungeonPath,
  useActiveSessionResume,
} from "~/features/player/composables/useActiveSessionResume";
import type {
  GameSessionSnapshot,
  HeroSummary,
  SessionHero,
} from "~/features/player/types";
import {
  CLOSED_LOBBY_REDIRECT_SECONDS,
  endedSessionSummary,
  formatEndedAt,
  isEndedSession,
} from "~/features/player/lobbyClosure";
import { createIdempotencyKey } from "~/shared/utils/idempotency";

definePageMeta({ layout: "default", fullBleed: true });
const route = useRoute();
const router = useRouter();
const { backToCamp } = useCampNavigation();
const config = useRuntimeConfig();
const playerId = computed(() => String(route.params.playerId));
const sessionId = computed(() => String(route.params.sessionId));
const session = ref<GameSessionSnapshot | null>(null);
const dungeonPath = computed(() =>
  session.value ? runningDungeonPath(playerId.value, session.value) : null,
);
const loading = ref(true);
const starting = ref(false);
const selectingHero = ref(false);
const heroPickerOpen = ref(false);
const heroPickerButton =
  useTemplateRef<InstanceType<typeof UiButton>>("heroPickerButton");
const sheetTarget = ref<{ id: string; name: string; lobbyId?: string }>();
let sheetTrigger: HTMLElement | null = null;

function openSheet(
  hero: Pick<HeroSummary, "id" | "name">,
  event: MouseEvent,
  lobbyId?: string,
) {
  sheetTrigger = event.currentTarget as HTMLElement;
  sheetTarget.value = { id: hero.id, name: hero.name, lobbyId };
}

async function closeSheet() {
  sheetTarget.value = undefined;
  await nextTick();
  sheetTrigger?.focus();
  sheetTrigger = null;
}

watch(
  heroPickerOpen,
  (open) => {
    if (!open && !sheetTarget.value) heroPickerButton.value?.$el.focus();
  },
  { flush: "post" },
);
const error = ref("");
const heroes = ref<HeroSummary[]>([]);
const heroChoices = computed(() => {
  const lobby = session.value;
  if (lobby?.state !== "Lobby") return heroes.value;

  const activeSession = { id: lobby.sessionId, state: lobby.state };
  return heroes.value.map((hero) => {
    if (lobby.members.some((member) => member.id === hero.id)) {
      return { ...hero, activeSession, isEngagedInActiveSession: true };
    }
    if (hero.activeSession?.id === lobby.sessionId) {
      return { ...hero, activeSession: null, isEngagedInActiveSession: false };
    }
    return hero;
  });
});
const me = computed(
  () =>
    session.value?.members.find((member) =>
      heroes.value.some((hero) => hero.id === member.id),
    ) ?? null,
);
const owner = computed(() => {
  const snapshot = session.value;
  if (!snapshot) return;
  return (
    snapshot.members.find((member) => member.isOwner) ??
    (snapshot.ownerPlayerId
      ? snapshot.members.find((member) => member.playerId === snapshot.ownerPlayerId)
      : snapshot.members[0])
  );
});
const isOwner = computed(() => Boolean(me.value && me.value.id === owner.value?.id));
const maxMembers = computed(() => session.value?.maxMembers ?? 1);
const everyoneReady = computed(
  () =>
    !session.value?.ownerPlayerId ||
    session.value.members.every(
      (member) => member.id === owner.value?.id || member.isReady,
    ),
);
const togglingReady = ref(false);
const backButton = useTemplateRef<InstanceType<typeof UiButton>>("backButton");
const leaveOpen = ref(false);
const leaving = ref(false);
const leaveError = ref("");
let leaveCommandId: string | undefined;
const lobbyBusy = computed(
  () => starting.value || selectingHero.value || togglingReady.value || leaving.value,
);
const canLeaveLobby = computed(() => session.value?.state === "Lobby" && !!me.value);
const inventoryHeroId = ref<string>();
const inventoryHero = computed(() =>
  canLeaveLobby.value && inventoryHeroId.value === me.value?.id
    ? heroes.value.find(({ id }) => id === inventoryHeroId.value)
    : undefined,
);
let inventoryTrigger: HTMLElement | null = null;

function openInventory(event: MouseEvent) {
  if (!canLeaveLobby.value || lobbyBusy.value) return;
  inventoryTrigger = event.currentTarget as HTMLElement;
  inventoryHeroId.value = me.value?.id;
}

async function closeInventory() {
  inventoryHeroId.value = undefined;
  await nextTick();
  inventoryTrigger?.focus();
  inventoryTrigger = null;
}

watch(inventoryHero, (hero) => {
  if (!hero && inventoryHeroId.value) void closeInventory();
});

function requestBackToCamp() {
  if (loading.value || lobbyBusy.value) return;
  if (!canLeaveLobby.value) return backToCamp();
  leaveError.value = "";
  leaveOpen.value = true;
}

async function closeLeave() {
  if (leaving.value) return;
  leaveOpen.value = false;
  await nextTick();
  backButton.value?.$el.focus();
}

async function leaveLobby() {
  if (!session.value || !canLeaveLobby.value || lobbyBusy.value) return;
  leaving.value = true;
  leaveError.value = "";
  try {
    const updated = await hub!.leaveLobby({
      commandId: (leaveCommandId ??= createIdempotencyKey()),
      sessionId: session.value.sessionId,
    });
    leaveOpen.value = false;
    session.value = updated;
    await backToCamp();
  } catch (cause) {
    leaveError.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to leave the lobby.";
  } finally {
    leaving.value = false;
  }
}

watch([canLeaveLobby, leaving], ([canLeave, pending]) => {
  if (!canLeave && !pending && leaveOpen.value) void closeLeave();
});

async function toggleReady(): Promise<void> {
  if (
    session.value?.state !== "Lobby" ||
    !me.value ||
    isOwner.value ||
    togglingReady.value
  )
    return;
  togglingReady.value = true;
  error.value = "";
  try {
    session.value = await hub!.setReady({
      commandId: createIdempotencyKey(),
      sessionId: session.value.sessionId,
      ready: !me.value.isReady,
    });
  } catch (cause) {
    error.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to change ready state.";
  } finally {
    togglingReady.value = false;
  }
}
const equipment = shallowRef<Record<string, SessionHero["equipment"]>>({});

function updateInventoryEquipment(items: InventoryItem[]) {
  if (!inventoryHero.value) return;
  const looks = items.map(({ type, name, rarity }) => ({ type, name, rarity }));
  equipment.value = { ...equipment.value, [inventoryHero.value.id]: looks };
}

function publishInventoryEquipment() {
  const lobby = session.value;
  if (lobby?.state !== "Lobby" || !inventoryHero.value) return;
  // The inventory is already saved. A portrait update must not affect its outcome.
  void hub?.refreshLobbyEquipment(lobby.sessionId).catch(() => undefined);
}

function rememberEquipment(
  snapshot: GameSessionSnapshot,
  previous: typeof equipment.value,
): void {
  const latest = equipment.value;
  equipment.value = Object.fromEntries(
    snapshot.members.map(({ id, equipment: worn }) => [
      id,
      latest[id] === previous[id] ? worn : latest[id],
    ]),
  );
}
const memberIds = computed(() =>
  session.value?.state === "Lobby"
    ? session.value.members
        .map(({ id }) => id)
        .sort((first, second) => first.localeCompare(second))
        .join(",")
    : "",
);

watch(memberIds, async (ids, _, onCleanup) => {
  if (!ids || !hub || ids.split(",").every((id) => Object.hasOwn(equipment.value, id)))
    return;
  let active = true;
  const previous = equipment.value;
  onCleanup(() => {
    active = false;
  });
  try {
    const snapshot = await hub.getSessionSnapshot(sessionId.value, true);
    if (active) rememberEquipment(snapshot, previous);
  } catch {
    // The party can keep using the lobby when cosmetic data is unavailable.
  }
});

const appearanceOf = (member: SessionHero) =>
  member.appearance ?? heroes.value.find(({ id }) => id === member.id)?.appearance;
const soloRetry = computed(
  () =>
    router.options.history.state.lanternSoloRetry === true &&
    session.value?.members.length === 1 &&
    isOwner.value,
);
const lobbyCode = computed(() => session.value?.inviteCode);
const codeCopied = ref(false);
const copyError = ref("");
async function copyLobbyCode() {
  if (!lobbyCode.value) return;
  copyError.value = "";
  try {
    await navigator.clipboard.writeText(lobbyCode.value);
    codeCopied.value = true;
  } catch {
    copyError.value = "Could not copy the code. You can select and copy it manually.";
  }
}
let hub: PlayerHubClient | null = null;
let stopReconnect: (() => void) | undefined;
const { activeSessionId, resuming, resumeError, capture, clear, resume } =
  useActiveSessionResume(playerId, {
    getSessionSnapshot: (id) => hub!.getSessionSnapshot(id),
    navigate: (path) => router.push(path),
  });

/** Ended session (closed lobby, victory, defeat…): explain, then go back to Play. */
const isClosed = computed(() => isEndedSession(session.value));
const endedSummary = computed(() =>
  session.value && isClosed.value ? endedSessionSummary(session.value) : null,
);
const endedAt = computed(() => formatEndedAt(session.value?.endedAt ?? null));
const isPaused = computed(() => session.value?.state === "Paused");
const redirectIn = ref(CLOSED_LOBBY_REDIRECT_SECONDS);
let redirectTimer: ReturnType<typeof setInterval> | undefined;
watch(isClosed, (closed) => {
  if (!closed) {
    clearInterval(redirectTimer);
    redirectTimer = undefined;
    return;
  }
  if (redirectTimer) return;
  heroPickerOpen.value = false;
  redirectIn.value = CLOSED_LOBBY_REDIRECT_SECONDS;
  redirectTimer = setInterval(() => {
    redirectIn.value -= 1;
    if (redirectIn.value > 0) return;
    clearInterval(redirectTimer);
    redirectTimer = undefined;
    void backToCamp();
  }, 1000);
});

async function load(): Promise<void> {
  // After a refused command, refresh in place so the player can read the error and retry.
  try {
    hub ??= new PlayerHubClient(
      playerHubUrl(config.public.apiGatewayUrl),
      (snapshot) => {
        session.value = snapshot;
      },
      (update) => {
        if (
          sessionId.value !== update.sessionId ||
          (session.value && session.value.state !== "Lobby")
        )
          return;
        equipment.value = { ...equipment.value, [update.heroId]: update.equipment };
      },
    );
    stopReconnect ??= hub.onReconnected(() => void load());
    const previous = equipment.value;
    const [snapshot, playerHeroes] = await Promise.all([
      hub.getSessionSnapshot(sessionId.value, true),
      usePlayerApi().listHeroes(playerId.value),
    ]);
    rememberEquipment(snapshot, previous);
    session.value = snapshot;
    heroes.value = playerHeroes;
  } catch (cause) {
    error.value ||=
      cause instanceof PlayerHubError ? cause.message : "Unable to load the lobby.";
  } finally {
    loading.value = false;
  }
}
async function changeHero(hero: HeroSummary): Promise<void> {
  if (!session.value || !me.value || session.value.state !== "Lobby") return;
  selectingHero.value = true;
  error.value = "";
  clear();
  try {
    const changed = await hub!.changeSessionHero({
      commandId: createIdempotencyKey(),
      sessionId: session.value.sessionId,
      heroId: hero.id,
    });
    session.value = changed;
    await usePlayerApi().selectHero(playerId.value, hero.id);
    heroes.value = heroes.value.map((candidate) => ({
      ...candidate,
      isSelected: candidate.id === hero.id,
    }));
    heroPickerOpen.value = false;
  } catch (cause) {
    heroPickerOpen.value = false;
    if (capture(cause)) return;
    error.value =
      cause instanceof PlayerHubError
        ? cause.message
        : "Unable to change the lobby hero.";
    await load();
  } finally {
    selectingHero.value = false;
  }
}
async function start(): Promise<void> {
  if (
    !session.value ||
    !isOwner.value ||
    !everyoneReady.value ||
    starting.value ||
    session.value.state !== "Lobby"
  )
    return;
  starting.value = true;
  error.value = "";
  const startedAt = performance.now();
  // ADR-FE-019: the critical journey "lobby to dungeon", counted once per attempt.
  const reportStart = (outcome: "started" | "failed") =>
    useNuxtApp().$telemetry?.report({
      type: "custom-timing",
      name: "journey.run-start",
      value: Math.round(performance.now() - startedAt),
      rating: outcome,
      route: "/players/:playerId/play/lobbies/:sessionId",
    });
  try {
    const started = await hub!.startSession({
      commandId: createIdempotencyKey(),
      sessionId: session.value.sessionId,
    });
    session.value = started;
    if (!started.dungeonRunId) {
      throw new Error("Player started the session without a dungeon run.");
    }
    await router.replace(
      `/dungeon/${encodeURIComponent(started.dungeonRunId)}?playerId=${encodeURIComponent(playerId.value)}`,
    );
    reportStart("started");
  } catch (cause) {
    reportStart("failed");
    error.value =
      cause instanceof PlayerHubError ? cause.message : "Unable to start the run.";
    await load();
  } finally {
    starting.value = false;
  }
}
// The owner starts the run from their own screen; every other member follows the pushed snapshot.
watch(dungeonPath, (path) => {
  if (path && !starting.value) void router.replace(path);
});
onMounted(load);
onBeforeUnmount(() => {
  clearInterval(redirectTimer);
  stopReconnect?.();
  void hub?.disconnect();
});
</script>

<template>
  <div class="lobby-frame">
    <CampScenery class="lobby-frame__scenery" view="room" />
    <div
      class="lobby-page layout-container"
      :inert="leaveOpen || heroPickerOpen || Boolean(sheetTarget || inventoryHero)"
    >
      <UiButton
        ref="backButton"
        class="lobby-page__back"
        :size="ButtonSize.SM"
        :variant="ButtonVariant.GHOST"
        :disabled="loading || lobbyBusy"
        :aria-haspopup="canLeaveLobby ? 'dialog' : undefined"
        @click="requestBackToCamp"
        >← Back to Camp</UiButton
      >
      <ActiveSessionNotice
        v-if="activeSessionId"
        class="lobby-page__resume"
        :resuming="resuming"
        :error="resumeError"
        @resume="resume"
        @dismiss="clear"
      />
      <p v-if="loading" class="lobby-page__notice">Loading lobby…</p>
      <p v-else-if="error && !session" class="lobby-page__notice" role="alert">
        {{ error }}
      </p>
      <section
        v-else-if="session && endedSummary"
        class="lobby-page__closed"
        :class="{ 'lobby-page__closed--victory': endedSummary.isVictory }"
        role="alert"
        aria-labelledby="lobby-closed-title"
      >
        <p>{{ endedSummary.eyebrow }}</p>
        <h1 id="lobby-closed-title">{{ endedSummary.title }}</h1>
        <p>{{ endedSummary.message }}</p>
        <p v-if="endedSummary.technicalReason" class="lobby-page__hint">
          Reason: {{ endedSummary.technicalReason }}
        </p>
        <p v-if="endedAt" class="lobby-page__hint">Ended on {{ endedAt }}</p>
        <p class="lobby-page__hint" aria-live="polite">
          Back to Camp in {{ redirectIn }} s.
        </p>
        <UiButton @click="backToCamp">Back to Camp</UiButton>
      </section>
      <template v-else-if="session">
        <header class="lobby-page__header">
          <h1 v-if="soloRetry">Solo lobby</h1>
          <h1 v-else>{{ (owner ?? session.members[0])?.name }}’s game</h1>
          <div
            v-if="!soloRetry && lobbyCode && session.state === 'Lobby'"
            class="lobby-page__connection"
          >
            <p>
              Lobby code <strong>{{ lobbyCode }}</strong>
            </p>
            <UiButton
              :size="ButtonSize.SM"
              :variant="ButtonVariant.GHOST"
              :aria-label="codeCopied ? 'Code copied' : 'Copy lobby code'"
              @click="copyLobbyCode"
              >{{ codeCopied ? "Code copied" : "Copy code" }}</UiButton
            >
            <span v-if="copyError" role="alert">{{ copyError }}</span>
          </div>
        </header>
        <section class="lobby-page__layout">
          <div class="lobby-page__roster">
            <div class="lobby-page__hall">
              <CampScenery view="portrait" />
              <div class="lobby-page__party">
                <EquippedHero
                  v-for="member in session.members"
                  :key="member.id"
                  :class-code="member.classCode"
                  :appearance="appearanceOf(member)"
                  :equipped="equipment[member.id] ?? undefined"
                  :scale="5"
                  animated
                  fit
                  :label="`${member.name} portrait`"
                />
              </div>
            </div>
            <div class="lobby-page__members">
              <h2>
                {{
                  soloRetry
                    ? "Your hero"
                    : `${session.members.length} / ${maxMembers} ${maxMembers === 1 ? "player" : "players"}`
                }}
              </h2>
              <ul class="scroll-pane" aria-label="Team">
                <LobbyMemberCard
                  v-for="member in session.members"
                  :key="member.id"
                  :member="member"
                  :owner="member.id === owner?.id"
                  :you="member.id === me?.id"
                  :can-view-sheet="session.state === 'Lobby'"
                  :can-open-inventory="session.state === 'Lobby' && !lobbyBusy"
                  :appearance="appearanceOf(member)"
                  :equipment="equipment[member.id] ?? undefined"
                  @view-sheet="
                    openSheet(
                      member,
                      $event,
                      member.id === me?.id ? undefined : session.sessionId,
                    )
                  "
                  @open-inventory="openInventory"
                />
              </ul>
              <UiButton
                v-if="!soloRetry"
                ref="heroPickerButton"
                :size="ButtonSize.SM"
                :variant="ButtonVariant.GHOST"
                :disabled="!me || session.state !== 'Lobby'"
                aria-haspopup="dialog"
                @click="heroPickerOpen = true"
                >Change hero</UiButton
              >
            </div>
          </div>
          <aside class="lobby-page__actions scroll-pane" aria-label="Lobby actions">
            <div class="lobby-page__passage" aria-hidden="true">
              <CampScenery view="passage" />
            </div>
            <h2>
              {{
                session.state === "Lobby"
                  ? soloRetry
                    ? "Retry solo departure"
                    : "Prepare your party"
                  : isPaused
                    ? "Game paused"
                    : "Run launched"
              }}
            </h2>
            <p v-if="session.state === 'Lobby'">
              {{
                soloRetry
                  ? "Your solo run did not start. You can retry here."
                  : session.members.length === 1
                    ? "Share the lobby code to invite friends."
                    : everyoneReady
                      ? "Everyone is ready."
                      : "Waiting for every member to be ready."
              }}
            </p>
            <p v-else-if="dungeonPath">
              Resume the dungeon to keep playing or abandon the run.
            </p>
            <p v-else-if="isPaused">Your hero stays engaged until the game resumes.</p>
            <p v-else>The dungeon run is being prepared.</p>
            <p v-if="error" role="alert">{{ error }}</p>
            <UiButton
              v-if="dungeonPath"
              class="lobby-page__main-action"
              :to="dungeonPath"
              :size="ButtonSize.LG"
              >Resume game</UiButton
            >
            <UiButton
              v-else-if="isOwner"
              class="lobby-page__main-action"
              :size="ButtonSize.LG"
              :busy="starting"
              data-cy="start-game"
              :disabled="session.state !== 'Lobby' || !everyoneReady"
              @click="start"
              >{{
                starting
                  ? "Starting…"
                  : session.members.length === 1
                    ? "Start solo"
                    : "Start game"
              }}</UiButton
            >
            <UiButton
              v-else-if="me && session.state === 'Lobby'"
              class="lobby-page__main-action"
              :size="ButtonSize.LG"
              :busy="togglingReady"
              data-cy="lobby-ready"
              @click="toggleReady"
              >{{ me.isReady ? "I am not ready" : "I am ready" }}</UiButton
            >
          </aside>
        </section>
      </template>
    </div>
    <LobbyLeaveModal
      v-if="leaveOpen"
      :owner="isOwner"
      :closing="isOwner && session?.members.length === 1"
      :busy="leaving"
      :error="leaveError"
      @close="closeLeave"
      @confirm="leaveLobby"
    />
    <HeroSelectionModal
      v-model="heroPickerOpen"
      :heroes="heroChoices"
      :selected-hero-id="me?.id ?? session?.members[0]?.id ?? null"
      :busy="selectingHero"
      :suspended="Boolean(sheetTarget)"
      @select="changeHero"
      @view-sheet="openSheet"
    />
    <HeroSheetModal
      v-if="sheetTarget"
      :hero-id="sheetTarget.id"
      :hero-name="sheetTarget.name"
      :lobby-id="sheetTarget.lobbyId"
      @close="closeSheet"
    />
    <LobbyInventoryModal
      v-if="inventoryHero"
      :hero="inventoryHero"
      @equipment-read="updateInventoryEquipment"
      @equipment-changed="publishInventoryEquipment"
      @close="closeInventory"
    />
  </div>
</template>

<style scoped lang="scss">
.lobby-frame {
  position: relative;
  display: grid;
  min-block-size: 0;
  min-inline-size: 0;
  grid-template-rows: minmax(0, 1fr);
  isolation: isolate;

  &__scenery {
    z-index: -1;
  }
}

.lobby-page {
  display: flex;
  min-block-size: 0;
  min-inline-size: 0;
  flex-direction: column;
  gap: clamp(var(--space-2), 1.5dvh, var(--space-4));
  padding-block: clamp(var(--space-2), 2dvh, var(--space-5));

  &__back {
    align-self: flex-start;
    background: var(--color-surface-raised);
  }

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-5);
    padding: var(--space-2) var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);

    h1 {
      min-width: 0;
      font-size: clamp(var(--font-size-xl), 5vw, var(--font-size-2xl));
      overflow-wrap: anywhere;
    }
  }

  &__connection {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-text-muted);

    strong {
      display: inline-block;
      margin-inline-start: var(--space-1);
      padding: var(--space-1) var(--space-2);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-subtle);
      color: var(--color-text-highlight);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-regular);
    }

    @media (max-width: 41rem) {
      font-size: var(--font-size-sm);

      strong {
        font-size: var(--font-size-md);
      }

      :deep(.ui-button) {
        padding-inline: var(--space-2);
      }
    }
  }

  &__layout {
    display: grid;
    min-block-size: 0;
    flex: 1;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: var(--space-3);

    @include bp.from("md") {
      grid-template-columns: minmax(0, 1fr) minmax(15rem, 0.6fr);
      grid-template-rows: minmax(0, 1fr);
      align-items: start;
    }

    @media (min-width: 36rem) and (max-height: 32rem) {
      grid-template-columns: minmax(0, 1fr) minmax(12rem, 0.65fr);
      grid-template-rows: minmax(0, 1fr);
    }
  }

  &__roster {
    display: grid;
    min-inline-size: 0;
    min-block-size: 0;
    max-block-size: 100%;
    grid-template-rows: minmax(0, 1fr) minmax(0, auto);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &__hall {
    position: relative;
    display: grid;
    block-size: clamp(5rem, 28dvh, 17rem);
    max-block-size: 100%;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    justify-items: center;
    container-type: size;
    overflow: clip;
    border-block-end: 1px solid var(--color-border-strong);
  }

  &__party {
    position: relative;
    display: grid;
    inline-size: max-content;
    max-inline-size: 100%;
    block-size: 100%;
    min-block-size: 0;
    grid-template-rows: minmax(0, 1fr);
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    align-items: end;
    justify-items: center;
    padding-block-end: min(var(--space-5), 10cqh);

    :deep(.equipped-hero) {
      display: grid;
      min-block-size: 0;
      min-inline-size: 0;
      max-block-size: 100%;
      max-inline-size: 100%;
      justify-items: center;
    }

    :deep(canvas) {
      max-inline-size: 100%;
      max-block-size: calc(100cqh - min(var(--space-5), 10cqh));
    }
  }

  &__members {
    display: grid;
    min-inline-size: 0;
    min-block-size: 0;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: "title change" "players players";
    grid-template-rows: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) var(--space-3);

    > :last-child:not(ul) {
      grid-area: change;
    }

    ul {
      display: grid;
      grid-area: players;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr));
      align-content: start;
      gap: var(--space-2);
      margin: 0;
      padding: var(--pixel);
      list-style: none;

      @media (max-width: 41rem) {
        grid-template-columns: none;
        grid-auto-flow: column;
        grid-auto-columns: clamp(7.5rem, 46%, 10rem);
      }
    }

    h2 {
      grid-area: title;
      font-size: var(--font-size-lg);
    }
  }

  &__main-action {
    inline-size: min(calc(100% - 2 * var(--pixel)), 15rem);
  }

  &__actions,
  &__closed {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: clamp(var(--space-2), 1.5dvh, var(--space-4));

    > p {
      color: var(--color-text-muted);
    }

    > [role="alert"] {
      color: var(--color-danger);
    }
  }

  &__actions {
    max-block-size: min(15rem, 34dvh);
    padding: var(--space-3);
    border: var(--pixel) solid transparent;
    background:
      linear-gradient(135deg, rgb(71 38 29 / 62%), transparent 68%),
      var(--color-surface-raised);
    box-shadow: var(--frame-strong);

    @include bp.from("md") {
      max-block-size: 100%;
    }

    @media (min-width: 36rem) and (max-height: 32rem) {
      max-block-size: 100%;
    }
  }

  &__passage {
    position: relative;
    display: none;
    inline-size: 100%;
    block-size: 6rem;
    box-shadow: var(--frame-subtle);

    @media (min-width: 64rem) and (min-height: 42rem) {
      display: block;
    }
  }

  &__closed {
    max-width: 44rem;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: var(--space-4);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-danger);

    &--victory {
      box-shadow: var(--frame-success);
    }
  }

  &__notice {
    align-self: flex-start;
    padding: var(--space-3);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-subtle);
    color: var(--color-text-muted);
  }
}
</style>
