<script setup lang="ts">
/**
 * The exploration screen. Client-rendered (ADR-FE-004): see routeRules.
 * Composes the dungeon feature; holds no rule of its own.
 */
import { usePlayerApi } from "~/features/player/api/playerApi";
import { useDungeonAudio } from "~/features/dungeon/audio/useDungeonAudio";
import DungeonControls from "~/features/dungeon/components/DungeonControls.vue";
import DungeonMinimap from "~/features/dungeon/components/DungeonMinimap.vue";
import DungeonViewport from "~/features/dungeon/components/DungeonViewport.vue";
import HeroGauges from "~/features/dungeon/components/HeroGauges.vue";
import { useBoardViewport } from "~/features/dungeon/composables/useBoardViewport";
import { useDungeonExplorer } from "~/features/dungeon/composables/useDungeonExplorer";
import { useHeldMove } from "~/features/dungeon/composables/useHeldMove";
import { directionForKey } from "~/features/dungeon/dungeonRules";
import { SANDBOX_SEED } from "~/features/dungeon/seed";
import { JOIN_GAME_PATH } from "~/features/player/lobbyClosure";
import type {
  Direction,
  DungeonPresence,
  EnemyKindName,
  Position,
} from "~/features/dungeon/types";
import type { HeroSheet } from "~/features/player/types";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import { PlayerHubClient, playerHubUrl } from "~/features/player/api/playerHub";
import ChestLootModal from "~/features/reward/components/ChestLootModal.vue";
import HeroInventoryModal from "~/features/reward/components/HeroInventoryModal.vue";
import MarketplaceModal from "~/features/reward/components/MarketplaceModal.vue";
import { useMarketplace } from "~/features/reward/composables/useMarketplace";
import type { InventoryItem } from "~/features/reward/types";
import AudioMuteToggle from "~/shared/audio/AudioMuteToggle.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";
import { ModalSize } from "~/shared/ui/UiModal.vue";

// A run id change remounts the explorer after its in-flight work is invalidated.
definePageMeta({ layout: "game", key: (route) => route.fullPath });
useHead({ title: "Exploration" });

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const leaveOpen = ref(false);
const leaving = ref(false);
const leaveError = ref("");
const leaveButton = ref<{ $el: HTMLElement } | null>(null);
const keepPlayingButton = ref<{ $el: HTMLElement } | null>(null);
// ADR-FE-016: the explorer decides which cue plays; the page wires the sound.
const dungeonAudio = useDungeonAudio();
// ADR-FE-013: how often the hero is drawn with its chosen look, and how long it takes.
const { $telemetry } = useNuxtApp();
// Each player moves their own heroes: the view follows the heroes of the connected player.
const ownHeroIds = ref<string[]>([]);
const explorer = useDungeonExplorer(String(route.params.runId), {
  sound: dungeonAudio,
  ownHeroIds: () => ownHeroIds.value,
  onHeroAppearance: ({ source, durationMs }) =>
    $telemetry?.report({
      type: "custom-timing",
      name: "dungeon.hero-appearance",
      value: durationMs,
      rating: source,
      route: "/dungeon/:runId",
    }),
});
const {
  run,
  loaded,
  hero,
  teammates,
  appearance,
  status,
  errorMessage,
  announcement,
  bump,
  facing,
  revealed,
  revealVersion,
  visitedRoomIds,
  currentRoom,
  currentCorridor,
  floorBossDefeated,
  isGhost,
  mobs,
  dyingMobs,
  openableChest,
  movementBlocked,
  chestLoot,
  encounter,
  party,
  notice,
  unconfirmedDrinks,
} = explorer;

/** The player of this tab, when the lobby passed it (`?playerId=`): marked "you". */
const selfPlayerId = computed(() =>
  typeof route.query.playerId === "string" ? route.query.playerId : null,
);
const presenceLabels: Record<DungeonPresence, string> = {
  connected: "here",
  disconnected: "connection lost",
  absent: "away — the party goes on",
  notJoined: "not arrived yet",
};

const mustAbandon = computed(
  () => run.value?.status === "active" && Boolean(run.value.heroes?.length),
);

