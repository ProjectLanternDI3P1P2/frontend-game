import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { GatewayError } from "~/shared/utils/gateway";
import { FeedbackTone, type InventoryItem } from "~/features/reward/types";
import { SignalRHubError } from "~/shared/api/signalRHubClient";
import * as api from "../api/dungeonApi";
import { DungeonCommandRefusedError } from "../api/dungeonHub";
import { clearFloorCache } from "../composables/useDungeonFloor";
import {
  CHEST_REQUEST_TIMEOUT_MS,
  DRINK_REQUEST_TIMEOUT_MS,
  useDungeonExplorer,
} from "../composables/useDungeonExplorer";
import { MOB_DEATH_MS, MOVE_COOLDOWN_MS } from "../dungeonRules";
import { Cell, cellAt, decodeFloor, gateOf, isWalkableAt, step } from "../dungeonMap";
import type {
  Direction,
  DungeonMapResponse,
  DungeonRunResponse,
  Position,
} from "../types";
import mapFixture from "./fixtures/map-DGPEAP9GWJKZF-f0.json";
import runFixture from "./fixtures/run-DGPEAP9GWJKZF.json";

vi.mock("../api/dungeonApi", async () => ({
  DungeonHubError: (
    await vi.importActual<typeof import("../api/dungeonHub")>("../api/dungeonHub")
  ).DungeonHubError,
  joinDungeon: vi.fn(),
  rejoinDungeon: vi.fn(),
  onDungeonStateChanged: vi.fn(() => () => undefined),
  onHubReconnected: vi.fn(() => () => undefined),
  fetchDungeonMap: vi.fn(),
  fetchRunHeroes: vi.fn(),
  moveHero: vi.fn(),
  defeatFloorBoss: vi.fn(),
  drinkPotion: vi.fn(),
  openChest: vi.fn(),
  retryEncounter: vi.fn(),
}));

const map = mapFixture as DungeonMapResponse;
const initialRun = runFixture as DungeonRunResponse;
const floor = decodeFloor(map);

/** The server accepts every move and answers with the hero one tile further. */
function serverAccepts() {
  let hero: Position = { ...initialRun.hero };
  let turn = 0;
  vi.mocked(api.moveHero).mockImplementation(async (_runId, direction: Direction) => {
    const offsets = {
      north: [0, -1],
      east: [1, 0],
      south: [0, 1],
      west: [-1, 0],
    } as const;
    hero = { x: hero.x + offsets[direction][0], y: hero.y + offsets[direction][1] };
    turn++;
    return { ...initialRun, hero, turn };
  });
}

