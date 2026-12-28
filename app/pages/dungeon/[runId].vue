<script setup lang="ts">
/**
 * The exploration screen. Client-rendered (ADR-FE-004): see routeRules.
 * Composes the dungeon feature; holds no rule of its own.
 */
import { usePlayerApi } from "~/features/player/api/playerApi";
import { useDungeonAudio } from "~/features/dungeon/audio/useDungeonAudio";
import DungeonControls from "~/features/dungeon/components/DungeonControls.vue";
import DungeonHud from "~/features/dungeon/components/DungeonHud.vue";
import DungeonMinimap from "~/features/dungeon/components/DungeonMinimap.vue";
import DungeonViewport from "~/features/dungeon/components/DungeonViewport.vue";
import HeroGauges from "~/features/dungeon/components/HeroGauges.vue";
import { useBoardViewport } from "~/features/dungeon/composables/useBoardViewport";
import { useDungeonExplorer } from "~/features/dungeon/composables/useDungeonExplorer";
import { useHeldMove } from "~/features/dungeon/composables/useHeldMove";
import { directionForKey } from "~/features/dungeon/dungeonRules";
import { SANDBOX_SEED } from "~/features/dungeon/seed";
import { useCampNavigation } from "~/features/player/composables/useCampNavigation";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import type { Direction, EnemyKindName, Position } from "~/features/dungeon/types";
import type { HeroProgress, HeroSheet } from "~/features/player/types";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import { PlayerHubClient, playerHubUrl } from "~/features/player/api/playerHub";
import ChestLootModal from "~/features/reward/components/ChestLootModal.vue";
import HeroInventoryModal from "~/features/reward/components/HeroInventoryModal.vue";
import MarketplaceModal from "~/features/reward/components/MarketplaceModal.vue";
import { useMarketplace } from "~/features/reward/composables/useMarketplace";
import type { InventoryItem } from "~/features/reward/types";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";
import { ModalSize } from "~/shared/ui/UiModal.vue";

// A run id change remounts the explorer after its in-flight work is invalidated.
definePageMeta({ layout: "game", key: (route) => route.fullPath });
useHead({ title: "Exploration" });

const route = useRoute();
const router = useRouter();
const { backToCamp } = useCampNavigation();
const config = useRuntimeConfig();
const leaveOpen = ref(false);
const leaving = ref(false);
const leaveError = ref("");
const hud = ref<{ focusLeave: () => void } | null>(null);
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
const loadedHeroSheet = ref<HeroSheet | null>(null);
const heroSheet = computed(() =>
  loadedHeroSheet.value?.id === ownHero.value?.heroId ? loadedHeroSheet.value : null,
);
const hudProgress = ref<HeroProgress>();
const inventoryProgress = computed(() =>
  hudProgress.value?.heroId === ownHero.value?.heroId ? hudProgress.value : undefined,
);
/** What the gauges show, read the same way: the bag blocks a potion that would do nothing. */
const ownGauges = computed(() => {
  if (!ownHero.value || !heroSheet.value) return null;
  const maxHp = heroSheet.value.maximumHealth;
  const maxMana = heroSheet.value.maximumMana ?? 0;
  const { currentHp, currentMana } = ownHero.value;
  return {
    hp: Math.min(currentHp ?? maxHp, maxHp),
    maxHp,
    mana: Math.min(currentMana ?? maxMana, maxMana),
    maxMana,
  };
});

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
  hud.value?.focusLeave();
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
    await backToCamp();
  } catch (cause) {
    leaveError.value =
      cause instanceof Error ? cause.message : "Unable to leave the run.";
  } finally {
    leaving.value = false;
    await hub.disconnect();
  }
}

/**
 * The fight the player just left, stored on the router's history entry.
 * Combat reports the outcome to Dungeon before the fight screen can be
 * left, but if that report is late (Dungeon was down, it is retried every few seconds),
 * the run still shows this fight as active: without this, the page would send the player
 * straight back into a finished fight, again and again.
 */