/** The run holds the whole party: only the player's own hero has gauges here. */
const selectedHeroId = ref<string | null>(null);
const ownHero = computed(() =>
  run.value?.combatEnabled
    ? run.value.heroes?.find(({ heroId }) =>
        ownHeroIds.value.length
          ? ownHeroIds.value.includes(heroId)
          : heroId === selectedHeroId.value,
      )
    : undefined,
);
/** Read by the gauges; the bag draws the hero from it. */
const heroSheet = ref<HeroSheet | null>(null);

/** A member of a group leaves alone; only the owner ends the run for everyone. */
const leavesAlone = ref(false);
async function readLeaveRole(): Promise<void> {
  if (!run.value) return;
  const hub = new PlayerHubClient(
    playerHubUrl(config.public.apiGatewayUrl),
    () => undefined,
  );
  try {
    const session = await hub.getSessionSnapshot(run.value.gameSessionId);
    const mine = session.members.find(({ id }) => ownHeroIds.value.includes(id));
    leavesAlone.value = Boolean(session.ownerPlayerId && mine && !mine.isOwner);
  } catch {
    // Unknown role: offer the abandon, which the server still refuses to a member.
    leavesAlone.value = false;
  } finally {
    await hub.disconnect();
  }
}

async function openLeave(): Promise<void> {
  leaveError.value = "";
  await readLeaveRole();
  leaveOpen.value = true;
  await nextTick();
  keepPlayingButton.value?.$el.focus();
}

function closeLeave(): void {
  if (leaving.value) return;
  leaveOpen.value = false;
  leaveButton.value?.$el.focus();
}

async function abandonRun(): Promise<void> {
  if (leaving.value || !run.value || !mustAbandon.value) return;
  leaving.value = true;
  leaveError.value = "";
  const hub = new PlayerHubClient(
    playerHubUrl(config.public.apiGatewayUrl),
    () => undefined,
  );
  try {
    if (leavesAlone.value) await hub.leaveRun(run.value.gameSessionId);
    else await hub.abandonSession(run.value.gameSessionId);
    await router.push("/players/play");
  } catch (cause) {
    leaveError.value =
      cause instanceof Error ? cause.message : "Unable to leave the run.";
  } finally {
    leaving.value = false;
    await hub.disconnect();
  }
}

/**
 * The fight the player has just left, named by the way back from the fight screen
 * (`?fromCombat=`). Combat reports the outcome to Dungeon before the fight screen can be
 * left, but if that report is late (Dungeon was down, it is retried every few seconds),
 * the run still shows this fight as active: without this, the page would send the player
 * straight back into a finished fight, again and again.
 */
const leftCombatId = computed(() => {
  const value = route.query.fromCombat;
  return typeof value === "string" ? value : null;
});

/**
 * A contact opened a fight: once Combat confirms it, the fight screen takes over, and
 * comes back here when it is over. A reload in mid-fight lands here again and goes back
 * to the same fight: the run snapshot carries its id. A player whose hero is a ghost goes
 * too, to watch it.
 */
watch(
  () => (encounter.value?.status === "active" ? encounter.value.combatId : null),
  (combatId) => {
    if (!combatId || combatId === leftCombatId.value) return;
    const back = `/dungeon/${encodeURIComponent(String(route.params.runId))}`;
    void navigateTo({
      path: `/combat/${encodeURIComponent(combatId)}`,
      query: { returnTo: back },
    });
  },
  { immediate: true },
);

/** The fight just left is not settled in the run yet: the page waits for its outcome. */
const waitingForOutcome = computed(
  () =>
    encounter.value?.status === "active" &&
    encounter.value.combatId !== null &&
    encounter.value.combatId === leftCombatId.value,
);
let outcomePoll: ReturnType<typeof setInterval> | null = null;
function stopWaiting(): void {
  if (outcomePoll) clearInterval(outcomePoll);
  outcomePoll = null;
}
watch(
  waitingForOutcome,
  (waiting) => {
    stopWaiting();
    if (waiting) outcomePoll = setInterval(() => void explorer.refresh(), 1500);
  },
  { immediate: true },
);
onBeforeUnmount(stopWaiting);

