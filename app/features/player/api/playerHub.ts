import {
  SignalRHubClient,
  SignalRHubError,
  signalRHubUrl,
} from "~/shared/api/signalRHubClient";
import type { GameSessionSnapshot } from "../types";
import type { EquipmentLook } from "../equipmentLook";

interface LobbyEquipmentUpdate {
  sessionId: string;
  heroId: string;
  equipment: EquipmentLook[];
}

type SessionAcknowledgement = {
  accepted: boolean;
  session?: GameSessionSnapshot;
  error?: { code?: string; message?: string; activeSessionId?: string };
};

/** A refused session command; `activeSessionId` is set when the hero is already in an open session. */
export class PlayerCommandRejectedError extends SignalRHubError {
  constructor(
    message: string,
    readonly code?: string,
    readonly activeSessionId?: string,
  ) {
    super(message);
    this.name = "PlayerCommandRejectedError";
  }
}

export class PlayerHubClient {
  private readonly hub: SignalRHubClient;

  constructor(
    hubUrl: string,
    onSessionStateChanged: (session: GameSessionSnapshot) => void,
    onLobbyEquipmentChanged?: (update: LobbyEquipmentUpdate) => void,
  ) {
    this.hub = new SignalRHubClient(hubUrl, {
      SessionStateChanged: ([session]) =>
        onSessionStateChanged(session as GameSessionSnapshot),
      LobbyEquipmentChanged: ([update]) =>
        onLobbyEquipmentChanged?.(update as LobbyEquipmentUpdate),
    });
  }

  async createSoloLobby(command: {
    commandId: string;
    heroId: string;
    dungeonSeed?: string;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("CreateSoloLobby", command),
    );
  }

  async getSessionSnapshot(
    sessionId: string,
    includeEquipment = false,
  ): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("GetSessionSnapshot", {
        sessionId,
        ...(includeEquipment && { includeEquipment }),
      }),
    );
  }

  async refreshLobbyEquipment(sessionId: string): Promise<void> {
    await this.hub.invoke("RefreshLobbyEquipment", { sessionId });
  }

  async startSession(command: {
    commandId: string;
    sessionId: string;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("StartSession", command),
    );
  }

  async abandonSession(sessionId: string): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("AbandonSession", { sessionId }),
    );
  }

  async changeSessionHero(command: {
    commandId: string;
    sessionId: string;
    heroId: string;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("ChangeSessionHero", command),
    );
  }

  async joinLobby(command: {
    commandId: string;
    inviteCode: string;
    heroId: string;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("JoinLobby", command),
    );
  }

  async leaveLobby(command: {
    commandId: string;
    sessionId: string;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("LeaveLobby", command),
    );
  }

  async setReady(command: {
    commandId: string;
    sessionId: string;
    ready: boolean;
  }): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("SetReady", command),
    );
  }

  onReconnected(listener: () => void): () => void {
    return this.hub.onReconnected(listener);
  }

  /** A member who is not the owner leaves a run that goes on for the others. */
  async leaveRun(sessionId: string): Promise<GameSessionSnapshot> {
    return this.accept(
      await this.hub.invoke<SessionAcknowledgement>("LeaveRun", { sessionId }),
    );
  }

  disconnect(): Promise<void> {
    return this.hub.disconnect();
  }

  private accept(acknowledgement: SessionAcknowledgement): GameSessionSnapshot {
    if (!acknowledgement.accepted || !acknowledgement.session) {
      throw new PlayerCommandRejectedError(
        acknowledgement.error?.message ?? "The session command was rejected.",
        acknowledgement.error?.code,
        acknowledgement.error?.activeSessionId,
      );
    }
    return acknowledgement.session;
  }
}

export { SignalRHubError as PlayerHubError };

export function playerHubUrl(gatewayUrl: string): string {
  return signalRHubUrl(gatewayUrl, "/hubs/player");
}