const leftCombatId = computed(() => {
  const value = router.options.history.state.lanternFinishedCombat;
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
    void router.replace({
      path: `/combat/${encodeURIComponent(combatId)}`,
      state: { lanternDungeonPlayer: selfPlayerId.value, lanternFinishedCombat: null },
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

let equipmentRefresh: ReturnType<typeof setInterval> | undefined;

onMounted(async () => {
  equipmentRefresh = setInterval(() => {
    if (document.visibilityState === "visible" && run.value)
      void explorer.loadHeroAppearance(false);
  }, 15_000);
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
  clearInterval(equipmentRefresh);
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
    path: PLAY_PATH,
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

      <DungeonHud
        ref="hud"
        class="dungeon-page__hud"
        :floor="run.currentFloor + 1"
        :floor-count="run.floorCount"
        :dungeon-level="run.dungeonLevel"
        :turn="run.turn"
        :rooms-visited="visitedRoomIds.length"
        :rooms-total="loaded.floor.rooms.length"
        :party="party"
        :self-player-id="selfPlayerId"
        :has-hero="Boolean(ownHero)"
        :can-browse="canBrowse"
        :copied="copied"
        :must-abandon="mustAbandon"
        @inventory="openInventory"
        @marketplace="marketplace.open"
        @share="copyShareLink"
        @leave="openLeave"
      >
        <template #hero>
          <!-- The page is mounted again on the way back from a fight: so is the XP. Only
               a won fight gives XP: a lost run has none to wait for. -->
          <SelectedHeroXp
            :after-combat="isLost || isGhost ? null : leftCombatId"
            :hero-id="ownHero?.heroId"
            :hero-sheet="heroSheet"
            @selected="selectedHeroId = $event"
            @progress="hudProgress = $event"
          />
          <HeroGauges
            v-if="ownHero"
            :key="ownHero.heroId"
            :hero="ownHero"
            @sheet="loadedHeroSheet = $event"
          />
        </template>
      </DungeonHud>

      <aside class="dungeon-page__panel dungeon-page__map" aria-label="Map">
        <p class="dungeon-page__map-title" aria-hidden="true">
          <UiPixelIcon name="map" /> Map
        </p>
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
        <div v-if="notice" class="dungeon-page__panel dungeon-page__notice">
          <output aria-label="Reconnection notice" aria-live="polite">{{
            notice
          }}</output>
          <UiButton
            :variant="ButtonVariant.GHOST"
            :size="ButtonSize.SM"
            @click="explorer.dismissNotice"
          >
            OK
          </UiButton>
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
          removes it. Choose a hero and start a new run from
          <NuxtLink :to="PLAY_PATH">Camp</NuxtLink> to fight.
        </p>
        <div
          v-if="encounterMessage"
          class="dungeon-page__panel dungeon-page__encounter"
          aria-live="polite"
        >
          <p>{{ encounterMessage }}</p>
          <UiButton
            v-if="encounter?.status === 'failed'"
            :size="ButtonSize.SM"
            :busy="explorer.isRetrying.value"
            @click="explorer.retryFight"
          >
            Retry
          </UiButton>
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
        into the boss of the floor to fight it. Once it is defeated, walk into the gate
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
          <UiButton ref="defeatContinue" @click="backToCamp">Back to Camp</UiButton>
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
        :progress="inventoryProgress"
        :drink="drinkPotion"
        :unconfirmed-drinks="unconfirmedDrinks"
        :gauges="ownGauges"
        @close="closeInventory"
        @equipment-changed="explorer.loadHeroAppearance"
      >
        <template #gauges
          ><HeroGauges :hero="ownHero" :hero-sheet="heroSheet"
        /></template>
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

  // Overlays float over the board, which stays visible around them: the night surface of
  // the menus in a notched pixel frame.
  &__panel {
    position: absolute;
    z-index: var(--z-overlay);
    margin: 0;
    padding: var(--space-2) var(--space-3);
    background-color: color-mix(in srgb, var(--color-surface-base) 90%, transparent);
    box-shadow: var(--frame-strong), var(--shadow-md);

    @include bp.from("md") {
      padding: var(--space-3) var(--space-4);
    }
  }

  // ---- Map: bottom left on a phone, top right from a tablet up ------------------------
  &__map {
    bottom: calc(var(--space-2) + var(--pixel));
    left: calc(var(--space-2) + var(--pixel));
    display: grid;
    gap: var(--space-2);
    justify-items: center;
    min-inline-size: 6rem;
    max-inline-size: calc(100% - 12rem);
    padding: var(--space-2);
    --cell-size: 0.625rem;

    @include bp.from("md") {
      top: calc(var(--space-4) + var(--pixel));
      right: calc(var(--space-4) + var(--pixel));
      bottom: auto;
      left: auto;
      min-inline-size: 9rem;
      max-inline-size: 22rem;
      padding: var(--space-3);
      --cell-size: 1rem;
    }
  }

  &__map-title {
    display: none;

    @include bp.from("md") {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      justify-self: stretch;
      margin: 0;
      padding-block-end: var(--space-2);
      border-block-end: var(--pixel) solid var(--color-border-subtle);
      color: var(--color-text-muted);
      font-family: var(--font-family-display);
      font-size: 1.125rem;
      line-height: 1;
    }
  }

  // ---- Messages: centred, above the pad and the map ------------------------------------
  &__actions {
    position: absolute;
    z-index: var(--z-overlay);
    bottom: 11.5rem;
    left: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    translate: -50% 0;
    inline-size: max-content;
    max-inline-size: calc(100% - 2 * var(--space-4));

    @include bp.from("lg") {
      bottom: var(--space-6);
      max-inline-size: min(36rem, calc(100% - 2 * var(--space-4)));
    }

    > .dungeon-page__panel {
      position: static;
    }
  }

  &__victory {
    display: block;
    color: var(--color-text-highlight);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    box-shadow: var(--frame-accent), var(--shadow-md);
  }

  &__error {
    color: var(--color-danger);
    font-size: var(--font-size-sm);
    box-shadow: var(--frame-danger), var(--shadow-md);
  }

  &__no-combat {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__encounter,
  &__notice {
    display: flex;
    align-items: center;
    gap: var(--space-3);

    p {
      margin: 0;
    }
  }

  &__encounter {
    box-shadow: var(--frame-accent), var(--shadow-md);
  }

  // The directional pad is for touch screens: with a mouse, the keyboard plays.
  &__pad {
    position: absolute;
    z-index: var(--z-overlay);
    right: var(--space-3);
    bottom: var(--space-3);

    @media (hover: hover) and (pointer: fine) {
      display: none;
    }
  }

  &__sandbox {
    top: 50%;
    left: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    translate: 0 -50%;

    legend {
      float: left;
      margin-block-end: var(--space-2);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-bold);
    }

    label {
      display: flex;
      gap: var(--space-2);
      text-transform: capitalize;
    }
  }

  &__status {
    position: absolute;
    top: 50%;
    left: 50%;
    margin: 0;
    translate: -50% -50%;
    color: var(--color-text-muted);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
  }

  &__leave-copy {
    margin: 0;
    color: var(--color-text-primary);
  }

  // ---- End of the run: the dialog of the menus, in the frame of danger ----------------
  &__defeat {
    position: absolute;
    z-index: calc(var(--z-overlay) + 1);
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    place-items: safe center;
    padding: var(--space-4);
    background: rgb(16 13 20 / 72%);
  }

  &__defeat-card {
    display: grid;
    gap: var(--space-4);
    justify-items: center;
    max-inline-size: 28rem;
    max-block-size: 100%;
    min-block-size: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: var(--space-6) var(--space-5) var(--space-5);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-danger), var(--shadow-lg);
    color: var(--color-text-muted);
    text-align: center;

    @include bp.from("md") {
      padding: var(--space-6) var(--space-7) var(--space-5);
    }

    h1 {
      margin: 0;
      color: var(--color-danger);
      font-size: var(--font-size-2xl);
    }

    p {
      margin: 0;
    }
  }
}
</style>
