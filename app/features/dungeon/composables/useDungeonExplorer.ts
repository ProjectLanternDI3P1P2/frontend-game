/**
 * State of one exploration: the run, the displayed hero, the fog of war.
 *
 * Moves are PREDICTED (ADR-FE-008): the hero moves as soon as the key is
 * pressed if the tile is walkable, and the request follows. Requests are sent
 * one at a time, in order, because the game is turn-based. If the backend
 * refuses a move or the network fails, the queued moves are dropped and the
 * authoritative run is read again: the client never keeps a position the
 * backend did not accept.
 */
import { computed, ref, shallowReactive, shallowRef, watch } from "vue";
import {
  DungeonHubError,
  defeatFloorBoss,
  drinkPotion as requestDrinkPotion,
  fetchRunHeroes,
  joinDungeon,
  moveHero,
  onDungeonStateChanged,
  onHubReconnected,
  rejoinDungeon,
  retryEncounter,
  openChest as requestOpenChest,
  spawnMob,
} from "../api/dungeonApi";
import { DungeonCommandRefusedError } from "../api/dungeonHub";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import type { DecodedFloor } from "../dungeonMap";
import {
  Cell,
  cellAt,
  corridorAt,
  decodeVisitedTiles,
  elementsAt,
  goesDown,
  isWalkableAt,
  roomAt,
  step,
} from "../dungeonMap";
import { diffRunCues } from "../audio/diffRunCues";
import type { DungeonSound } from "../audio/useDungeonAudio";
import { SILENT_DUNGEON } from "../audio/useDungeonAudio";
import { MOB_DEATH_MS, MOVE_COOLDOWN_MS, potionGain, reveal } from "../dungeonRules";
import { heroAppearanceFromPlayer, isKnownPlayerAppearance } from "../tiles/hero";
import type {
  Direction,
  DungeonElement,
  DungeonRoom,
  DungeonRunResponse,
  EnemyKindName,
  MobState,
  Position,
  RunHeroResponse,
} from "../types";
import { successFeedback } from "~/features/reward/inventoryRules";
import {
  FeedbackTone,
  InventoryAction,
  type ChestLootInteraction,
  type InventoryFeedback,
  type InventoryItem,
} from "~/features/reward/types";
import type { LoadedFloor } from "./useDungeonFloor";
import { loadFloor, prefetchFloor } from "./useDungeonFloor";

/** Moves typed ahead of the server. Beyond it, key repeats are ignored. */
const MAX_PENDING_MOVES = 4;
/** Past this, a chest opening is given up and the modal offers Retry (Dungeon makes it idempotent). */
export const CHEST_REQUEST_TIMEOUT_MS = 15_000;

/** Past this, the outcome of a drink is unknown and the moves waiting behind it go on. */
export const DRINK_REQUEST_TIMEOUT_MS = 15_000;

/** The refusals that prove the command did nothing. After anything else, it may have. */
const CERTAIN_REFUSALS = new Set([
  "validation",
  "forbidden",
  "notFound",
  "conflict",
  "inCombat",
  "refused",
]);

interface PotionDrink {
  runId: string;
  item: InventoryItem;
  commandId: string;
  /** An attempt may have taken the potion without healing the hero. */
  uncertain: boolean;
}

/**
 * The drinks not settled yet, by run and item. A potion may be taken before the answer is
 * lost: only a retry with the same command id then gives its effect. Kept out of the
 * explorer because a fight unmounts the page, and the retry may come after it.
 * ponytail: lost on a page reload; sessionStorage if that proves to matter.
 */
const drinks = shallowReactive(new Map<string, PotionDrink>());

/**
 * How long the hero's look may hold back the first frame. It is cosmetic: past this, the run
 * shows with the default hero rather than wait on Player (Dungeon's own call to Player is
 * bounded to 2 s per hero).
 */
export const HERO_APPEARANCE_TIMEOUT_MS = 3000;

export type ExplorerStatus = "loading" | "ready" | "error";

/** Where the drawn hero's look comes from. */
export type HeroAppearanceSource =
  /** Not received yet: the default look. */
  | "pending"
  /** The look chosen in Player's hero editor, drawn as chosen. */
  | "chosen"
  /** Chosen, but with a code the client cannot draw: the default for that part. */
  | "unrecognized"
  /** Player could not describe the hero (unknown, unreachable): the default look. */
  | "player-default"
  /** A run started without Player (development launcher): the default look. */
  | "no-hero"
  /** The request failed or timed out: the default look. */
  | "unavailable";

export interface HeroAppearanceReport {
  source: Exclude<HeroAppearanceSource, "pending">;
  durationMs: number;
}