describe("useDungeonExplorer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    clearFloorCache();
    vi.mocked(api.joinDungeon).mockResolvedValue(initialRun);
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
    vi.mocked(api.onDungeonStateChanged).mockReturnValue(() => undefined);
    vi.mocked(api.onHubReconnected).mockReturnValue(() => undefined);
  });

  it("places the hero on the run's position and reveals the start room", async () => {
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    expect(explorer.status.value).toBe("ready");
    expect(explorer.hero.value).toEqual(initialRun.hero);
    expect(explorer.visitedRoomIds.value).toEqual([0]);
    expect(explorer.revealed.value.some((tile) => tile === 1)).toBe(true);
  });

  it("rebuilds the fog and the minimap from the tiles the server says were visited", async () => {
    const farRoom = floor.rooms[floor.rooms.length - 1]!;
    vi.mocked(api.joinDungeon).mockResolvedValue({
      ...initialRun,
      visitedTiles: encodeTiles([initialRun.hero, farRoom.center]),
    });

    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    expect([...explorer.visitedRoomIds.value].sort((a, b) => a - b)).toEqual([
      0,
      farRoom.id,
    ]);
    expect(
      explorer.revealed.value[farRoom.center.y * floor.width + farRoom.center.x],
    ).toBe(1);
  });

  it("moves the hero at once and confirms with the server, in order", async () => {
    serverAccepts();
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    // From below the entrance door, into the start room.
    explorer.move("south");
    explorer.move("south");
    expect(explorer.hero.value).toEqual({
      x: initialRun.hero.x,
      y: initialRun.hero.y + 2,
    });

    await flushPromises();
    expect(
      vi.mocked(api.moveHero).mock.calls.map(([, direction]) => direction),
    ).toEqual(["south", "south"]);
    expect(explorer.run.value?.turn).toBe(2);
    expect(explorer.pendingMoves.value).toBe(0);
  });

  it("sends no request for a move into a wall", async () => {
    serverAccepts();
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    // Off the centre row of the start room, where the side doors are: walk to its wall.
    explorer.move("south");
    await flushPromises();
    while (
      cellAt(floor, explorer.hero.value.x - 1, explorer.hero.value.y) === Cell.Floor
    ) {
      explorer.move("west");
      await flushPromises();
    }
    const requests = vi.mocked(api.moveHero).mock.calls.length;
    const before = { ...explorer.hero.value };

    explorer.move("west");
    await flushPromises();

    expect(api.moveHero).toHaveBeenCalledTimes(requests);
    expect(explorer.hero.value).toEqual(before);
    expect(explorer.bump.value?.direction).toBe("west");
  });

  it("sends no request for a move onto a known mob, and bumps", async () => {
    serverAccepts();
    const below = { x: initialRun.hero.x, y: initialRun.hero.y + 1 };
    vi.mocked(api.joinDungeon).mockResolvedValue({
      ...initialRun,
      mobs: [{ id: 99, kind: "zombie", ...below, aggro: true, nextTeleport: null }],
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move("south");
    await flushPromises();

    expect(api.moveHero).not.toHaveBeenCalled();
    expect(explorer.hero.value).toEqual(initialRun.hero);
    expect(explorer.bump.value?.direction).toBe("south");
    expect(explorer.mobs.value.map((mob) => mob.id)).toEqual([99]);
  });

  it("lets a killed mob slide to where it fell, then fade out, holding the hero meanwhile", async () => {
    vi.useFakeTimers();
    const zombie = {
      id: 7,
      kind: "zombie",
      x: 1,
      y: 1,
      aggro: true,
      nextTeleport: null,
    } as const;
    const fallen = { ...zombie, x: 2, y: 1 };
    vi.mocked(api.joinDungeon).mockResolvedValue({ ...initialRun, mobs: [zombie] });
    vi.mocked(api.moveHero).mockImplementation(async () => ({
      ...initialRun,
      hero: { x: initialRun.hero.x, y: initialRun.hero.y + 1 },
      turn: 1,
      mobs: [],
      killedMobs: [fallen],
    }));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    // The move that kills it: it is drawn on the tile it stepped to, not where it was.
    explorer.move("south");
    await flushPromises();
    expect(explorer.dyingMobs.value).toEqual([fallen]);

    // While it slides and fades, the hero stands still.
    explorer.move("south");
    await flushPromises();
    expect(api.moveHero).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(MOVE_COOLDOWN_MS + MOB_DEATH_MS);
    await flushPromises();
    expect(explorer.dyingMobs.value).toEqual([]);
    vi.useRealTimers();
  });

  it("goes back to the server's position when a move is refused", async () => {
    vi.mocked(api.moveHero).mockRejectedValue(
      new GatewayError(409, { code: "CONFLICT", message: "Refused." }),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move("south");
    explorer.move("south");
    await flushPromises();

    expect(api.moveHero).toHaveBeenCalledTimes(1);
    expect(explorer.hero.value).toEqual(initialRun.hero);
    expect(explorer.errorMessage.value).toBe("Refused.");
  });

  it("loads each floor once, whatever the number of explorers", async () => {
    await Promise.all([
      useDungeonExplorer(initialRun.id).start(),
      useDungeonExplorer(initialRun.id).start(),
    ]);

    // Floor 0, and floor 1 prefetched once.
    const floors = vi
      .mocked(api.fetchDungeonMap)
      .mock.calls.map(([, floorIndex]) => floorIndex);
    expect(floors.sort()).toEqual([0, 1]);
  });

  it("fights the boss when the hero walks into it", async () => {
    const boss = floor.elements.find((element) => element.type === "boss")!;
    const direction = (["north", "east", "south", "west"] as const).find((candidate) =>
      isWalkableAt(floor, step(boss, opposite(candidate))),
    )!;
    const nextToBoss = step(boss, opposite(direction));
    const run: DungeonRunResponse = { ...initialRun, hero: nextToBoss };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.defeatFloorBoss).mockResolvedValue({
      ...run,
      floorBossDefeated: true,
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move(direction);
    await flushPromises();

    expect(api.defeatFloorBoss).toHaveBeenCalledWith(initialRun.id);
    expect(api.moveHero).not.toHaveBeenCalled();
    expect(explorer.hero.value).toEqual(nextToBoss);
    expect(explorer.floorBossDefeated.value).toBe(true);
  });

  it("opens a nearby chest and waits for the server state", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run: DungeonRunResponse = {
      ...initialRun,
      // The hero is diagonally adjacent: all eight neighbours are valid interaction cells.
      hero: { x: chest.x - 1, y: chest.y - 1 },
      elementsHere: [chest],
      openedChestElementIds: [],
    };
    const openedRun = {
      ...run,
      turn: run.turn + 1,
      openedChestElementIds: [chest.id],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.openChest).mockResolvedValue({
      run: openedRun,
      loot: {
        rewardId: "22222222-2222-2222-2222-222222222222",
        dungeonRunId: run.id,
        chestId: "33333333-3333-3333-3333-333333333333",
        floor: 1,
        difficulty: "NORMAL",
        alreadyGenerated: false,
        items: [
          {
            itemId: "11111111-1111-1111-1111-111111111111",
            name: "Iron key",
            rarity: "COMMON",
            quantity: 1,
          },
        ],
      },
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    expect(explorer.canOpenChest.value).toBe(true);
    explorer.openChest();
    await flushPromises();

    expect(api.openChest).toHaveBeenCalledWith(
      initialRun.id,
      chest.id,
      expect.any(String),
    );
    expect(explorer.run.value?.openedChestElementIds).toEqual([chest.id]);
    expect(explorer.chestLoot.value?.status).toBe("success");
    expect(explorer.chestLoot.value?.result?.items).toHaveLength(1);
    expect(explorer.canOpenChest.value).toBe(false);
  });

  it("lets the opener resume an unclaimed chest after reloading until Reward confirms the claim", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run = {
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      openedChestElementIds: [chest.id],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.openChest).mockResolvedValue({
      run,
      loot: {
        rewardId: "reward",
        dungeonRunId: run.id,
        chestId: String(chest.id),
        floor: 1,
        difficulty: "NORMAL",
        alreadyGenerated: true,
        openerHeroId: "second-hero",
        items: [{ itemId: "sword", name: "Sword", rarity: "Rare", quantity: 1 }],
      },
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    explorer.openChest();
    await flushPromises();
    explorer.closeChestLoot();
    expect(explorer.canOpenChest.value).toBe(true);
    explorer.openChest();
    await flushPromises();
    expect(api.openChest).toHaveBeenCalledTimes(2);
    expect(explorer.chestLoot.value?.result?.openerHeroId).toBe("second-hero");
    explorer.markChestClaimed(chest.id);
    explorer.closeChestLoot();
    expect(explorer.canOpenChest.value).toBe(false);
  });

  it("blocks movement while the chest modal is open", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run: DungeonRunResponse = {
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      openedChestElementIds: [],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.openChest).mockImplementation(() => new Promise(() => undefined));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.openChest();
    await Promise.resolve();
    explorer.move("south");

    expect(explorer.movementBlocked.value).toBe(true);
    expect(api.moveHero).not.toHaveBeenCalled();
    explorer.closeChestLoot();
    expect(explorer.movementBlocked.value).toBe(false);
  });

  it("retries the same chest with the same command after Rewards was unavailable", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run: DungeonRunResponse = {
      ...initialRun,
      hero: { x: chest.x + 1, y: chest.y },
      openedChestElementIds: [],
    };
    const loot = {
      rewardId: "22222222-2222-2222-2222-222222222222",
      dungeonRunId: run.id,
      chestId: "33333333-3333-3333-3333-333333333333",
      floor: 1,
      difficulty: "NORMAL" as const,
      alreadyGenerated: true,
      items: [],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.openChest)
      .mockRejectedValueOnce(
        new api.DungeonHubError("Rewards did not answer.", "unavailable"),
      )
      .mockResolvedValueOnce({
        run: { ...run, openedChestElementIds: [chest.id] },
        loot,
      });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.openChest();
    await flushPromises();
    expect(explorer.chestLoot.value).toMatchObject({
      chestElementId: chest.id,
      status: "error",
      errorMessage:
        "The rewards could not be prepared. The chest is still closed: try again.",
    });

    explorer.retryChestLoot();
    await flushPromises();
    expect(api.openChest).toHaveBeenCalledTimes(2);
    expect(vi.mocked(api.openChest).mock.calls[1]?.[1]).toBe(chest.id);
    const [first, second] = vi.mocked(api.openChest).mock.calls;
    expect(second?.[2]).toBe(first?.[2]);
    expect(explorer.chestLoot.value?.status).toBe("success");
    expect(explorer.chestLoot.value?.result).toEqual(loot);
  });

  it("releases the queue after an opening failure even if the run refresh stalls", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run = {
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      openedChestElementIds: [],
    };
    vi.mocked(api.joinDungeon)
      .mockResolvedValueOnce(run)
      .mockImplementation(() => new Promise(() => undefined));
    vi.mocked(api.openChest).mockRejectedValue(new Error("Timed out"));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    explorer.openChest();
    await flushPromises();
    explorer.closeChestLoot();
    explorer.openChest();
    await flushPromises();
    expect(api.openChest).toHaveBeenCalledTimes(2);
  });

  it("does not leave the chest modal stuck when an earlier move is refused", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run: DungeonRunResponse = {
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      mobs: [],
      openedChestElementIds: [],
    };
    const direction = (["north", "east", "south", "west"] as const).find((candidate) =>
      isWalkableAt(floor, step(chest, candidate)),
    )!;
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    vi.mocked(api.moveHero).mockRejectedValue(
      new GatewayError(409, { code: "CONFLICT", message: "Refused." }),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    // The chest is asked for while the move is still on its way, then the move is refused.
    explorer.move(direction);
    explorer.openChest();
    expect(explorer.chestLoot.value?.status).toBe("loading");
    await flushPromises();

    expect(api.openChest).not.toHaveBeenCalled();
    expect(explorer.chestLoot.value).toBeNull();
    expect(explorer.movementBlocked.value).toBe(false);
  });

  it("gives up a chest opening that never answers, and offers Retry", async () => {
    vi.useFakeTimers();
    const chest = floor.elements.find((element) => element.type === "item")!;
    const run: DungeonRunResponse = {
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      openedChestElementIds: [],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(run);
    // The hub never answers: the explorer stops waiting on its own.
    vi.mocked(api.openChest).mockImplementation(() => new Promise(() => undefined));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.openChest();
    await flushPromises();
    expect(explorer.chestLoot.value?.status).toBe("loading");

    vi.advanceTimersByTime(CHEST_REQUEST_TIMEOUT_MS);
    await flushPromises();

    expect(explorer.chestLoot.value).toMatchObject({
      status: "error",
      errorMessage: "The chest took too long to open. Try again.",
    });
    vi.useRealTimers();
  });

  it("keeps the gate locked until the boss is defeated, then goes down through it", async () => {
    const gate = gateOf(floor)!;
    const belowGate: DungeonRunResponse = {
      ...initialRun,
      hero: { x: gate.x, y: gate.y + 1 },
    };
    const arrival = { x: 7, y: 9 };
    vi.mocked(api.joinDungeon).mockResolvedValue(belowGate);
    vi.mocked(api.moveHero).mockResolvedValue({
      ...belowGate,
      currentFloor: 1,
      hero: arrival,
      turn: 1,
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move("north");
    await flushPromises();
    expect(api.moveHero).not.toHaveBeenCalled();
    expect(explorer.bump.value?.direction).toBe("north");

    explorer.run.value = { ...belowGate, floorBossDefeated: true };
    explorer.move("north");
    await flushPromises();

    expect(api.moveHero).toHaveBeenCalledWith(initialRun.id, "north");
    expect(explorer.run.value?.currentFloor).toBe(1);
    expect(explorer.hero.value).toEqual(arrival);
    expect(
      vi.mocked(api.fetchDungeonMap).mock.calls.map(([, floorIndex]) => floorIndex),
    ).toContain(1);
  });

  describe("sound (ADR-FE-016)", () => {
    function listen() {
      const cues: string[] = [];
      return { cues, sound: { play: (cue: string) => void cues.push(cue) } };
    }

    it("plays nothing on arrival, then a step as soon as the move is predicted", async () => {
      serverAccepts();
      const { cues, sound } = listen();
      const explorer = useDungeonExplorer(initialRun.id, { sound });
      await explorer.start();
      expect(cues).toEqual([]);

      explorer.move("south");
      expect(cues).toEqual(["step"]);
    });

    it("bumps on a wall, without a step", async () => {
      serverAccepts();
      const { cues, sound } = listen();
      const explorer = useDungeonExplorer(initialRun.id, { sound });
      await explorer.start();
      explorer.move("south");
      await flushPromises();
      while (
        cellAt(floor, explorer.hero.value.x - 1, explorer.hero.value.y) === Cell.Floor
      ) {
        explorer.move("west");
        await flushPromises();
      }
      cues.length = 0;

      explorer.move("west");
      expect(cues).toEqual(["bump"]);
    });

    it("opens the gate with the sound once the server confirms the boss fell", async () => {
      const boss = floor.elements.find((element) => element.type === "boss")!;
      const direction = (["north", "east", "south", "west"] as const).find(
        (candidate) => isWalkableAt(floor, step(boss, opposite(candidate))),
      )!;
      const run: DungeonRunResponse = {
        ...initialRun,
        hero: step(boss, opposite(direction)),
      };
      vi.mocked(api.joinDungeon).mockResolvedValue(run);
      vi.mocked(api.defeatFloorBoss).mockResolvedValue({
        ...run,
        floorBossDefeated: true,
      });
      const { cues, sound } = listen();
      const explorer = useDungeonExplorer(initialRun.id, { sound });
      await explorer.start();

      explorer.move(direction);
      expect(cues).toEqual([]);
      await flushPromises();
      expect(cues).toEqual(["gateOpen"]);
    });

    it("rattles the locked gate, then goes down through the open one", async () => {
      const gate = gateOf(floor)!;
      const belowGate: DungeonRunResponse = {
        ...initialRun,
        hero: { x: gate.x, y: gate.y + 1 },
      };
      vi.mocked(api.joinDungeon).mockResolvedValue(belowGate);
      vi.mocked(api.moveHero).mockResolvedValue({
        ...belowGate,
        floorBossDefeated: true,
        currentFloor: 1,
        hero: { x: 7, y: 9 },
        turn: 1,
      });
      const { cues, sound } = listen();
      const explorer = useDungeonExplorer(initialRun.id, { sound });
      await explorer.start();

      explorer.move("north");
      expect(cues).toEqual(["gateLocked"]);

      explorer.run.value = { ...belowGate, floorBossDefeated: true };
      explorer.move("north");
      await flushPromises();
      expect(cues).toEqual(["gateLocked", "gateOpen", "floorDown"]);
    });

    it("stays silent once the explorer is disposed", async () => {
      const { cues, sound } = listen();
      const explorer = useDungeonExplorer(initialRun.id, { sound });
      await explorer.start();
      explorer.dispose();

      explorer.run.value = { ...initialRun, floorBossDefeated: true };
      expect(cues).toEqual([]);
    });
  });
});

function opposite(direction: Direction): Direction {
  return ({ north: "south", east: "west", south: "north", west: "east" } as const)[
    direction
  ];
}

/** The run's `visitedTiles` bitset, as the server encodes it. */
function encodeTiles(tiles: Position[]): string {
  const bytes = new Uint8Array(Math.ceil((floor.width * floor.height) / 8));
  for (const { x, y } of tiles) {
    const index = y * floor.width + x;
    bytes[index >> 3]! |= 1 << (index & 7);
  }
  return btoa(String.fromCharCode(...bytes));
}

describe("useDungeonExplorer drinking a potion", () => {
  const withHero = (currentHp: number | null, currentMana: number | null = null) => ({
    ...initialRun,
    heroes: [
      { heroId: "aldric", currentHp: 3, currentMana: 3 },
      { heroId: "lyra", currentHp, currentMana },
    ],
  });
  const hurt = withHero(57);
  const healed = withHero(82);
  const unknown =
    "We do not know if Health potion was drunk. Trying again is safe: it never takes a second one.";
  const refusal = (code: string) =>
    new DungeonCommandRefusedError(`Why: ${code}.`, code);
  const lost = new SignalRHubError("SignalR connection closed.");
  const sentIds = () => vi.mocked(api.drinkPotion).mock.calls.map(([, , id]) => id);
  let potionCount = 0;
  let potion: InventoryItem;

  beforeEach(() => {
    vi.resetAllMocks();
    clearFloorCache();
    vi.mocked(api.joinDungeon).mockResolvedValue(hurt);
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
    // The ids kept for a retry outlive an explorer: each test has its own potion.
    potion = {
      id: `potion-${++potionCount}`,
      type: "POTION",
      name: "Health potion",
      rarity: "Common",
      state: "AVAILABLE",
      quantity: 1,
      isEquipped: false,
      isReserved: false,
    };
  });

  async function explore() {
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    return explorer;
  }

  it("says what the own hero gained and follows the snapshot", async () => {
    vi.mocked(api.drinkPotion).mockResolvedValue(healed);
    const explorer = await explore();

    expect(await explorer.drinkPotion("lyra", potion)).toEqual({
      tone: FeedbackTone.SUCCESS,
      message: "Health potion: +25 HP.",
    });
    expect(api.drinkPotion).toHaveBeenCalledWith(
      initialRun.id,
      potion.id,
      expect.any(String),
    );
    expect(explorer.run.value).toEqual(healed);
    await explorer.drinkPotion("lyra", potion);
    expect(new Set(sentIds()).size).toBe(2);
  });

  it("waits for the moves already sent", async () => {
    let confirmMove!: (run: DungeonRunResponse) => void;
    vi.mocked(api.moveHero).mockReturnValue(
      new Promise((resolve) => (confirmMove = resolve)),
    );
    vi.mocked(api.drinkPotion).mockResolvedValue(healed);
    const explorer = await explore();

    explorer.move("south");
    const answer = explorer.drinkPotion("lyra", potion);
    await flushPromises();
    expect(api.drinkPotion).not.toHaveBeenCalled();

    confirmMove(hurt);
    await answer;
    expect(api.drinkPotion).toHaveBeenCalledOnce();
  });

  it.each(["validation", "forbidden", "notFound", "conflict", "inCombat", "refused"])(
    "shows the message of a %s refusal, and drinks with a new id afterwards",
    async (code) => {
      vi.mocked(api.drinkPotion).mockRejectedValue(refusal(code));
      const explorer = await explore();

      expect(await explorer.drinkPotion("lyra", potion)).toEqual({
        tone: FeedbackTone.DANGER,
        message: `Why: ${code}.`,
      });
      expect(explorer.unconfirmedDrinks.value).toEqual([]);
      expect(explorer.errorMessage.value).toBeNull();
      await explorer.drinkPotion("lyra", potion);
      expect(new Set(sentIds()).size).toBe(2);
    },
  );

  it.each([
    ["Rewards did not answer", refusal("unavailable")],
    ["of an internal error", refusal("internal")],
    ["the connection was lost", lost],
  ])("claims no failure and keeps the id when %s", async (_, error) => {
    vi.mocked(api.drinkPotion).mockRejectedValueOnce(error).mockResolvedValue(hurt);
    const explorer = await explore();

    expect(await explorer.drinkPotion("lyra", potion)).toEqual({
      tone: FeedbackTone.WARNING,
      message: unknown,
    });
    expect(explorer.unconfirmedDrinks.value).toEqual([potion]);

    // Nothing moved between the snapshots: a replay, whose gain cannot be told.
    expect((await explorer.drinkPotion("lyra", potion)).message).toBe(
      "Health potion was drunk.",
    );
    expect(explorer.unconfirmedDrinks.value).toEqual([]);
    const [first, retry] = sentIds();
    expect(retry).toBe(first);
  });

  it("keeps the id through a fight and a new page, until the drink is settled", async () => {
    vi.mocked(api.drinkPotion)
      .mockRejectedValueOnce(lost)
      .mockRejectedValueOnce(refusal("inCombat"))
      .mockRejectedValueOnce(refusal("refused"))
      .mockResolvedValue(healed);
    const before = await explore();
    await before.drinkPotion("lyra", potion);
    expect((await before.drinkPotion("lyra", potion)).message).toBe("Why: inCombat.");
    before.dispose();

    const after = await explore();
    expect(after.unconfirmedDrinks.value).toEqual([potion]);
    expect(useDungeonExplorer("another-run").unconfirmedDrinks.value).toEqual([]);
    await after.drinkPotion("lyra", potion);
    expect(after.unconfirmedDrinks.value).toEqual([]);
    await after.drinkPotion("lyra", potion);

    const [first, second, third, fourth] = sentIds();
    expect([second, third]).toEqual([first, first]);
    expect(fourth).not.toBe(first);
  });

  it("sends one drink for two clicks before the answer", async () => {
    vi.mocked(api.drinkPotion).mockResolvedValue(healed);
    const explorer = await explore();

    await Promise.all([
      explorer.drinkPotion("lyra", potion),
      explorer.drinkPotion("lyra", potion),
    ]);

    expect(new Set(sentIds()).size).toBe(1);
  });

  it("gives up a drink that never answers, and lets the hero move again", async () => {
    vi.useFakeTimers();
    vi.mocked(api.drinkPotion).mockReturnValue(new Promise(() => undefined));
    vi.mocked(api.moveHero).mockResolvedValue(hurt);
    const explorer = await explore();

    const answer = explorer.drinkPotion("lyra", potion);
    explorer.move("south");
    await vi.advanceTimersByTimeAsync(DRINK_REQUEST_TIMEOUT_MS);

    expect((await answer).message).toBe(unknown);
    expect(api.moveHero).toHaveBeenCalledOnce();
    expect(explorer.unconfirmedDrinks.value).toEqual([potion]);
    vi.useRealTimers();
  });
});

describe("useDungeonExplorer with Combat on", () => {
  const directions = ["north", "east", "south", "west"] as const;
  const free = directions.find((d) => isWalkableAt(floor, step(initialRun.hero, d)))!;
  const target = step(initialRun.hero, free);
  const zombie = {
    id: "mob-1",
    kind: "zombie",
    ...target,
    aggro: true,
    nextTeleport: null,
  } as const;

  beforeEach(() => {
    clearFloorCache();
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
  });

  it("sends a step into a mob as a contact and does not predict the hero", async () => {
    vi.mocked(api.joinDungeon).mockResolvedValue({
      ...initialRun,
      combatEnabled: true,
      mobs: [zombie],
    });
    vi.mocked(api.moveHero).mockResolvedValue({
      ...initialRun,
      combatEnabled: true,
      turn: 1,
      mobs: [{ ...zombie, inCombat: true }],
      encounter: {
        id: "enc-1",
        status: "active",
        trigger: "collision",
        combatId: "combat-1",
        mobIds: ["mob-1"],
        bossId: null,
        outcome: null,
      },
    });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move(free);
    expect(explorer.hero.value).toEqual(initialRun.hero);
    await flushPromises();

    expect(api.moveHero).toHaveBeenCalledWith(initialRun.id, free);
    expect(explorer.hero.value).toEqual(initialRun.hero);
    expect(explorer.encounter.value?.combatId).toBe("combat-1");
    expect(explorer.inCombat.value).toBe(true);
    expect(explorer.movementBlocked.value).toBe(true);
  });

  it("blocks every move while a fight waits for Combat, and retries it", async () => {
    const waiting = {
      ...initialRun,
      combatEnabled: true,
      encounter: {
        id: "enc-1",
        status: "failed" as const,
        trigger: "collision" as const,
        combatId: null,
        mobIds: ["mob-1"],
        bossId: null,
        outcome: null,
      },
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(waiting);
    vi.mocked(api.retryEncounter).mockResolvedValue({
      ...waiting,
      encounter: { ...waiting.encounter, status: "active", combatId: "combat-1" },
    });
    vi.mocked(api.moveHero).mockClear();
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.move(free);
    await flushPromises();
    expect(api.moveHero).not.toHaveBeenCalled();

    await explorer.retryFight();
    expect(explorer.encounter.value?.status).toBe("active");
  });
});

describe("useDungeonExplorer when the run ends", () => {
  beforeEach(() => {
    clearFloorCache();
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
  });

  it("blocks every action once the run is lost, and shows no refusal as an error", async () => {
    vi.mocked(api.joinDungeon).mockResolvedValue({ ...initialRun, status: "lost" });
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    vi.mocked(api.moveHero).mockClear();

    expect(explorer.runOver.value).toBe(true);
    expect(explorer.movementBlocked.value).toBe(true);
    explorer.move("south");
    await flushPromises();
    expect(api.moveHero).not.toHaveBeenCalled();
  });

  it("explains a refusal by the lost run with the state, not with an error message", async () => {
    vi.mocked(api.joinDungeon).mockResolvedValueOnce(initialRun);
    const directions = ["north", "east", "south", "west"] as const;
    const free = directions.find((d) => isWalkableAt(floor, step(initialRun.hero, d)))!;
    vi.mocked(api.moveHero).mockRejectedValue(
      new Error("Dungeon run 'x' is Lost and no longer accepts actions."),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    vi.mocked(api.joinDungeon).mockResolvedValue({ ...initialRun, status: "lost" });

    explorer.move(free);
    await flushPromises();

    expect(explorer.runOver.value).toBe(true);
    expect(explorer.errorMessage.value).toBeNull();
  });
});

describe("useDungeonExplorer waiting for a fight outcome", () => {
  beforeEach(() => {
    clearFloorCache();
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
  });

  it("asks Combat once for a double click on Retry", async () => {
    const waiting = {
      ...initialRun,
      combatEnabled: true,
      encounter: {
        id: "enc-1",
        status: "failed" as const,
        trigger: "collision" as const,
        combatId: null,
        mobIds: ["mob-1"],
        bossId: null,
        outcome: null,
      },
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(waiting);
    let answer!: (run: DungeonRunResponse) => void;
    vi.mocked(api.retryEncounter).mockReset();
    vi.mocked(api.retryEncounter).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    const first = explorer.retryFight();
    const second = explorer.retryFight();
    expect(explorer.isRetrying.value).toBe(true);
    answer({
      ...waiting,
      encounter: { ...waiting.encounter, status: "active", combatId: "c-1" },
    });
    await Promise.all([first, second]);

    expect(api.retryEncounter).toHaveBeenCalledTimes(1);
    expect(explorer.isRetrying.value).toBe(false);
  });

  it("refresh re-reads the run, and swallows a failed read", async () => {
    const fighting = {
      ...initialRun,
      encounter: {
        id: "enc-1",
        status: "active" as const,
        trigger: "collision" as const,
        combatId: "c-1",
        mobIds: ["mob-1"],
        bossId: null,
        outcome: null,
      },
    };
    vi.mocked(api.joinDungeon).mockResolvedValueOnce(fighting);
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    expect(explorer.encounter.value?.status).toBe("active");

    vi.mocked(api.joinDungeon).mockResolvedValueOnce({
      ...fighting,
      encounter: { ...fighting.encounter, status: "resolved", outcome: "won" },
    });
    await explorer.refresh();
    expect(explorer.encounter.value?.status).toBe("resolved");
    expect(explorer.inCombat.value).toBe(false);

    vi.mocked(api.joinDungeon).mockRejectedValueOnce(new Error("down"));
    await explorer.refresh();
    expect(explorer.errorMessage.value).toBeNull();
  });
});

describe("useDungeonExplorer with a party", () => {
  const otherPlayer = "44444444-4444-4444-4444-444444444444";
  let pushState: (run: DungeonRunResponse) => void = () => undefined;
  let reconnect: () => void = () => undefined;

  beforeEach(() => {
    vi.resetAllMocks();
    clearFloorCache();
    vi.mocked(api.joinDungeon).mockResolvedValue(initialRun);
    vi.mocked(api.fetchDungeonMap).mockResolvedValue(map);
    vi.mocked(api.onDungeonStateChanged).mockImplementation((_runId, listener) => {
      pushState = listener;
      return () => undefined;
    });
    vi.mocked(api.onHubReconnected).mockImplementation((listener) => {
      reconnect = listener;
      return () => undefined;
    });
  });

  it("keeps the second player's position through broadcasts and reconnection", async () => {
    const own = step(initialRun.hero, "east");
    const heroes = [
      { heroId: "lead", currentHp: null, currentMana: null, ...initialRun.hero },
      { heroId: "mine", currentHp: null, currentMana: null, ...own },
    ];
    const state = { ...initialRun, heroes };
    vi.mocked(api.joinDungeon).mockResolvedValue(state);
    const explorer = useDungeonExplorer(initialRun.id, { ownHeroIds: () => ["mine"] });
    await explorer.start();
    expect(explorer.hero.value).toEqual(own);
    expect(explorer.teammates.value.map((h) => h.heroId)).toEqual(["lead"]);
    pushState({ ...state, turn: state.turn + 1 });
    await flushPromises();
    expect(explorer.hero.value).toEqual(own);
    vi.mocked(api.rejoinDungeon).mockResolvedValue({
      run: { ...state, turn: state.turn + 2 },
      notice: null,
    });
    reconnect();
    await flushPromises();
    expect(explorer.hero.value).toEqual(own);
    explorer.dispose();
  });

  it("shows a ghost neither the mobs nor anything new, and holds it during a fight", async () => {
    const mine = {
      heroId: "mine",
      currentHp: 0,
      currentMana: 0,
      ghost: true,
      ...initialRun.hero,
    };
    const state = {
      ...initialRun,
      combatEnabled: true,
      heroes: [mine],
      mobs: [
        {
          id: 99,
          kind: "zombie" as const,
          x: 1,
          y: 1,
          aggro: false,
          nextTeleport: null,
        },
      ],
    };
    vi.mocked(api.joinDungeon).mockResolvedValue(state);
    const explorer = useDungeonExplorer(initialRun.id, { ownHeroIds: () => ["mine"] });
    await explorer.start();
    expect(explorer.isGhost.value).toBe(true);
    expect(explorer.mobs.value).toEqual([]);

    // Far from what the party has seen: the ghost stands there in the dark.
    const before = explorer.revealed.value.slice();
    const far = floor.rooms.at(-1)!;
    const there = { x: far.center.x, y: far.center.y };
    pushState({ ...state, turn: state.turn + 1, heroes: [{ ...mine, ...there }] });
    await flushPromises();
    expect(explorer.hero.value).toEqual(there);
    expect(explorer.revealed.value).toEqual(before);

    pushState({
      ...state,
      turn: state.turn + 2,
      encounter: {
        id: "e-1",
        trigger: "collision",
        status: "active",
        combatId: "c-1",
        mobIds: ["99"],
        bossId: null,
        outcome: null,
      },
    });
    await flushPromises();
    expect(explorer.movementBlocked.value).toBe(true);
    explorer.dispose();
  });

  it("asks to try again a step that comes while too many await the server", async () => {
    vi.mocked(api.moveHero).mockImplementation(() => new Promise(() => undefined));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    const taken = ["south", "north", "south", "north", "south"].map((direction) =>
      explorer.move(direction as Direction),
    );
    expect(taken).toEqual([true, true, true, true, false]);
    explorer.dispose();
  });

  it("applies what the other members do, pushed by the server", async () => {
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    const to = step(initialRun.hero, "east");

    pushState({
      ...initialRun,
      hero: to,
      turn: initialRun.turn + 1,
      party: [{ playerId: otherPlayer, heroId: "h-2", presence: "connected" }],
    });
    await flushPromises();

    expect(explorer.hero.value).toEqual(to);
    expect(explorer.party.value).toEqual([
      { playerId: otherPlayer, heroId: "h-2", presence: "connected" },
    ]);
  });

  it("ignores an older push, and a push while its own moves are on their way", async () => {
    vi.mocked(api.moveHero).mockImplementation(() => new Promise(() => undefined));
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    const direction = (["north", "east", "south", "west"] as const).find((d) =>
      isWalkableAt(floor, step(initialRun.hero, d)),
    )!;

    explorer.move(direction);
    const predicted = explorer.hero.value;
    pushState({ ...initialRun, turn: initialRun.turn + 1 });
    await flushPromises();

    expect(explorer.hero.value).toEqual(predicted);
  });

  it("keeps a teammate's newer turn while our own move is awaiting confirmation", async () => {
    let finish!: (state: DungeonRunResponse) => void;
    vi.mocked(api.moveHero).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    const direction = (["north", "east", "south", "west"] as const).find((d) =>
      isWalkableAt(floor, step(initialRun.hero, d)),
    )!;
    explorer.move(direction);
    const mine = {
      ...initialRun,
      turn: initialRun.turn + 1,
      hero: explorer.hero.value,
    };
    pushState({ ...mine, turn: mine.turn + 1 });
    finish(mine);
    await flushPromises();
    expect(explorer.run.value?.turn).toBe(mine.turn + 1);
    explorer.dispose();
  });

  it("joins again after a lost connection and shows why the party went on", async () => {
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();
    const notice = "You were away longer than the reconnection delay.";
    vi.mocked(api.rejoinDungeon).mockResolvedValue({
      run: { ...initialRun, turn: initialRun.turn + 3 },
      notice,
    });

    reconnect();
    await flushPromises();

    expect(api.rejoinDungeon).toHaveBeenCalledWith(initialRun.id);
    expect(explorer.run.value?.turn).toBe(initialRun.turn + 3);
    expect(explorer.notice.value).toBe(notice);
    explorer.dismissNotice();
    expect(explorer.notice.value).toBeNull();
  });

  it("explains a chest another member already opened", async () => {
    const chest = floor.elements.find((element) => element.type === "item")!;
    vi.mocked(api.joinDungeon).mockResolvedValue({
      ...initialRun,
      hero: { x: chest.x, y: chest.y },
      openedChestElementIds: [],
    });
    vi.mocked(api.openChest).mockRejectedValue(
      new api.DungeonHubError("Chest element 'x' is already opened.", "refused"),
    );
    const explorer = useDungeonExplorer(initialRun.id);
    await explorer.start();

    explorer.openChest();
    await flushPromises();

    expect(explorer.chestLoot.value?.errorMessage).toBe(
      "This chest is already open: another member of the party opened it.",
    );
  });
});
