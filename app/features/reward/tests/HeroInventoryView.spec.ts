import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import HeroInventoryView from "../components/HeroInventoryView.vue";
import type { HeroInventory, InventoryItem } from "../types";
import { GatewayError } from "~/shared/utils/gateway";

vi.mock("../api/inventoryApi", () => ({ useInventoryApi: vi.fn() }));

const RIGHT = { id: "right", name: "RIGHT_HAND" };
const item = (overrides: Partial<InventoryItem>): InventoryItem => ({
  id: "item",
  type: "SWORD",
  name: "Item",
  rarity: "Common",
  state: "AVAILABLE",
  quantity: 1,
  isEquipped: false,
  isReserved: false,
  equippedSlots: [],
  compatibleSlots: [],
  ...overrides,
});
const worn = item({
  id: "worn",
  name: "Iron Sword",
  isEquipped: true,
  equippedSlots: [RIGHT],
});
const spare = item({ id: "spare", name: "Gold Sword", compatibleSlots: [RIGHT] });
const potion = item({ id: "potion", type: "POTION", name: "Mana potion", quantity: 2 });

const vial = item({ id: "vial", type: "VIAL", name: "Strength vial" });

const inventory: HeroInventory = {
  heroId: "hero",
  items: [worn, spare],
  consumables: [potion, vial],
  capacity: { items: { used: 3, limit: 5 }, potions: { used: 1, limit: 3 } },
};

const api = {
  getInventory: vi.fn(),
  equipItem: vi.fn(),
  unequipItem: vi.fn(),
  consumeItem: vi.fn(),
};

async function mountView() {
  const view = mount(HeroInventoryView, {
    props: { playerId: "me", heroId: "hero" },
    global: { stubs: { NuxtLink: true, HeroSprite: true } },
  });
  await flushPromises();
  return view;
}

describe("HeroInventoryView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getInventory.mockResolvedValue(inventory);
    vi.mocked(useInventoryApi).mockReturnValue(api as unknown as InventoryApi);
  });

  it("shows what is worn in its slot, and the rest in squares up to the capacity", async () => {
    const view = await mountView();

    const slots = view.get('[aria-label="Equipment slots"]');
    expect(slots.findAll("button")).toHaveLength(1);
    expect(slots.get("button").attributes("aria-label")).toContain("Iron Sword");
    const [bag, potions] = view.findAll(".hero-inventory__grid");
    expect(bag!.findAll("button").map((slot) => slot.attributes("title"))).toEqual([
      "Gold Sword",
      "Strength vial",
    ]);
    // Reward counts the vials and what is worn with the items.
    expect(bag!.findAll("li")).toHaveLength(5);
    expect(potions!.findAll("li")).toHaveLength(3);
  });

  it("details the picked item", async () => {
    const view = await mountView();
    expect(view.find(".inventory-item").exists()).toBe(false);

    await view.get('button[title="Mana potion"]').trigger("click");

    expect(view.get(".inventory-item").text()).toContain("Mana potion");
    expect(view.get('button[title="Mana potion"]').attributes("aria-pressed")).toBe(
      "true",
    );
  });

  it("uses a potion on a double click and shows its own effect on the hero", async () => {
    const view = await mountView();
    await view.get('button[title="Mana potion"]').trigger("dblclick");
    await flushPromises();

    expect(api.consumeItem).toHaveBeenCalledWith("hero", "potion", expect.any(String));
    expect(view.find(".hero-effect--mana").exists()).toBe(true);
  });

  it("shows no effect when Reward refuses", async () => {
    api.consumeItem.mockRejectedValue(
      new GatewayError(409, { code: "REQUEST_REJECTED", message: "Refused." }),
    );
    const view = await mountView();
    await view.get('button[title="Mana potion"]').trigger("dblclick");
    await flushPromises();

    expect(view.find(".hero-effect").exists()).toBe(false);
    expect(view.text()).toContain("Refused.");
  });

  it("equips on a double click, in the slot the item fits", async () => {
    const view = await mountView();
    await view.get('button[title="Gold Sword"]').trigger("dblclick");
    await flushPromises();

    expect(api.equipItem).toHaveBeenCalledWith("hero", "spare", "right");
    expect(view.find(".hero-effect--equip").exists()).toBe(true);
  });
});
