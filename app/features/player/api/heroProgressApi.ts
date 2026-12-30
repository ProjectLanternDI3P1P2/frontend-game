/** XP of the heroes, read live from the Leaderboard service (ADR-FE-011). */
import type { HeroProgress } from "../types";
import { useGateway } from "~/shared/composables/useGateway";
import type { GatewayClient } from "~/shared/utils/gateway";

/** Framework-free so it can be unit tested with a stubbed client. */
export function createHeroProgressApi(client: GatewayClient) {
  return {
    getRunProgress(
      runId: string,
      heroIds: string[],
      signal?: AbortSignal,
    ): Promise<HeroProgress[]> {
      return client.get<HeroProgress[]>("leaderboard/heroes/progress", {
        query: { heroId: heroIds, runId },
        signal,
        optional: true,
      });
    },
    /** One entry per hero, in the order asked. The service takes 1 to 10 heroes. */
    getProgress(heroIds: string[], signal?: AbortSignal): Promise<HeroProgress[]> {
      return client.get<HeroProgress[]>("leaderboard/heroes/progress", {
        query: { heroId: heroIds },
        signal,
        // A bar the page can do without never signs the player out.
        optional: true,
      });
    },
  };
}

export function useHeroProgressApi() {
  return createHeroProgressApi(useGateway());
}