/** The party fell in a fight: the run is lost, nothing can be done in it any more. */
const isLost = computed(() => run.value?.status === "lost");
/** Over without this player asking for it: a defeat, or the owner abandoned the run. */
const isEnded = computed(
  () => isLost.value || (run.value?.status === "abandoned" && !leaving.value),
);
const defeatContinue = ref<{ $el: HTMLElement } | null>(null);
// A lost run blocks every action (the explorer's `runOver`); focus goes to the way out.
watch(
  isEnded,
  async (lost) => {
    if (!lost) return;
    await nextTick();
    defeatContinue.value?.$el.focus();
  },
  { immediate: true },
);

const encounterMessage = computed(() => {
  const current = encounter.value;
  if (waitingForOutcome.value) return "The result of the fight is being recorded…";
  if (!current || current.status === "resolved" || current.status === "active")
    return null;
  const count = current.mobIds.length;
  const plural = count > 1 ? "s" : "";
  const foes = current.trigger === "boss" ? "the boss" : `${count} monster${plural}`;
  return current.status === "pending"
    ? `A fight against ${foes} is starting…`
    : `The fight against ${foes} could not start: the combat service is unavailable.`;
});

const board = ref<HTMLElement | null>(null);
const viewport = useBoardViewport(board);
const marketplace = useMarketplace();
const { isOpen: marketplaceOpen, listings, status: marketStatus } = marketplace;
const canBrowse = computed(() => !movementBlocked.value && !leaveOpen.value);
const inventoryOpen = ref(false);
const browsing = computed(() => marketplaceOpen.value || inventoryOpen.value);
const controlsBlocked = computed(() => !canBrowse.value || browsing.value);

function closeMarketplace() {
  marketplace.close();
  void nextTick(() => board.value?.focus());
}

function openInventory() {
  if (ownHero.value && !ownHero.value.ghost) inventoryOpen.value = true;
}

function closeInventory() {
  inventoryOpen.value = false;
  void nextTick(() => board.value?.focus());
}

const drinkPotion = (item: InventoryItem) =>
  explorer.drinkPotion(ownHero.value!.heroId, item);

// A party encounter can start while another player is browsing.
watch(canBrowse, (available) => {
  if (available) return;
  if (marketplaceOpen.value) marketplace.close();
  inventoryOpen.value = false;
});
const copied = ref(false);
const isSandbox = computed(() => import.meta.dev && run.value?.seed === SANDBOX_SEED);
const MOB_KINDS: EnemyKindName[] = ["zombie", "bat", "goblin", "mage"];
const spawnKind = ref<EnemyKindName>("zombie");

onMounted(async () => {
  try {
    const owner = String(route.query.playerId ?? "me");
    ownHeroIds.value = (await usePlayerApi().listHeroes(owner)).map((hero) => hero.id);
  } catch {
    // Without the list the view falls back to the lead hero, as for a solo run.
  }
  await explorer.start();
  // Waits for the first gesture if there was none yet, and loads after the effects.
  dungeonAudio.startAmbience();
  await nextTick();
  board.value?.focus();
});

/**
 * The arrow keys are heard on the board only. The chest modal takes the focus and, once
 * closed, leaves it on <body>: without this the hero no longer answers the keyboard and
 * the game looks frozen after every chest.
 */
watch(
  () => chestLoot.value === null,
  async (closed, wasClosed) => {
    if (!closed || wasClosed) return;
    await nextTick();
    board.value?.focus();
  },
);

watch(
  () => String(route.params.runId),
  (nextRunId, previousRunId) => {
    if (nextRunId !== previousRunId) explorer.dispose();
  },
);
onBeforeUnmount(() => {
  explorer.dispose();
  dungeonAudio.stopAmbience();
});

/** From the keyboard as from the on-screen pad. A step is dropped while a dialog is open. */
const walk = useHeldMove(
  (direction) => controlsBlocked.value || explorer.move(direction),
);

function tap(direction: Direction) {
  walk.press(direction);
  walk.release(direction);
}

function onKeyup(event: KeyboardEvent) {
  const direction = directionForKey(event.code);
  if (direction) walk.release(direction);
}
// On the window: the key may go up once the focus has left the board.
onMounted(() => {
  window.addEventListener("keyup", onKeyup);
  window.addEventListener("blur", walk.stop);
});
onBeforeUnmount(() => {
  window.removeEventListener("keyup", onKeyup);
  window.removeEventListener("blur", walk.stop);
});

