import { effectScope } from "vue";
import { describe, expect, it, vi } from "vitest";
import { createMarketplaceApi } from "../api/marketplaceApi";
import { useMarketplace } from "../composables/useMarketplace";
import type { ActiveMarketplaceListing } from "../types";
import { createGatewayClient } from "~/shared/utils/gateway";

const listing: ActiveMarketplaceListing = {
  id: "listing-1",
  itemInstanceId: "item-1",
  itemName: "Iron sword",
  category: "Weapon",
  rarity: "Common",
  quantity: 1,
  price: 42,
  sellerId: "seller-1",
};

function setup(listActiveListings = vi.fn().mockResolvedValue([listing])) {
  const scope = effectScope();
  const marketplace = scope.run(() => useMarketplace({ listActiveListings }))!;
  return { marketplace, scope, listActiveListings };
}

describe("Marketplace", () => {
  it("only reads the active-listings endpoint without caching", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify([listing])));
    const gateway = createGatewayClient({
      baseUrl: "https://gateway.test",
      apiVersion: "v1",
      fetchImpl: fetcher,
      getToken: () => "player-token",
    });
    const caller = new AbortController();
    const signal = caller.signal;

    expect(await createMarketplaceApi(gateway).listActiveListings(signal)).toEqual([
      listing,
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "https://gateway.test/api/rewards/v1/marketplace/listings",
      expect.objectContaining({
        method: "GET",
        // ADR-FE-017: the caller's signal is combined with the attempt timeout.
        signal: expect.any(AbortSignal),
        cache: "no-store",
        headers: expect.objectContaining({ Authorization: "Bearer player-token" }),
      }),
    );
    const sent = fetcher.mock.calls[0]![1].signal as AbortSignal;
    caller.abort();
    expect(sent.aborted).toBe(true);
  });

  it("rejects invalid data instead of reporting an empty market", async () => {
    const gateway = createGatewayClient({
      baseUrl: "/",
      apiVersion: "v1",
      fetchImpl: vi
        .fn()
        .mockResolvedValueOnce(Response.json(null))
        .mockResolvedValueOnce(Response.json([{ ...listing, price: "invalid" }])),
    });
    const api = createMarketplaceApi(gateway);
    await expect(api.listActiveListings()).rejects.toThrow("Invalid marketplace");
    await expect(api.listActiveListings()).rejects.toThrow("Invalid marketplace");
  });

  it("loads lazily and reloads on every opening, clearing previous listings", async () => {
    const { marketplace, scope, listActiveListings } = setup();
    expect(listActiveListings).not.toHaveBeenCalled();
    marketplace.open();
    expect(marketplace.status.value).toBe("loading");
    await vi.waitFor(() => expect(marketplace.listings.value).toEqual([listing]));
    marketplace.close();
    listActiveListings.mockResolvedValue([]);
    marketplace.open();
    expect(marketplace.listings.value).toEqual([]);
    await vi.waitFor(() => expect(marketplace.status.value).toBe("ready"));
    expect(marketplace.listings.value).toEqual([]);
    expect(listActiveListings).toHaveBeenCalledTimes(2);
    scope.stop();
  });

  it("shows a retryable error without retaining old listings", async () => {
    const { marketplace, scope, listActiveListings } = setup();
    marketplace.open();
    await vi.waitFor(() => expect(marketplace.status.value).toBe("ready"));
    listActiveListings.mockRejectedValueOnce(new Error("Offline"));
    await marketplace.refresh();
    expect(marketplace.status.value).toBe("error");
    expect(marketplace.listings.value).toEqual([]);
    await marketplace.refresh();
    expect(marketplace.listings.value).toEqual([listing]);
    scope.stop();
  });

  it("ignores late responses after closing and cancels on disposal", async () => {
    let resolveRequest!: (value: ActiveMarketplaceListing[]) => void;
    const listActiveListings = vi.fn().mockImplementation(
      () =>
        new Promise<ActiveMarketplaceListing[]>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const { marketplace, scope } = setup(listActiveListings);
    marketplace.open();
    const signal = listActiveListings.mock.calls[0]![0] as AbortSignal;
    marketplace.close();
    resolveRequest([listing]);
    await Promise.resolve();
    expect(signal.aborted).toBe(true);
    expect(marketplace.listings.value).toEqual([]);
    expect(marketplace.status.value).toBe("idle");
    marketplace.open();
    const nextSignal = listActiveListings.mock.calls[1]![0] as AbortSignal;
    scope.stop();
    expect(nextSignal.aborted).toBe(true);
  });
});
