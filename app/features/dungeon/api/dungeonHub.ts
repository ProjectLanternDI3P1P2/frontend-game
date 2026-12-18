/**
 * Gameplay of a dungeon run over the Dungeon service's SignalR Hub
 * (`/hubs/dungeons`, see the backend's docs/architecture/DUNGEON_HUB.fr.md).
 * Every call answers an explicit acknowledgement: accepted with the run
 * snapshot, or refused with the reason and nothing changed.
 */
import {
  SignalRHubClient,
  SignalRHubError,
  signalRHubUrl,
} from "~/shared/api/signalRHubClient";
import type { ChestLootResult } from "~/features/reward/types";
import type { Direction, DungeonRunResponse, EnemyKindName, Position } from "../types";

type DungeonAcknowledgement = {
  commandId: string | null;
  accepted: boolean;
  error: { code: string; message: string } | null;
  snapshot: DungeonRunResponse | null;
  /** The chest contents, in the answer to an accepted `OpenChest` only. */
  loot?: ChestLootResult | null;
  /** Something to tell the player, e.g. back after the reconnection delay. */
  notice?: string | null;
};

/**
 * Refusal codes of the Hub (`error.code`): `validation`, `notFound`, `forbidden`,
 * `refused`, `conflict`, `inCombat`, `unavailable`, `internal`.
 */
export type DungeonHubErrorCode = string;

/** The Hub refused the command: nothing changed. `code` says why. */
export class DungeonHubError extends SignalRHubError {
  constructor(
    message: string,
    readonly code: DungeonHubErrorCode | null = null,
  ) {
    super(message);
    this.name = "DungeonHubError";
  }
}

export { DungeonHubError as DungeonCommandRefusedError };

/** The answer to `JoinDungeon`: the run, and a notice after a long absence. */
export interface DungeonJoin {
  run: DungeonRunResponse;
  notice: string | null;
}

/** The answer to `OpenChest`: the run with the chest opened, and what it held. */
export interface OpenChestResponse {
  run: DungeonRunResponse;
  loot: ChestLootResult;
}

export class DungeonHubClient {
  private readonly hub: SignalRHubClient;

  constructor(
    hubUrl: string,
    onDungeonStateChanged?: (run: DungeonRunResponse) => void,
  ) {
    this.hub = new SignalRHubClient(hubUrl, {
      DungeonStateChanged: ([run]) =>
        onDungeonStateChanged?.(run as DungeonRunResponse),
    });
  }

  /** Joins the run's group and returns its current snapshot. Calling it again resynchronizes. */
  async joinDungeon(dungeonId: string): Promise<DungeonJoin> {
    const acknowledgement = await this.hub.invoke<DungeonAcknowledgement>(
      "JoinDungeon",
      { dungeonId },
    );
    return {
      run: this.accept(acknowledgement),
      notice: acknowledgement.notice ?? null,
    };
  }

  /** One tile, one turn. Into the open gate, it takes the party down to the next floor. */
  async moveHero(dungeonId: string, direction: Direction): Promise<DungeonRunResponse> {
    return this.accept(
      await this.hub.invoke<DungeonAcknowledgement>("MoveHero", {
        commandId: crypto.randomUUID(),
        dungeonId,
        direction,
      }),
    );
  }

  /**
   * Opens the chest on or next to the party, once per run. Send the same `commandId` to
   * retry: a lost answer then brings back the same loot instead of a refusal.
   */
  async openChest(
    dungeonId: string,
    elementId: string | number,
    commandId: string,
  ): Promise<OpenChestResponse> {
    const acknowledgement = await this.hub.invoke<DungeonAcknowledgement>("OpenChest", {
      commandId,
      dungeonId,
      elementId,
    });
    const run = this.accept(acknowledgement);
    if (!acknowledgement.loot)
      throw new DungeonHubError("The chest answer carried no loot.");
    return { run, loot: acknowledgement.loot };
  }

  /**
   * Out of a fight, the player's hero drinks a potion of their bag; it costs no turn. The
   * caller owns `commandId`: after an uncertain outcome, only the same one is safe to send.
   */
  async drinkPotion(
    dungeonId: string,
    itemInstanceId: string,
    commandId: string,
  ): Promise<DungeonRunResponse> {
    return this.accept(
      await this.hub.invoke<DungeonAcknowledgement>("DrinkPotion", {
        commandId,
        dungeonId,
        itemInstanceId,
      }),
    );
  }

  /**
   * Asks Combat again to open the fight of the encounter waiting in the run (pending or
   * failed). The idempotency key of the fight is the encounter itself, kept by the server:
   * Dungeon calls CreateCombat with it, so a retry never opens a second fight. The
   * `commandId` below only identifies this Hub call (replay of the same call).
   */
  async retryEncounter(dungeonId: string): Promise<DungeonRunResponse> {
    return this.accept(
      await this.hub.invoke<DungeonAcknowledgement>("RetryEncounter", {
        commandId: crypto.randomUUID(),
        dungeonId,
      }),
    );
  }

  /** Debug only: a mob on a tile of the sandbox dungeon. Refused on any other run. */
  async spawnMob(
    dungeonId: string,
    kind: EnemyKindName,
    { x, y }: Position,
  ): Promise<DungeonRunResponse> {
    return this.accept(
      await this.hub.invoke<DungeonAcknowledgement>("SpawnMob", {
        commandId: crypto.randomUUID(),
        dungeonId,
        kind,
        x,
        y,
      }),
    );
  }

  /** Runs after a lost connection is open again: the run must be joined again. */
  onReconnected(listener: () => void): () => void {
    return this.hub.onReconnected(listener);
  }

  disconnect(): Promise<void> {
    return this.hub.disconnect();
  }

  private accept(acknowledgement: DungeonAcknowledgement): DungeonRunResponse {
    if (!acknowledgement.accepted || !acknowledgement.snapshot) {
      throw new DungeonHubError(
        acknowledgement.error?.message ?? "The dungeon command was rejected.",
        acknowledgement.error?.code ?? null,
      );
    }
    return acknowledgement.snapshot;
  }
}

export function dungeonHubUrl(gatewayUrl: string): string {
  return signalRHubUrl(gatewayUrl, "/hubs/dungeons");
}
