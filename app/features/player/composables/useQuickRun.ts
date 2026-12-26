/**
 * An explicit solo departure opens a lobby and starts it at once. Resuming an
 * existing session is a separate action and never starts a lobby.
 */
import { ref, type Ref } from "vue";
import type { RouteLocationRaw } from "vue-router";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import type { PlayerHubClient } from "../api/playerHub";
import type { HeroSummary } from "../types";
import { resumePath } from "./useActiveSessionResume";

export interface QuickRunDependencies {
  hub(): Pick<PlayerHubClient, "createSoloLobby" | "startSession">;
  navigate(location: RouteLocationRaw): unknown;
  captureConflict?(cause: unknown): boolean;
}

export function useQuickRun(
  playerId: Readonly<Ref<string>>,
  { hub, navigate, captureConflict }: QuickRunDependencies,
) {
  const entering = ref(false);
  const error = ref("");

  async function enter(
    hero: Pick<HeroSummary, "id" | "activeSession">,
    dungeonSeed?: string,
  ): Promise<void> {
    if (entering.value || hero.activeSession) return;
    entering.value = true;
    error.value = "";
    try {
      const session = await hub().createSoloLobby({
        commandId: createIdempotencyKey(),
        heroId: hero.id,
        dungeonSeed,
      });
      // A lobby that does not start is not lost: its own screen explains and retries.
      const started =
        session.state === "Lobby"
          ? await hub()
              .startSession({
                commandId: createIdempotencyKey(),
                sessionId: session.sessionId,
              })
              .catch(() => session)
          : session;
      const path = resumePath(playerId.value, started);
      await navigate(
        started.state === "Lobby" ? { path, state: { lanternSoloRetry: true } } : path,
      );
    } catch (cause) {
      if (captureConflict?.(cause)) return;
      error.value =
        cause instanceof Error ? cause.message : "Unable to enter the dungeon.";
    } finally {
      entering.value = false;
    }
  }

  return { entering, error, enter };
}
