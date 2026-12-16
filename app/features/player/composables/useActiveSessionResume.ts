/**
 * A hero can only be in one open session. When Player refuses a command with
 * `COMMAND_CONFLICT` and an `activeSessionId`, the page explains it and lets the player
 * resume that session instead of showing a generic error.
 */
import { ref, type Ref } from "vue";
import { PlayerCommandRejectedError, PlayerHubError } from "../api/playerHub";
import type { GameSessionSnapshot } from "../types";
import { lobbyPath } from "./useHeroDeletion";

const COMMAND_CONFLICT = "COMMAND_CONFLICT";

export interface ActiveSessionResumeDependencies {
  getSessionSnapshot(sessionId: string): Promise<GameSessionSnapshot>;
  navigate(path: string): Promise<unknown> | unknown;
}

export function runningDungeonPath(
  playerId: string,
  session: GameSessionSnapshot,
): string | null {
  return (session.state === "Active" || session.state === "Paused") &&
    session.dungeonRunId
    ? `/dungeon/${encodeURIComponent(session.dungeonRunId)}?playerId=${encodeURIComponent(playerId)}`
    : null;
}

export function resumePath(playerId: string, session: GameSessionSnapshot): string {
  return (
    runningDungeonPath(playerId, session) ?? lobbyPath(playerId, session.sessionId)
  );
}

export function useActiveSessionResume(
  playerId: Readonly<Ref<string>>,
  dependencies: ActiveSessionResumeDependencies,
) {
  const activeSessionId = ref<string | null>(null);
  const resuming = ref(false);
  const resumeError = ref("");

  /** Returns true when the refusal is an active-session conflict that the notice now shows. */
  function capture(cause: unknown): boolean {
    if (
      !(cause instanceof PlayerCommandRejectedError) ||
      cause.code !== COMMAND_CONFLICT ||
      !cause.activeSessionId
    ) {
      return false;
    }
    activeSessionId.value = cause.activeSessionId;
    resumeError.value = "";
    return true;
  }

  function clear(): void {
    activeSessionId.value = null;
    resumeError.value = "";
  }

  async function resume(sessionId = activeSessionId.value): Promise<void> {
    if (!sessionId || resuming.value) return;
    activeSessionId.value = sessionId;
    resuming.value = true;
    resumeError.value = "";
    try {
      const session = await dependencies.getSessionSnapshot(sessionId);
      await dependencies.navigate(resumePath(playerId.value, session));
    } catch (cause) {
      resumeError.value =
        cause instanceof PlayerHubError ? cause.message : "Unable to resume the game.";
    } finally {
      resuming.value = false;
    }
  }

  return { activeSessionId, resuming, resumeError, capture, clear, resume };
}