export interface DungeonExplorerOptions {
  /** ADR-FE-016: silent unless the page wires the dungeon's sounds. */
  sound?: DungeonSound;
  /** Heroes of the connected player: each hero walks on its own, this view follows these. */
  ownHeroIds?: () => string[];
  /** ADR-FE-013: told once per load where the hero's look came from and how long it took. */
  onHeroAppearance?: (report: HeroAppearanceReport) => void;
}

export function useDungeonExplorer(
  runId: string,
  options: DungeonExplorerOptions = {},
) {
  const sound = options.sound ?? SILENT_DUNGEON;
  const run = shallowRef<DungeonRunResponse | null>(null);
  const loaded = shallowRef<LoadedFloor | null>(null);
  const hero = ref<Position>({ x: 0, y: 0 });
  /** The place of the hero of this player: the lead hero's `hero` only when none is known. */
  function ownPosition(state: DungeonRunResponse): Position {
    const ids = options.ownHeroIds?.() ?? [];
    const mine = state.heroes?.find(
      (candidate) =>
        ids.includes(candidate.heroId) &&
        candidate.x !== undefined &&
        candidate.y !== undefined,
    );
    return mine ? { x: mine.x ?? 0, y: mine.y ?? 0 } : state.hero;
  }
  const looks = shallowRef(
    new Map<string, ReturnType<typeof heroAppearanceFromPlayer>>(),
  );
  /** The other heroes of the party, on the floor, where the server last saw them. */
  const teammates = computed(() => {
    const ids = options.ownHeroIds?.() ?? [];
    return (run.value?.heroes ?? [])
      .filter(
        (candidate) =>
          candidate.x !== undefined &&
          candidate.y !== undefined &&
          !ids.includes(candidate.heroId) &&
          !samePosition({ x: candidate.x, y: candidate.y }, hero.value),
      )
      .map((candidate) => ({
        ...candidate,
        appearance: looks.value.get(candidate.heroId),
      }));
  });
  /** The look of the hero: the default one until Player's is received (`loadHeroAppearance`). */
  const appearance = shallowRef(heroAppearanceFromPlayer(null));
  const appearanceSource = ref<HeroAppearanceSource>("pending");
  const status = ref<ExplorerStatus>("loading");
  const errorMessage = ref<string | null>(null);
  const announcement = ref("");
  /** Reward owns the presentation state; Dungeon owns when the interaction may start. */
  // Opening changes the sprite. Only Reward can confirm that no claim remains.
  const unavailableChests = ref(new Set<string | number>());
  const chestLoot = shallowRef<ChestLootInteraction | null>(null);
  /** Changes identity on every refused key, so the view can replay its bump. */
  const bump = shallowRef<{ direction: Direction; id: number } | null>(null);
  /** Where the hero last tried to go: the view turns it that way. */
  const facing = ref<Direction>("south");
  const pendingMoves = ref(0);

  // The fog lives in a typed array; the version counter is what Vue tracks.
  const revealed = shallowRef<Uint8Array>(new Uint8Array(0));
  const revealVersion = ref(0);
  const visitedRoomIds = ref<number[]>([]);

  let queue: Promise<void> = Promise.resolve();
  let generation = 0;
  let bumpCount = 0;
  let isFighting = false;
  let answerPending = false;
  let chestRequestGeneration = 0;
  /** One per opening, kept for its retries: the server answers the same loot again. */
  let chestCommandId: string | null = null;
  let heroAppearanceAbortController: AbortController | null = null;
  let disposed = false;
  /** Stops listening to the Hub when the explorer leaves the page. */
  let delayedState: DungeonRunResponse | null = null;
  let unsubscribers: (() => void)[] = [];

  /** What the server wants the player to know, e.g. back after a long absence. */
  const notice = ref<string | null>(null);

  const floor = computed<DecodedFloor | null>(() => loaded.value?.floor ?? null);
  const currentRoom = computed(() =>
    floor.value ? roomAt(floor.value, hero.value) : undefined,
  );
  /** The two rooms the corridor under the hero joins, for the minimap. */
  const currentCorridor = computed(() =>
    floor.value ? corridorAt(floor.value, hero.value) : undefined,
  );
  const floorBossDefeated = computed(() => run.value?.floorBossDefeated ?? false);
  /**
   * The hero of this player is knocked out: it walks as a ghost. It sees neither the mobs nor
   * anything the living heroes have not revealed, so that it cannot scout for them.
   */
  const isGhost = computed(() => ownState.value?.ghost === true);
  /** Where the server last saw the mobs: they move on its turn, not on the prediction. */
  const mobs = computed(() => (isGhost.value ? [] : (run.value?.mobs ?? [])));
  /** Mobs the last turn killed: they slide to where they fell, then fade out. */
  const dyingMobs = shallowRef<MobState[]>([]);
  /** The fight in progress, or the one settled this turn (shown once). */
  const encounter = computed(() => run.value?.encounter ?? null);
  /** A fight is on or waiting: the party cannot move until Combat reports the outcome. */
  const inCombat = computed(
    () => encounter.value !== null && encounter.value.status !== "resolved",
  );
  /** The members of the party and whether each is with the others right now. */
  const party = computed(() => run.value?.party ?? []);
  /** Contacts open real fights in Combat (else the stand-in: a contact kills the mob). */
  const combatEnabled = computed(() => run.value?.combatEnabled === true);
  /** The run is over (lost, won, abandoned): the server accepts no action in it any more. */
  const runOver = computed(() => run.value !== null && run.value.status !== "active");
  const ownState = computed(() =>
    run.value?.heroes?.find((member) => options.ownHeroIds?.().includes(member.heroId)),
  );
  const movementBlocked = computed(
    () =>
      disposed ||
      chestLoot.value !== null ||
      inCombat.value ||
      runOver.value ||
      Boolean(ownState.value?.atGate),
  );

  // The server dates each death: only a new turn brings new deaths to show.
  watch(
    run,
    (next, previous) => {
      if (!next || !previous || next.turn === previous.turn) return;
      const killed = next.killedMobs;
      if (killed.length === 0 || isGhost.value) return;
      dyingMobs.value = [...dyingMobs.value, ...killed];
      setTimeout(() => {
        dyingMobs.value = dyingMobs.value.filter((mob) => !killed.includes(mob));
      }, MOVE_COOLDOWN_MS + MOB_DEATH_MS);
    },
    { flush: "sync" },
  );
  // ADR-FE-016: what the server confirms is heard from the snapshots alone.
  watch(
    run,
    (next, previous) => {
      if (disposed) return;
      for (const cue of diffRunCues(previous ?? null, next)) sound.play(cue);
    },
    { flush: "sync" },
  );
  /** In the boss room, boss still standing: the fight can start. */
  const canFightBoss = computed(
    () =>
      run.value?.status === "active" &&
      !floorBossDefeated.value &&
      currentRoom.value?.type === "boss",
  );
  const openableChest = computed<DungeonElement | null>(() => {
    const state = run.value;
    const current = floor.value;
    if (
      state?.status !== "active" ||
      !current ||
      isGhost.value ||
      ownState.value?.atGate
    )
      return null;
    const nearby = current.elements.filter(
      (element) =>
        element.type === "item" &&
        !unavailableChests.value.has(element.id) &&
        Math.abs(element.x - hero.value.x) <= 1 &&
        Math.abs(element.y - hero.value.y) <= 1,
    );
    // Prefer a new chest if both are in reach. A replay after a reload is safe.
    return (
      nearby.find((chest) => !state.openedChestElementIds.includes(chest.id)) ??
      nearby[0] ??
      null
    );
  });
  const canOpenChest = computed(() => openableChest.value !== null);

  async function start(): Promise<void> {
    disposed = false;
    status.value = "loading";
    errorMessage.value = null;
    // Read alongside the run, so the hero shows with its look from the first frame.
    const heroLook = loadHeroAppearance();
    try {
      listenToTheParty();
      const state = await joinDungeon(runId);
      await enterFloor(state);
      // Never rejects, and bounded by HERO_APPEARANCE_TIMEOUT_MS.
      await heroLook;
      if (disposed) return;
      status.value = "ready";
      flushBroadcast();
    } catch (error) {
      if (disposed) return;
      status.value = "error";
      errorMessage.value = describe(error);
    }
  }

  async function enterFloor(state: DungeonRunResponse): Promise<void> {
    const next = await loadFloor(state.seed, state.currentFloor);
    if (disposed) return;
    run.value = state;
    loaded.value = next;
    revealed.value = new Uint8Array(next.floor.width * next.floor.height);
    visitedRoomIds.value = [];
    restoreExploration(next.floor, state.visitedTiles);
    placeHero(ownPosition(state));

    if (state.currentFloor + 1 < state.floorCount) {
      prefetchFloor(state.seed, state.currentFloor + 1);
    }
  }

  /**
   * The server keeps the tiles the hero stood on: revealing around each of them
   * again rebuilds the fog and the minimap as they were before a reload.
   */
  function restoreExploration(current: DecodedFloor, visitedTiles: string): void {
    const roomIds = new Set<number>();
    for (const tile of decodeVisitedTiles(current, visitedTiles)) {
      const room = roomAt(current, tile);
      if (room && roomIds.has(room.id)) continue; // already revealed whole
      reveal(current, revealed.value, tile);
      if (room) roomIds.add(room.id);
    }
    visitedRoomIds.value = [...roomIds];
    revealVersion.value++;
  }

  function placeHero(position: Position): void {
    const current = floor.value;
    if (!current) return;

    const previousRoom = roomAt(current, hero.value);
    hero.value = position;
    if (isGhost.value) return;
    if (reveal(current, revealed.value, position)) revealVersion.value++;

    const room = roomAt(current, position);
    if (room && !visitedRoomIds.value.includes(room.id)) {
      visitedRoomIds.value = [...visitedRoomIds.value, room.id];
    }
    if (room && room.id !== previousRoom?.id) {
      announce(describeRoom(current, room.id));
    }
  }

  /** Refuses a step into a wall, the locked gate or a mob; true when it did. */
  function stepRefused(
    current: NonNullable<typeof floor.value>,
    target: Position,
    direction: Direction,
  ): boolean {
    if (!isWalkableAt(current, target)) {
      // Same rule as the backend: no request for a move it would refuse.
      bump.value = { direction, id: ++bumpCount };
      const isGate = cellAt(current, target.x, target.y) === Cell.Gate;
      sound.play(isGate ? "gateLocked" : "bump");
      announce(
        isGate
          ? "The gate is locked: defeat the boss of this floor first."
          : "Blocked.",
      );
      return true;
    }

    // Same rule as the backend: a mob blocks the way; with Combat, the step is a contact.
    if (mobs.value.some((mob) => samePosition(mob, target))) {
      if (combatEnabled.value) {
        sendContact(direction);
        return true;
      }
      bump.value = { direction, id: ++bumpCount };
      sound.play("bump");
      announce("A mob blocks the way.");
      return true;
    }
    return false;
  }

  /** @returns false when the step cannot be taken yet: the caller may try it again. */
  function move(direction: Direction): boolean {
    const current = floor.value;
    const state = run.value;
    if (!current || state?.status !== "active") return true;
    if (movementBlocked.value) return true;
    if (pendingMoves.value >= MAX_PENDING_MOVES) return false;
    // After a contact or the gate, only the answer says where the hero stands.
    if (answerPending) return false;
    if (dyingMobs.value.length > 0) return false;

    facing.value = direction;
    const target = step(hero.value, direction);

    // Walking into the boss starts the fight; into the open gate, the way down.
    if (bossAt(current, target)) {
      // With Combat, the server opens the boss fight on the move; else the stand-in.
      if (combatEnabled.value) sendContact(direction);
      else void fightBoss();
      return true;
    }
    if (goesDown(current, target, state.floorBossDefeated)) {
      void goDown(direction);
      return true;
    }

    if (stepRefused(current, target, direction)) return true;

    placeHero(target);
    sound.play("step");
    const here = elementsAt(current, target);
    if (here.length > 0)
      announce(`On this tile: ${here.map((e) => e.type).join(", ")}.`);

    pendingMoves.value++;
    const moveGeneration = generation;
    queue = queue.then(async () => {
      try {
        if (moveGeneration !== generation) return;
        const updated = await moveHero(runId, direction);
        if (moveGeneration !== generation) return;
        if (updated.currentFloor !== run.value?.currentFloor) {
          generation++;
          await enterFloor(updated);
          return;
        }
        run.value = updated;
        const isLastPending = pendingMoves.value === 1;
        if (isLastPending && floor.value) {
          restoreExploration(floor.value, updated.visitedTiles);
        }
        if (isLastPending && !samePosition(ownPosition(updated), hero.value)) {
          placeHero(ownPosition(updated));
        }
      } catch (error) {
        await resynchronise(error);
      } finally {
        pendingMoves.value--;
        flushBroadcast();
      }
    });
    return true;
  }

  /**
   * A step into a mob or the boss with Combat on: the hero stays where it stands and the
   * server opens the fight, so nothing is predicted here.
   */
  function sendContact(direction: Direction): void {
    answerPending = true;
    pendingMoves.value++;
    const moveGeneration = generation;
    queue = queue.then(async () => {
      try {
        if (moveGeneration !== generation) return;
        const updated = await moveHero(runId, direction);
        run.value = updated;
        placeHero(ownPosition(updated));
      } catch (error) {
        await resynchronise(error);
      } finally {
        answerPending = false;
        pendingMoves.value--;
        flushBroadcast();
      }
    });
  }

  /** True while Combat is asked again: a second click does nothing. */
  const isRetrying = ref(false);

  /**
   * Asks Combat again for the fight of a pending or failed encounter. The server's key is
   * the encounter itself, so a retry never opens a second fight; the guard here only
   * spares the useless second call of a double click.
   */
  async function retryFight(): Promise<void> {
    if (isRetrying.value) return;
    isRetrying.value = true;
    errorMessage.value = null;
    try {
      run.value = await retryEncounter(runId);
    } catch (error) {
      await resynchronise(error);
    } finally {
      isRetrying.value = false;
    }
  }

  /**
   * Re-reads the run without touching the page's error state: used while waiting for the
   * result of a fight Combat has not reported yet. A failure is not worth a message, the
   * next attempt tries again.
   */
  async function refresh(): Promise<void> {
    if (disposed) return;
    try {
      const authoritative = await joinDungeon(runId);
      if (disposed) return;
      if (authoritative.currentFloor !== run.value?.currentFloor) {
        await enterFloor(authoritative);
      } else {
        run.value = authoritative;
        placeHero(ownPosition(authoritative));
      }
    } catch {
      // Next tick.
    }
  }

  /** The boss still standing on a tile, if any. */
  function bossAt(current: DecodedFloor, position: Position): boolean {
    return (
      !floorBossDefeated.value &&
      elementsAt(current, position).some((element) => element.type === "boss")
    );
  }

  /** Through the open gate: the next floor, down the ladder in the middle of its start room. */
  async function goDown(direction: Direction): Promise<void> {
    const moveGeneration = generation;
    answerPending = true;
    pendingMoves.value++;
    try {
      await queue;
      if (moveGeneration !== generation) return;
      const updated = await moveHero(runId, direction);
      if (updated.currentFloor === run.value?.currentFloor) {
        run.value = updated;
        placeHero(ownPosition(updated));
        announce("Waiting for the party at the gate.");
        return;
      }
      await enterFloor(updated);
      announce(`Floor ${updated.currentFloor + 1} of ${updated.floorCount}.`);
    } catch (error) {
      await resynchronise(error);
    } finally {
      answerPending = false;
      pendingMoves.value--;
      flushBroadcast();
    }
  }

  /**
   * Stands in for the fight until Combat exists: walking into the boss records its
   * defeat, which opens the gate down, or wins the run on the last floor.
   */
  async function fightBoss(): Promise<void> {
    if (!canFightBoss.value || isFighting) return;
    isFighting = true;
    const moveGeneration = generation;
    await queue;
    if (moveGeneration !== generation) {
      isFighting = false;
      return;
    }
    try {
      const updated = await defeatFloorBoss(runId);
      run.value = updated;
      announce(
        updated.status === "won"
          ? "Victory! The final boss is defeated."
          : "The boss is defeated: the gate down is open.",
      );
    } catch (error) {
      await resynchronise(error);
    } finally {
      isFighting = false;
    }
  }

  /**
   * Opens the nearby item chest after all earlier movement has been confirmed.
   * The modal appears immediately and blocks movement while Dungeon coordinates Reward.
   */
  function openChest(): void {
    if (movementBlocked.value) return;
    const chest = openableChest.value;
    if (!chest) {
      announce("There is no chest here.");
      return;
    }

    const interaction: ChestLootInteraction = {
      chestElementId: chest.id,
      status: "loading",
      result: null,
      errorMessage: null,
    };
    chestLoot.value = interaction;
    chestCommandId = crypto.randomUUID();
    const openGeneration = generation;
    queue = queue.then(async () => {
      if (chestLoot.value !== interaction) return;
      if (disposed || openGeneration !== generation || run.value?.status !== "active") {
        // An earlier move was refused (the run was re-read) or the run ended: the chest
        // request is dropped, so the "Generating loot…" modal must not stay up forever
        // and freeze every move behind it.
        chestLoot.value = null;
        return;
      }
      await requestChestLoot(interaction);
    });
  }

  /** Sends or retries the active interaction through Dungeon, never directly to Reward. */
  async function requestChestLoot(interaction: ChestLootInteraction): Promise<void> {
    const requestGeneration = ++chestRequestGeneration;
    chestCommandId ??= crypto.randomUUID();
    // Never wait forever on Dungeon → Reward: past the limit the modal offers Retry, which
    // sends the same commandId, instead of holding every later move in the queue.
    let timedOut = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        reject(new Error("The chest took too long to open."));
      }, CHEST_REQUEST_TIMEOUT_MS);
    });
    try {
      const response = await Promise.race([
        requestOpenChest(runId, interaction.chestElementId, chestCommandId),
        expired,
      ]);
      if (!isCurrentChestRequest(interaction, requestGeneration)) return;
      if (
        response.loot.alreadyClaimed ||
        response.loot.reservedForAnotherHero ||
        !response.loot.openerHeroId ||
        response.loot.items.length === 0
      ) {
        unavailableChests.value.add(interaction.chestElementId);
      }
      run.value = response.run;
      errorMessage.value = null;
      chestLoot.value = {
        ...interaction,
        status: "success",
        result: response.loot,
        errorMessage: null,
      };
      announce(
        response.loot.alreadyGenerated ? "Chest loot recalled." : "Chest opened.",
      );
    } catch (error) {
      if (!isCurrentChestRequest(interaction, requestGeneration)) return;
      chestLoot.value = {
        ...interaction,
        status: "error",
        result: null,
        errorMessage: timedOut
          ? "The chest took too long to open. Try again."
          : describeChestFailure(error),
      };
      // A stalled hub refresh must not hold up the movement queue.
      void refreshRunAfterChestFailure(requestGeneration);
    } finally {
      clearTimeout(timeout);
    }
  }

  function isCurrentChestRequest(
    interaction: ChestLootInteraction,
    requestGeneration: number,
  ): boolean {
    return (
      !disposed &&
      requestGeneration === chestRequestGeneration &&
      chestLoot.value?.chestElementId === interaction.chestElementId
    );
  }

  /**
   * A retry sends the same `commandId`: if the first opening went through but its answer
   * was lost, the server answers the same loot; Dungeon also sends Reward the same cause.
   */
  function retryChestLoot(): void {
    const interaction = chestLoot.value;
    if (interaction?.status !== "error") return;
    const loading: ChestLootInteraction = {
      ...interaction,
      status: "loading",
      result: null,
      errorMessage: null,
    };
    chestLoot.value = loading;
    void requestChestLoot(loading);
  }

  function markChestClaimed(elementId: string | number): void {
    unavailableChests.value.add(elementId);
  }

  function closeChestLoot(): void {
    if (!chestLoot.value) return;
    chestRequestGeneration++;
    chestCommandId = null;
    chestLoot.value = null;
  }

  /** Potions of this run that may be gone without having healed: worth another try. */
  const unconfirmedDrinks = computed(() =>
    [...drinks.values()]
      .filter((drink) => drink.runId === runId && drink.uncertain)
      .map(({ item }) => item),
  );

  /** The hero drinks a potion, after the moves already sent. Never rejects. */
  function drinkPotion(
    heroId: string,
    item: InventoryItem,
  ): Promise<InventoryFeedback> {
    const key = `${runId}:${item.id}`;
    // Kept from the click on: a second one before the answer is the same drink.
    const drink = drinks.get(key) ?? {
      runId,
      item,
      commandId: createIdempotencyKey(),
      uncertain: false,
    };
    drinks.set(key, drink);
    const answer = queue.then(() => requestDrink(key, drink, heroId));
    queue = answer.then(() => undefined);
    return answer;
  }

  async function requestDrink(
    key: string,
    drink: PotionDrink,
    heroId: string,
  ): Promise<InventoryFeedback> {
    const { item, commandId } = drink;
    const ownHero = (state: DungeonRunResponse) =>
      state.heroes?.find((candidate) => candidate.heroId === heroId);
    try {
      // Joining first: a new connection must, and the gain is counted from the true state,
      // which an earlier attempt without an answer may have changed.
      const before = await withinDrinkTimeout(joinDungeon(runId));
      const after = await withinDrinkTimeout(
        requestDrinkPotion(runId, item.id, commandId),
      );
      drinks.delete(key);
      run.value = after;
      const gain = potionGain(ownHero(before), ownHero(after));
      return gain
        ? { tone: FeedbackTone.SUCCESS, message: `${item.name}: ${gain}.` }
        : successFeedback(InventoryAction.DRINK, item.name);
    } catch (error) {
      // Not awaited: a stalled hub must not hold up the movement queue.
      void refresh();
      const code = error instanceof DungeonCommandRefusedError ? error.code : undefined;
      const certain = code != null && CERTAIN_REFUSALS.has(code);
      // `inCombat` and the like say nothing of an earlier attempt: its id is still needed.
      if (code === "refused" || (certain && !drinks.get(key)?.uncertain))
        drinks.delete(key);
      else drinks.set(key, { ...drink, uncertain: true });
      return certain
        ? { tone: FeedbackTone.DANGER, message: describe(error) }
        : {
            tone: FeedbackTone.WARNING,
            message: `We do not know if ${item.name} was drunk. Trying again is safe: it never takes a second one.`,
          };
    }
  }

  /** Debug only: queues a mob spawn on a clicked tile in the sandbox. */
  function spawn(kind: EnemyKindName, position: Position): void {
    const spawnGeneration = generation;
    queue = queue.then(async () => {
      if (disposed || spawnGeneration !== generation) return;
      try {
        run.value = await spawnMob(runId, kind, position);
      } catch (error) {
        await resynchronise(error);
      }
    });
  }

  /**
   * Reads the look of the party's hero from Dungeon, which asks Player. Never fails: any
   * problem (error, timeout, no hero, unknown code) draws the default look instead, and is
   * reported through `onHeroAppearance` so that a degradation shows in the telemetry.
   *
   * The hero is the one of the connected player; the party's first when none is known.
   */
  async function loadHeroAppearance(report = true): Promise<void> {
    heroAppearanceAbortController?.abort();
    const controller = new AbortController();
    heroAppearanceAbortController = controller;
    const timeout = setTimeout(() => controller.abort(), HERO_APPEARANCE_TIMEOUT_MS);
    const startedAt = performance.now();

    let partyHero: RunHeroResponse | undefined;
    let source: HeroAppearanceReport["source"];
    try {
      const { heroes } = await fetchRunHeroes(runId, controller.signal);
      const ids = options.ownHeroIds?.() ?? [];
      if (disposed || controller !== heroAppearanceAbortController) return;
      looks.value = new Map(
        (heroes ?? []).map((member) => [
          member.heroId,
          heroAppearanceFromPlayer(member.appearance, member.equipment),
        ]),
      );
      partyHero =
        heroes?.find((candidate) => ids.includes(candidate.heroId)) ?? heroes?.[0];
      if (!partyHero) {
        source = "no-hero";
      } else if (partyHero.isDefaultAppearance) {
        source = "player-default";
      } else {
        source = isKnownPlayerAppearance(partyHero.appearance)
          ? "chosen"
          : "unrecognized";
      }
    } catch {
      source = "unavailable";
    } finally {
      clearTimeout(timeout);
    }

    // Left the page, or a newer load started: this answer is stale.
    if (disposed || controller !== heroAppearanceAbortController) return;
    if (source !== "unavailable" || appearanceSource.value === "pending") {
      appearance.value = heroAppearanceFromPlayer(
        partyHero?.appearance,
        partyHero?.equipment,
      );
    }
    appearanceSource.value = source;
    if (report) {
      options.onHeroAppearance?.({
        source,
        durationMs: Math.round(performance.now() - startedAt),
      });
    }
  }

  /** Invalidates in-flight responses when this explorer leaves the page. */
  function dispose(): void {
    disposed = true;
    generation++;
    heroAppearanceAbortController?.abort();
    closeChestLoot();
    for (const unsubscribe of unsubscribers) unsubscribe();
    unsubscribers = [];
    delayedState = null;
  }

  /**
   * The others play too: their moves, the chests they open and who is here come as
   * `DungeonStateChanged`. After a lost connection the run is joined again.
   */
  function listenToTheParty(): void {
    if (unsubscribers.length > 0) return;
    unsubscribers = [
      onDungeonStateChanged(runId, (state) => void applyBroadcast(state)),
      onHubReconnected(() => void rejoin()),
    ];
  }

  // The party can move again before our own reply arrives. Keep the latest snapshot
  // until local predictions settle, then discard it if the reply was newer.
  function flushBroadcast(): void {
    if (!delayedState || pendingMoves.value > 0) return;
    const state = delayedState;
    delayedState = null;
    void applyBroadcast(state);
  }

  async function applyBroadcast(state: DungeonRunResponse): Promise<void> {
    if (disposed) return;
    const current = run.value;
    if (current && state.turn < current.turn) return;
    if (status.value !== "ready" || !current || pendingMoves.value > 0) {
      if (!delayedState || state.turn >= delayedState.turn) delayedState = state;
      return;
    }
    if (state.currentFloor !== current.currentFloor) {
      generation++;
      await enterFloor(state);
      return;
    }
    run.value = state;
    // The fog is the party's: the tiles any hero stood on are revealed for everyone.
    if (floor.value) restoreExploration(floor.value, state.visitedTiles);
    const position = ownPosition(state);
    if (!samePosition(position, hero.value)) placeHero(position);
  }

  /** Back after a drop: the state the party is in now, and why if it went on without us. */
  async function rejoin(): Promise<void> {
    if (disposed) return;
    try {
      const { run: authoritative, notice: message } = await rejoinDungeon(runId);
      if (disposed) return;
      generation++;
      if (authoritative.currentFloor !== run.value?.currentFloor) {
        await enterFloor(authoritative);
      } else {
        run.value = authoritative;
        placeHero(ownPosition(authoritative));
      }
      notice.value = message;
      if (message) announce(message);
    } catch (error) {
      errorMessage.value = describe(error);
    }
  }

  function dismissNotice(): void {
    notice.value = null;
  }

  /** Re-reads the authoritative chest state while keeping Reward's error modal visible. */
  async function refreshRunAfterChestFailure(requestGeneration: number): Promise<void> {
    try {
      const authoritative = await joinDungeon(runId);
      if (disposed || requestGeneration !== chestRequestGeneration) return;
      if (authoritative.currentFloor !== run.value?.currentFloor) {
        await enterFloor(authoritative);
      } else {
        run.value = authoritative;
        placeHero(ownPosition(authoritative));
      }
    } catch {
      // The actionable opening error is already displayed in the modal.
    }
  }

  /** The backend refused or the outcome is unknown: its state wins (ADR-FE-008). */
  async function resynchronise(error: unknown): Promise<void> {
    if (disposed) return;
    generation++;
    errorMessage.value = describe(error);
    try {
      const authoritative = await joinDungeon(runId);
      if (authoritative.currentFloor !== run.value?.currentFloor) {
        await enterFloor(authoritative);
      } else {
        run.value = authoritative;
        placeHero(ownPosition(authoritative));
      }
      // A run that ended (lost, won) refuses further actions: the page shows why, so the
      // refusal itself is not an error to display.
      if (authoritative.status !== "active") errorMessage.value = null;
    } catch (refreshError) {
      errorMessage.value = describe(refreshError);
    }
  }

  function announce(message: string): void {
    // Re-announce identical messages: screen readers ignore unchanged text.
    announcement.value = "";
    queueMicrotask(() => (announcement.value = message));
  }

  return {
    run,
    loaded,
    floor,
    hero,
    teammates,
    appearance,
    appearanceSource,
    loadHeroAppearance,
    status,
    errorMessage,
    announcement,
    bump,
    facing,
    pendingMoves,
    revealed,
    revealVersion,
    visitedRoomIds,
    currentRoom,
    currentCorridor,
    floorBossDefeated,
    isGhost,
    mobs,
    dyingMobs,
    canFightBoss,
    canOpenChest,
    openableChest,
    movementBlocked,
    encounter,
    inCombat,
    combatEnabled,
    runOver,
    party,
    notice,
    dismissNotice,
    chestLoot,
    start,
    move,
    retryFight,
    isRetrying,
    refresh,
    fightBoss,
    openChest,
    markChestClaimed,
    retryChestLoot,
    closeChestLoot,
    unconfirmedDrinks,
    drinkPotion,
    dispose,
    spawn,
  };
}

