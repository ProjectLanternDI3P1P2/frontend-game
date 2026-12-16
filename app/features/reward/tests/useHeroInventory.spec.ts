import { describe, expect, it, vi } from "vitest";
import type { InventoryApi } from "../api/inventoryApi";
import { useHeroInventory } from "../composables/useHeroInventory";
import {
  FeedbackTone,
  InventoryLoadStatus,
  type HeroInventory,
  type InventoryItem,
} from "../types";
import { GatewayError } from "~/shared/utils/gateway";

const potion: InventoryItem = {
  id: "potion",
  type: "POTION",
  name: "Health Potion",
  rarity: "Common",
  state: "AVAILABLE",
  quantity: 2,
  isEquipped: false,
  isReserved: false,
};

const bag = (quantity = 2): HeroInventory => ({
  heroId: "hero",
  items: [],
  consumables: [{ ...potion, quantity }],
  capacity: { items: { used: 0, limit: 40 }, potions: { used: 1, limit: 20 } },
});

function apiStub(overrides: Partial<InventoryApi> = {}): InventoryApi {
  return {
    getInventory: vi.fn().mockResolvedValue(bag()),
    equipItem: vi.fn().mockResolvedValue(undefined),
    unequipItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
    consumeItem: vi.fn().mockResolvedValue({
      itemInstanceId: "potion",
      remainingQuantity: 1,
      alreadyConsumed: false,
    }),
    claimChest: vi.fn().mockResolvedValue({
      chestId: "chest",
      state: "EMPTY",
      items: [],
      alreadyEmpty: false,
    }),
    ...overrides,
  };
}

const gatewayError = (status: number) =>
  new GatewayError(status, { code: "REQUEST_REJECTED", message: "Refused." });

describe("useHeroInventory", () => {
  it("loads the hero inventory", async () => {
    const api = apiStub();
    const state = useHeroInventory("hero", { api, immediate: false });

    await state.load();

    expect(api.getInventory).toHaveBeenCalledWith("hero", expect.any(AbortSignal));
    expect(state.status.value).toBe(InventoryLoadStatus.READY);
    expect(state.inventory.value?.consumables[0]?.quantity).toBe(2);
  });

  it("does not mistake an unavailable hero or route for an empty inventory", async () => {
    const api = apiStub({ getInventory: vi.fn().mockRejectedValue(gatewayError(404)) });
    const state = useHeroInventory("hero", { api, immediate: false });
    await state.load();
    expect(state.status.value).toBe(InventoryLoadStatus.ERROR);
  });

  it("shows an owned hero without a bag as empty", async () => {
    const api = apiStub({
      getInventory: vi
        .fn()
        .mockRejectedValue(
          new GatewayError(404, { code: "INVENTORY_NOT_CREATED", message: "No bag." }),
        ),
    });
    const state = useHeroInventory("hero", { api, immediate: false });

    await state.load();

    expect(state.status.value).toBe(InventoryLoadStatus.EMPTY);
  });

  it("reports a load failure with a retry path", async () => {
    const api = apiStub({ getInventory: vi.fn().mockRejectedValue(gatewayError(503)) });
    const state = useHeroInventory("hero", { api, immediate: false });

    await state.load();

    expect(state.status.value).toBe(InventoryLoadStatus.ERROR);
    expect(state.errorMessage.value).toContain("not reachable");
  });

  it("consumes with an idempotency key and re-reads the authoritative quantity", async () => {
    const getInventory = vi
      .fn()
      .mockResolvedValueOnce(bag(2))
      .mockResolvedValueOnce(bag(1));
    const api = apiStub({ getInventory });
    const state = useHeroInventory("hero", {
      api,
      immediate: false,
      newIdempotencyKey: () => "key-1",
    });
    await state.load();

    await state.consume(potion);

    expect(api.consumeItem).toHaveBeenCalledWith("hero", "potion", "key-1");
    expect(state.inventory.value?.consumables[0]?.quantity).toBe(1);
    expect(state.feedback.value).toEqual({
      tone: FeedbackTone.SUCCESS,
      message: "Health Potion was used.",
    });
    expect(state.pendingItemId.value).toBeNull();
  });

  it("re-reads the inventory after an uncertain outcome instead of assuming failure", async () => {
    const api = apiStub({ removeItem: vi.fn().mockRejectedValue(gatewayError(0)) });
    const state = useHeroInventory("hero", { api, immediate: false });
    await state.load();

    await state.remove(potion);

    expect(api.getInventory).toHaveBeenCalledTimes(2);
    expect(state.feedback.value?.tone).toBe(FeedbackTone.WARNING);
    expect(state.status.value).toBe(InventoryLoadStatus.READY);
  });

  it("ignores a second action while one is pending (no double submission)", async () => {
    let release!: () => void;
    const equipItem = vi.fn(
      () =>
        new Promise<undefined>((resolve) => {
          release = () => resolve(undefined);
        }),
    );
    const api = apiStub({ equipItem });
    const state = useHeroInventory("hero", { api, immediate: false });

    const first = state.equip(potion, "slot");
    const second = state.equip(potion, "slot");
    expect(state.pendingItemId.value).toBe("potion");
    release();
    await Promise.all([first, second]);

    expect(equipItem).toHaveBeenCalledTimes(1);
  });

  it("keeps the last known list when a background refresh fails", async () => {
    const getInventory = vi
      .fn()
      .mockResolvedValueOnce(bag())
      .mockRejectedValueOnce(gatewayError(503));
    const api = apiStub({
      getInventory,
      unequipItem: vi.fn().mockRejectedValue(gatewayError(409)),
    });
    const state = useHeroInventory("hero", { api, immediate: false });
    await state.load();

    await state.unequip(potion);

    expect(state.status.value).toBe(InventoryLoadStatus.READY);
    expect(state.inventory.value).not.toBeNull();
    expect(state.feedback.value?.message).toBe("Refused.");
    expect(state.stale.value).toBe(true);
    await state.remove(potion);
    expect(api.removeItem).not.toHaveBeenCalled();
    getInventory.mockResolvedValueOnce(bag(1));
    await state.retry();
    expect(state.stale.value).toBe(false);
    expect(state.inventory.value?.consumables[0]?.quantity).toBe(1);
  });
});
