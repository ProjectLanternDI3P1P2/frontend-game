import { describe, expect, it, vi } from "vitest";
import { createInventoryApi } from "../api/inventoryApi";
import type { GatewayClient } from "~/shared/utils/gateway";

function gatewayStub(): GatewayClient {
  return {
    request: vi.fn(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  } as unknown as GatewayClient;
}

describe("Inventory API", () => {
  it("uses the versioned Rewards routes and encodes identifiers", async () => {
    const gateway = gatewayStub();
    const api = createInventoryApi(gateway);
    const signal = new AbortController().signal;

    await api.getInventory("hero/1", signal);
    await api.equipItem("hero/1", "item 1", "slot-1");
    await api.unequipItem("hero/1", "item 1");
    await api.removeItem("hero/1", "item 1");
    await api.consumeItem("hero/1", "item 1", "key-1");

    const base = "rewards/heroes/hero%2F1/inventory";
    expect(gateway.get).toHaveBeenCalledWith(base, { signal });
    expect(gateway.put).toHaveBeenCalledWith(`${base}/items/item%201/equipment`, {
      slotId: "slot-1",
    });
    expect(gateway.delete).toHaveBeenNthCalledWith(
      1,
      `${base}/items/item%201/equipment`,
    );
    expect(gateway.delete).toHaveBeenNthCalledWith(2, `${base}/items/item%201`);
    expect(gateway.post).toHaveBeenCalledWith(
      `${base}/items/item%201/consume`,
      { idempotencyKey: "key-1" },
      { idempotent: true },
    );
  });
});

describe("Inventory API — chest claim", () => {
  it("posts the claim on the hero's run chest route", async () => {
    const gateway = gatewayStub();

    await createInventoryApi(gateway).claimChest("hero/1", "run 1", "chest-1");

    expect(gateway.post).toHaveBeenCalledWith(
      "rewards/heroes/hero%2F1/runs/run%201/chests/chest-1/claim",
      undefined,
      { signal: expect.any(AbortSignal) },
    );
  });
});
