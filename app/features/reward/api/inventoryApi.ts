/**
 * Hero inventory — the Reward feature's typed boundary to the API Gateway
 * (ADR-FE-009, ADR-FE-011). The only file of the inventory screen that reaches
 * the network; components receive data as props.
 *
 * Routes (Reward service, `/api/rewards/v1`):
 *   GET    heroes/{heroId}/inventory
 *   PUT    heroes/{heroId}/inventory/items/{itemId}/equipment   { slotId }
 *   DELETE heroes/{heroId}/inventory/items/{itemId}/equipment
 *   DELETE heroes/{heroId}/inventory/items/{itemId}
 *   POST   heroes/{heroId}/inventory/items/{itemId}/consume     { idempotencyKey }
 *   POST   heroes/{heroId}/runs/{runId}/chests/{chestId}/claim  (chest loot → bag)
 */
import type {
  ClaimChestContentsResult,
  ConsumeConsumableResult,
  HeroInventory,
} from "../types";
import { useGateway } from "~/shared/composables/useGateway";
import type { GatewayClient } from "~/shared/utils/gateway";

const inventoryPath = (heroId: string) =>
  `rewards/heroes/${encodeURIComponent(heroId)}/inventory`;

const itemPath = (heroId: string, itemId: string) =>
  `${inventoryPath(heroId)}/items/${encodeURIComponent(itemId)}`;

/** Framework-free so it can be unit tested with a stubbed client. */
export function createInventoryApi(client: GatewayClient) {
  return {
    getInventory(heroId: string, signal?: AbortSignal): Promise<HeroInventory> {
      return client.get<HeroInventory>(inventoryPath(heroId), { signal });
    },

    equipItem(heroId: string, itemId: string, slotId: string): Promise<undefined> {
      return client.put<undefined>(`${itemPath(heroId, itemId)}/equipment`, { slotId });
    },

    unequipItem(heroId: string, itemId: string): Promise<undefined> {
      return client.delete<undefined>(`${itemPath(heroId, itemId)}/equipment`);
    },

    removeItem(heroId: string, itemId: string): Promise<undefined> {
      return client.delete<undefined>(itemPath(heroId, itemId));
    },

    /**
     * The idempotency key makes a retry after an uncertain outcome safe: the
     * Reward service never consumes the same request twice.
     */
    consumeItem(
      heroId: string,
      itemId: string,
      idempotencyKey: string,
    ): Promise<ConsumeConsumableResult> {
      return client.post<ConsumeConsumableResult>(
        `${itemPath(heroId, itemId)}/consume`,
        {
          idempotencyKey,
        },
        { idempotent: true },
      );
    },

    /**
     * Moves an opened chest's loot into the hero's bag (creating the bag on the
     * hero's first chest). Safe to retry: an emptied chest answers `alreadyEmpty`.
     */
    claimChest(
      heroId: string,
      runId: string,
      chestId: string,
    ): Promise<ClaimChestContentsResult> {
      return client.post<ClaimChestContentsResult>(
        `rewards/heroes/${encodeURIComponent(heroId)}/runs/${encodeURIComponent(runId)}/chests/${encodeURIComponent(chestId)}/claim`,
        undefined,
        { signal: AbortSignal.timeout(15_000) },
      );
    },
  };
}

export type InventoryApi = ReturnType<typeof createInventoryApi>;

export function useInventoryApi(): InventoryApi {
  return createInventoryApi(useGateway());
}