function spawnAt(position: Position) {
  if (isSandbox.value && !controlsBlocked.value)
    explorer.spawn(spawnKind.value, position);
}

function onKeydown(event: KeyboardEvent) {
  if (leaveOpen.value || browsing.value) return;
  if (event.code === "KeyB" || event.code === "KeyI") {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    event.preventDefault();
    if (!canBrowse.value || event.repeat) return;
    if (event.code === "KeyB") marketplace.open();
    else openInventory();
    return;
  }
  if (event.code === "KeyM") {
    event.preventDefault();
    dungeonAudio.toggleMuted();
    return;
  }
  if (event.code === "KeyE") {
    event.preventDefault();
    if (!movementBlocked.value) explorer.openChest();
    return;
  }
  const direction = directionForKey(event.code);
  if (!direction) return;
  event.preventDefault();
  walk.press(direction);
}

async function copyShareLink() {
  if (!run.value) return;
  // Resolved by the router, so that the link carries the base path of the game.
  const { href } = router.resolve({
    path: JOIN_GAME_PATH,
    query: { seed: run.value.seed },
  });
  const url = `${window.location.origin}${href}`;
  await navigator.clipboard.writeText(url);
  copied.value = true;
  setTimeout(() => (copied.value = false), 2000);
}
</script>