/** The hub has no timeout of its own: a half-open connection would never answer. */
function withinDrinkTimeout<T>(answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error("The dungeon did not answer.")),
      DRINK_REQUEST_TIMEOUT_MS,
    );
  });
  return Promise.race([answer, timeout]).finally(() => clearTimeout(timer));
}

function samePosition(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y;
}

/** What the live region says on entering a room. */
export function describeRoom(floor: DecodedFloor, roomId: number): string {
  const room = floor.rooms[roomId]!;
  const count = (type: DungeonElement["type"]) =>
    floor.elements.filter(
      (element) => element.roomId === roomId && element.type === type,
    ).length;
  const traps = count("trap");
  const details = [
    room.type === "combat" ? `${count("enemy")} enemies` : null,
    traps > 0 ? `beware of ${traps} spike traps` : null,
    room.type === "boss" ? describeBoss(floor) : null,
    room.type === "treasure" ? "a treasure lies here" : null,
    room.type === "secret" ? describeEasterEgg(room.easterEgg) : null,
  ].filter(Boolean);

  const title = `Room ${room.id + 1} of ${floor.rooms.length}`;
  return details.length ? `${title}: ${details.join(", ")}.` : `${title}.`;
}

/**
 * What a secret room holds, said in words: its look is never the only sign that it is a
 * secret room, for those who cannot see the screen (ADR-FE-015).
 */
function describeEasterEgg(easterEgg: DungeonRoom["easterEgg"]): string {
  switch (easterEgg) {
    case "outerWildsShip":
      return "a strange room: a little ship has landed here";
    case "outerWildsCampfire":
      return "a strange room: a campfire burns, a marshmallow roasting over it";
    case "celeste":
      return "a strange room: a winged strawberry floats in the air";
    case "minecraft":
      return "a strange room: a lone grass block stands in the middle of the dungeon";
    case "portal":
      return "a strange room: a blue and an orange portal hang on the back wall";
    default:
      return "a strange room";
  }
}

function describeBoss(floor: DecodedFloor): string {
  return floor.isFinalFloor ? "the final boss awaits" : "its boss guards the gate down";
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error.";
}

/** The refusals of the Hub, said for the player. */
function describeChestFailure(error: unknown): string {
  if (!(error instanceof DungeonHubError)) return describe(error);
  switch (error.code) {
    case "refused":
      return /already opened/i.test(error.message)
        ? "This chest is already open: another member of the party opened it."
        : error.message;
    case "unavailable":
      return "The rewards could not be prepared. The chest is still closed: try again.";
    case "inCombat":
      return "The party is in a fight: open the chest once it is over.";
    default:
      return error.message;
  }
}
