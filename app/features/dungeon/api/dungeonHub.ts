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
import type { Direction, DungeonRunResponse, EnemyKindName, Position } from "../types";

type DungeonAcknowledgement = {
  commandId: string | null;
  accepted: boolean;
  error: { code: string; message: string } | null;
  snapshot: DungeonRunResponse | null;
};

/** A refusal of the Dungeon service, with its machine code. */
export class DungeonCommandRefusedError extends SignalRHubError {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "DungeonCommandRefusedError";
  }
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
  async joinDungeon(dungeonId: string): Promise<DungeonRunResponse> {
    return this.accept(
      await this.hub.invoke<DungeonAcknowledgement>("JoinDungeon", { dungeonId }),
    );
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

  disconnect(): Promise<void> {
    return this.hub.disconnect();
  }

  private accept(acknowledgement: DungeonAcknowledgement): DungeonRunResponse {
    if (!acknowledgement.accepted || !acknowledgement.snapshot) {
      throw new DungeonCommandRefusedError(
        acknowledgement.error?.message ?? "The dungeon command was rejected.",
        acknowledgement.error?.code,
      );
    }
    return acknowledgement.snapshot;
  }
}

export { SignalRHubError as DungeonHubError };

export function dungeonHubUrl(gatewayUrl: string): string {
  return signalRHubUrl(gatewayUrl, "/hubs/dungeons");
}