<template>
  <div class="dungeon-page" :inert="browsing">
    <p v-if="status === 'loading'" class="dungeon-page__status">Opening the dungeon…</p>

    <p v-else-if="status === 'error'" class="dungeon-page__status" role="alert">
      The dungeon could not be loaded: {{ errorMessage }}
    </p>

    <template v-else-if="loaded && run">
      <!-- ADR-FE-015: documented gameplay exception. The board takes the
           arrow keys, so it is a focusable application region with
           instructions; on touch screens the same moves are buttons.
           WAI-ARIA makes `application` a focusable widget, which Sonar's
           tabindex rule (Web:S6845) does not know: hence the NOSONAR. -->
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
      <div
        ref="board"
        class="dungeon-page__board"
        role="application"
        aria-label="Dungeon"
        data-cy="dungeon-view"
        aria-describedby="dungeon-help"
        :tabindex="0"
        @keydown="onKeydown"
      >
        <!-- NOSONAR -->
        <DungeonViewport
          :loaded="loaded"
          :sandbox="isSandbox"
          :hero="hero"
          :teammates="teammates"
          :facing="facing"
          :ghost="isGhost"
          :appearance="appearance"
          :revealed="revealed"
          :reveal-version="revealVersion"
          :bump="bump"
          :viewport="viewport"
          :floor-boss-defeated="floorBossDefeated"
          :mobs="mobs"
          :dying-mobs="dyingMobs"
          :opened-chest-element-ids="run.openedChestElementIds"
          :openable-chest-element-id="openableChest?.id ?? null"
          @open-chest="explorer.openChest"
          @tile="spawnAt"
        />
      </div>

      <fieldset v-if="isSandbox" class="dungeon-page__panel dungeon-page__sandbox">
        <legend>Sandbox: click a tile or use Tab, arrows and Enter</legend>
        <label v-for="kind in MOB_KINDS" :key="kind">
          <input
            v-model="spawnKind"
            type="radio"
            name="spawn-kind"
            :value="kind"
            @change="board?.focus()"
          />
          {{ kind }}
        </label>
      </fieldset>

      <header class="dungeon-page__panel dungeon-page__hud">
        <h1 class="dungeon-page__title">
          Floor {{ run.currentFloor + 1
          }}<span v-if="run.floorCount > 1"> / {{ run.floorCount }}</span>
        </h1>
        <dl class="dungeon-page__facts">
          <div>
            <dt>Turn</dt>
            <dd>{{ run.turn }}</dd>
          </div>
          <div>
            <dt>Rooms</dt>
            <dd>{{ visitedRoomIds.length }} / {{ loaded.floor.rooms.length }}</dd>
          </div>
        </dl>
        <!-- The page is mounted again on the way back from a fight: so is the XP. Only a
             won fight gives XP: a lost run has none to wait for. -->
        <SelectedHeroXp
          :after-combat="isLost || isGhost ? null : leftCombatId"
          :inventory-link="false"
          @selected="selectedHeroId = $event"
        />
        <HeroGauges
          v-if="ownHero"
          :key="ownHero.heroId"
          :hero="ownHero"
          @sheet="heroSheet = $event"
        />
        <div class="dungeon-page__links">
          <AudioMuteToggle />
          <UiButton
            v-if="ownHero"
            :variant="ButtonVariant.GHOST"
            :size="ButtonSize.SM"
            :disabled="!canBrowse"
            aria-haspopup="dialog"
            aria-keyshortcuts="I"
            title="Inventory (I)"
            @click="openInventory"
          >
            Inventory
          </UiButton>
          <UiButton
            :variant="ButtonVariant.GHOST"
            :size="ButtonSize.SM"
            :disabled="!canBrowse"
            aria-haspopup="dialog"
            aria-keyshortcuts="B"
            title="Marketplace (B)"
            @click="marketplace.open"
          >
            Marketplace
          </UiButton>
          <UiButton
            :variant="ButtonVariant.GHOST"
            :size="ButtonSize.SM"
            @click="copyShareLink"
          >
            {{ copied ? "Link copied" : "Share" }}
          </UiButton>
          <UiButton
            v-if="mustAbandon"
            ref="leaveButton"
            :variant="ButtonVariant.GHOST"
            :size="ButtonSize.SM"
            @click="openLeave"
          >
            Leave
          </UiButton>
          <NuxtLink v-else to="/players/play" class="dungeon-page__leave"
            >Leave</NuxtLink
          >
        </div>
      </header>

      <aside class="dungeon-page__panel dungeon-page__map" aria-label="Map">
        <DungeonMinimap
          :rooms="loaded.floor.rooms"
          :visited-room-ids="visitedRoomIds"
          :current-room-id="currentRoom?.id ?? null"
          :current-corridor="currentCorridor ?? null"
        />
      </aside>

      <div class="dungeon-page__actions">
        <!-- A live status message, not a form field: it has nothing to label. -->
        <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -->
        <output
          v-if="run.status === 'won'"
          class="dungeon-page__panel dungeon-page__victory"
        >
          Victory! The final boss is defeated.
        </output>
        <section
          v-if="party.length > 1"
          class="dungeon-page__panel dungeon-page__party"
          aria-label="Party"
        >
          <ul>
            <li
              v-for="(member, index) in party"
              :key="member.playerId"
              :class="`dungeon-page__member--${member.presence}`"
            >
              <span class="dungeon-page__presence-dot" aria-hidden="true" />
              Member {{ index + 1
              }}{{ member.playerId === selfPlayerId ? " (you)" : "" }}:
              {{ presenceLabels[member.presence] }}
            </li>
          </ul>
        </section>
        <div v-if="notice" class="dungeon-page__panel dungeon-page__notice">
          <output aria-label="Reconnection notice" aria-live="polite">{{
            notice
          }}</output>
          <button
            type="button"
            class="dungeon-page__retry"
            @click="explorer.dismissNotice"
          >
            OK
          </button>
        </div>
        <p
          v-if="errorMessage"
          class="dungeon-page__panel dungeon-page__error"
          role="alert"
        >
          {{ errorMessage }}
        </p>
        <p
          v-if="run.status === 'active' && run.combatEnabled === false"
          class="dungeon-page__panel dungeon-page__no-combat"
          role="note"
        >
          No fight in this run: it was started without a hero, so touching a mob only
          removes it. To fight, start your run from the
          <NuxtLink to="/players/play">lobby</NuxtLink> with a hero.
        </p>
        <div
          v-if="encounterMessage"
          class="dungeon-page__panel dungeon-page__encounter"
          aria-live="polite"
        >
          <p>{{ encounterMessage }}</p>
          <button
            v-if="encounter?.status === 'failed'"
            type="button"
            class="dungeon-page__retry"
            :disabled="explorer.isRetrying.value"
            @click="explorer.retryFight"
          >
            Retry
          </button>
        </div>
      </div>

      <DungeonControls
        class="dungeon-page__pad"
        :disabled="controlsBlocked"
        @move="tap"
      />

      <p id="dungeon-help" class="visually-hidden">
        Arrow keys, WASD or ZQSD to move, one tile per turn. Press E while standing on
        or next to a chest to open it.
        <template v-if="ownHero">Press I to open the bag of your hero.</template>
        Press B to browse the marketplace. Press M to mute or unmute the sound. Walk
        into the boss of the floor to fight it; once it is defeated, walk into the gate
        behind it to go down.
      </p>
      <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>

      <div
        v-if="isEnded"
        class="dungeon-page__defeat"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dungeon-defeat-title"
        aria-describedby="dungeon-defeat-text"
      >
        <div class="dungeon-page__defeat-card">
          <h1 id="dungeon-defeat-title">{{ isLost ? "Defeat…" : "Run abandoned" }}</h1>
          <p id="dungeon-defeat-text">
            {{
              isLost
                ? `Your party fell on floor ${run.currentFloor + 1}.`
                : "The owner ended this run."
            }}
            This exploration is over.
          </p>
          <NuxtLink
            ref="defeatContinue"
            to="/players/play"
            class="dungeon-page__defeat-link"
          >
            Back to the lobby
          </NuxtLink>
        </div>
      </div>

      <MarketplaceModal
        v-if="marketplaceOpen"
        :status="marketStatus"
        :listings="listings"
        @refresh="marketplace.refresh"
        @close="closeMarketplace"
      />
      <HeroInventoryModal
        v-if="inventoryOpen && ownHero"
        :hero-id="ownHero.heroId"
        :hero="heroSheet"
        :drink="drinkPotion"
        :unconfirmed-drinks="unconfirmedDrinks"
        @close="closeInventory"
      >
        <template #gauges><HeroGauges :hero="ownHero" /></template>
      </HeroInventoryModal>
      <ChestLootModal
        v-if="chestLoot"
        :interaction="chestLoot"
        @claimed="explorer.markChestClaimed"
        @retry="explorer.retryChestLoot"
        @close="explorer.closeChestLoot"
      />
      <UiModal
        :model-value="leaveOpen"
        :title="leavesAlone ? 'Leave this run?' : 'Abandon this run?'"
        :size="ModalSize.SM"
        :show-close-button="!leaving"
        :close-on-backdrop="!leaving"
        :close-on-escape="!leaving"
        @close="closeLeave"
      >
        <p class="dungeon-page__leave-copy">
          {{
            leavesAlone
              ? "Your hero leaves the party, which goes on without you, and is free to start another run."
              : "This ends the current run and frees your hero to start another one."
          }}
        </p>
        <p v-if="leaveError" class="dungeon-page__leave-copy" role="alert">
          {{ leaveError }}
        </p>
        <template #footer>
          <UiButton
            ref="keepPlayingButton"
            :variant="ButtonVariant.GHOST"
            :disabled="leaving"
            @click="closeLeave"
          >
            Keep playing
          </UiButton>
          <UiButton :busy="leaving" :disabled="!mustAbandon" @click="abandonRun">
            {{ leavesAlone ? "Leave run" : "Abandon run" }}
          </UiButton>
        </template>
      </UiModal>
    </template>
  </div>
