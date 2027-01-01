/** Player capability's typed boundary to the API Gateway (ADR-FE-011). */
import type {
  CreateHeroRequest,
  CreateHeroResponse,
  DeleteHeroResponse,
  HeroClassOption,
  HeroSheet,
  HeroAttributes,
  HeroSummary,
  LobbyHeroSheet,
} from "../types";
import { useGateway } from "~/shared/composables/useGateway";
import type { GatewayClient } from "~/shared/utils/gateway";

const heroesPath = () => "player/me/heroes";

/**
 * Kept framework-free for unit tests. UI code should obtain it through
 * `usePlayerApi()` rather than calling the Gateway directly.
 */
export function createPlayerApi(client: GatewayClient) {
  return {
    listHeroClasses(signal?: AbortSignal): Promise<HeroClassOption[]> {
      return client.get<HeroClassOption[]>("player/hero-classes", { signal });
    },

    listHeroes(_playerId?: string, signal?: AbortSignal): Promise<HeroSummary[]> {
      return client.get<HeroSummary[]>(heroesPath(), { signal });
    },

    getHeroSheet(
      _playerId: string,
      heroId: string,
      signal?: AbortSignal,
    ): Promise<HeroSheet> {
      return client.get<HeroSheet>(`${heroesPath()}/${encodeURIComponent(heroId)}`, {
        signal,
      });
    },

    getLobbyHeroSheet(sessionId: string, heroId: string): Promise<LobbyHeroSheet> {
      return client.get<LobbyHeroSheet>(
        `player/lobbies/${encodeURIComponent(sessionId)}/heroes/${encodeURIComponent(heroId)}`,
      );
    },

    createHero(
      _playerId: string,
      request: CreateHeroRequest,
    ): Promise<CreateHeroResponse> {
      // The request carries its idempotency key: a retry cannot create a second hero.
      return client.post<CreateHeroResponse>(heroesPath(), request, {
        idempotent: true,
      });
    },

    allocateAttributes(heroId: string, allocation: HeroAttributes) {
      return client.put<undefined>(
        `${heroesPath()}/${encodeURIComponent(heroId)}/attributes`,
        allocation,
        { idempotent: true },
      );
    },

    selectHero(_playerId: string, heroId: string): Promise<undefined> {
      return client.put<undefined>(
        `${heroesPath()}/${encodeURIComponent(heroId)}/selection`,
        undefined,
        { idempotent: true },
      );
    },

    deselectHero(_playerId: string, heroId: string): Promise<undefined> {
      return client.delete<undefined>(
        `${heroesPath()}/${encodeURIComponent(heroId)}/selection`,
        { idempotent: true },
      );
    },

    /** Answers 422 for an invalid name, 400 for the name of another hero of the player. */
    renameHero(_playerId: string, heroId: string, name: string): Promise<undefined> {
      return client.put<undefined>(
        `${heroesPath()}/${encodeURIComponent(heroId)}/name`,
        { name },
        { idempotent: true },
      );
    },

    /**
     * US-PLAYER-10. Idempotent: safe to retry after an uncertain outcome.
     * Answers 409 while the hero is playing a running dungeon.
     */
    deleteHero(_playerId: string, heroId: string): Promise<DeleteHeroResponse> {
      return client.delete<DeleteHeroResponse>(
        `${heroesPath()}/${encodeURIComponent(heroId)}`,
        { idempotent: true },
      );
    },
  };
}

export function usePlayerApi() {
  return createPlayerApi(useGateway());
}
