/**
 * From the home to the dungeon in one click: opens a solo lobby and starts it at once,
 * or goes back to the run the hero is already in. The lobby screen keeps the longer way,
 * with its replay seed.
 */
import { ref, type Ref } from "vue";
import { createIdempotencyKey } from "~/shared/utils/idempotency";
import type { PlayerHubClient } from "../api/playerHub";
import type { HeroSummary } from "../types";
import { resumePath } from "./useActiveSessionResume";

export interface QuickRunDependencies {
  hub(): Pick<
    PlayerHubClient,
    "createSoloLobby" | "startSession" | "getSessionSnapshot"
  >;
  navigate(path: string): unknown;
}

export function useQuickRun(
  playerId: Readonly<Ref<string>>,
  { hub, navigate }: QuickRunDependencies,
) {
  const entering = ref(false);
  const error = ref("");

  async function enter(hero: Pick<HeroSummary, "id" | "activeSession">): Promise<void> {
    if (entering.value) return;
    entering.value = true;
    error.value = "";
    try {
      const session = hero.activeSession
        ? await hub().getSessionSnapshot(hero.activeSession.id)
        : await hub().createSoloLobby({
            commandId: createIdempotencyKey(),
            heroId: hero.id,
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
      await navigate(resumePath(playerId.value, started));
    } catch (cause) {
      error.value =
        cause instanceof Error ? cause.message : "Unable to enter the dungeon.";
    } finally {
      entering.value = false;
    }
  }

  return { entering, error, enter };
}