</template>

<style scoped lang="scss">
.dungeon-page__leave-copy {
  color: var(--color-text-primary);
}

.dungeon-page__defeat {
  position: absolute;
  z-index: calc(var(--z-overlay) + 1);
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 60%);
}

.dungeon-page__defeat-card {
  display: grid;
  gap: var(--space-3);
  justify-items: center;
  padding: var(--space-6) var(--space-7);
  border: 3px solid var(--palette-parchment-700);
  border-radius: 18px;
  background: var(--palette-parchment-300);
  color: var(--palette-charcoal-700);
  font-family: var(--font-family-display);
  text-align: center;

  h1 {
    margin: 0;
    font-size: 2.5rem;
    color: var(--palette-blood-600);
  }

  p {
    margin: 0;
  }
}

.dungeon-page__defeat-link {
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--palette-charcoal-700);
  border-radius: 10px;
  background: #fff;
  color: inherit;
  font-weight: 700;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--color-focus-ring);
    outline-offset: 2px;
  }
}

.dungeon-page__no-combat {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.dungeon-page__encounter,
.dungeon-page__notice {
  display: flex;
  align-items: center;
  gap: var(--space-3);

  p {
    margin: 0;
  }
}

.dungeon-page__party ul {
  display: grid;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.dungeon-page__presence-dot {
  display: inline-block;
  width: 0.6em;
  height: 0.6em;
  margin-right: var(--space-1);
  border-radius: 50%;
  background: currentcolor;
}

// The colour only repeats the text label (ADR-FE-015).
.dungeon-page__member--connected .dungeon-page__presence-dot {
  background: var(--color-success);
}

.dungeon-page__member--disconnected .dungeon-page__presence-dot {
  background: var(--color-accent);
}

.dungeon-page__member--absent .dungeon-page__presence-dot,
.dungeon-page__member--notJoined .dungeon-page__presence-dot {
  background: var(--color-text-muted);
}

.dungeon-page__retry {
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-raised);
  color: var(--color-text-primary);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--color-focus-ring);
    outline-offset: 2px;
  }
}

