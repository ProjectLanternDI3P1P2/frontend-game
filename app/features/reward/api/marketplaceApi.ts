import { useGateway } from "~/shared/composables/useGateway";
import type { GatewayClient } from "~/shared/utils/gateway";
import type { ActiveMarketplaceListing } from "../types";

export function createMarketplaceApi(gateway: GatewayClient) {
  return {
    async listActiveListings(
      signal?: AbortSignal,
    ): Promise<ActiveMarketplaceListing[]> {
      const listings = await gateway.get<ActiveMarketplaceListing[]>(
        "rewards/marketplace/listings",
        {
          signal,
          cache: "no-store",
        },
      );
      // A broken or empty HTTP payload must not look like an empty market.
      if (!Array.isArray(listings) || !listings.every(isListing))
        throw new Error("Invalid marketplace listings");
      return listings;
    },
  };
}

export function useMarketplaceApi() {
  return createMarketplaceApi(useGateway());
}

function isListing(value: ActiveMarketplaceListing): boolean {
  return (
    typeof value?.id === "string" &&
    typeof value.itemName === "string" &&
    typeof value.category === "string" &&
    typeof value.rarity === "string" &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    Number.isFinite(value.price) &&
    value.price >= 0
  );
}