.dungeon-page {
  position: absolute;
  inset: 0;
  overflow: hidden;
  // The void of the tileset itself: the outer faces of the walls fade into it.
  background-color: #000f0d;

  &__board {
    position: absolute;
    inset: 0;
    overflow: hidden;

    &:focus-visible {
      outline: 3px solid var(--color-focus-ring);
      outline-offset: -3px;
    }
  }

  // Overlays float over the board, which stays visible around them.
  &__panel {
    position: absolute;
    z-index: var(--z-overlay);
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-md);
    background-color: color-mix(in srgb, var(--color-surface-raised) 82%, transparent);
    box-shadow: var(--shadow-md);
    backdrop-filter: blur(4px);
  }

  &__hud {
    top: var(--space-4);
    left: var(--space-4);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-5);
    max-inline-size: calc(100% - 2 * var(--space-4));
    @media (max-width: 480px) {
      padding: var(--space-2);
      gap: var(--space-2);
    }
  }

  &__title {
    margin: 0;
    font-size: var(--font-size-lg);
    white-space: nowrap;
  }

  &__facts {
    display: flex;
    gap: var(--space-4);
    margin: 0;

    dt {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
      text-transform: uppercase;
    }

    dd {
      margin: 0;
      font-variant-numeric: tabular-nums;
    }
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    @media (max-width: 480px) {
      gap: var(--space-1);
    }
  }

  &__leave {
    font-size: var(--font-size-sm);
  }

  &__map {
    top: var(--space-4);
    right: var(--space-4);
    display: grid;
    place-items: center;
    min-inline-size: 7rem;
    min-block-size: 5rem;

    // On a narrow screen the HUD, XP included, takes the top: the map goes below it.
    @media (max-width: 1100px) {
      top: auto;
      bottom: var(--space-4);
      left: var(--space-4);
      right: auto;
    }
  }
  &__sandbox {
    top: 50%;
    left: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    translate: 0 -50%;

    legend {
      float: left;
      margin-block-end: var(--space-2);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }

    label {
      display: flex;
      gap: var(--space-2);
      text-transform: capitalize;
    }
  }

  &__actions {
    position: absolute;
    z-index: var(--z-overlay);
    bottom: var(--space-6);
    left: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    translate: -50% 0;
    inline-size: max-content;
    max-inline-size: calc(100% - 2 * var(--space-4));

    > .dungeon-page__panel {
      position: static;
    }
  }

  &__victory {
    display: block;
    margin: 0;
    color: var(--color-accent);
    font-weight: 600;
  }

  &__error {
    margin: 0;
    color: var(--color-danger);
    font-size: var(--font-size-sm);
  }

  // The directional pad is for touch screens: with a mouse, the keyboard plays.
  &__pad {
    position: absolute;
    z-index: var(--z-overlay);
    right: var(--space-4);
    bottom: var(--space-4);

    @media (hover: hover) and (pointer: fine) {
      display: none;
    }
  }

  &__status {
    position: absolute;
    top: 50%;
    left: 50%;
    margin: 0;
    translate: -50% -50%;
    color: var(--color-text-muted);
  }
}
</style>
