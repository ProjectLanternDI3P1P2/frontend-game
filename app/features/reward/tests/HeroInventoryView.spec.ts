import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GatewayError } from "~/shared/utils/gateway";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import HeroInventoryView from "../components/HeroInventoryView.vue";
import {
  FeedbackTone,
  type DrinkPotion,
  type HeroInventory,
  type InventoryItem,
} from "../types";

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
const giving = (effect: string) => [
  { effect, valueType: "FLAT", value: 15, durationTurns: 0 },
];
const potion = item({
  id: "potion",
  type: "POTION",
  name: "Mana potion",
  quantity: 2,
  effects: giving("RESTORE_MANA"),
});

const vial = item({
  id: "vial",
  type: "VIAL",
  name: "Strength vial",
  effects: giving("BUFF_ATTACK"),
});

const inventory: HeroInventory = {
  heroId: "hero",
  items: [worn, spare],
  consumables: [potion, vial],
  capacity: { items: { used: 2, limit: 5 }, potions: { used: 2, limit: 3 } },
};

const api = {
  getInventory: vi.fn(),
  equipItem: vi.fn(),
  unequipItem: vi.fn(),
};

async function mountView(
  run: {
    drink?: DrinkPotion;
    unconfirmedDrinks?: InventoryItem[];
    hero?: { name: string; classCode: "mage" };
  } = {},
) {
  const view = mount(HeroInventoryView, {
    props: { heroId: "hero", ...run },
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
    ]);
    // Reward counts what is worn with the items, and the vials with the potions.
    expect(bag!.findAll("li")).toHaveLength(5);
    expect(potions!.findAll("button").map((slot) => slot.attributes("title"))).toEqual([
      "Mana potion",
      "Strength vial",
    ]);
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

  it("compares both jewelry slots before equipping a ring", async () => {
    const first = { id: "jewel-one", name: "JEWELRY_1" };
    const second = { id: "jewel-two", name: "JEWELRY_2" };
    const blueRing = item({
      id: "blue",
      type: "RING",
      name: "Blue Ring",
      isEquipped: true,
      equippedSlots: [first],
      stats: [{ stat: "ATTACK", type: "FLAT", value: 4 }],
    });
    const redRing = item({
      id: "red",
      type: "RING",
      name: "Red Ring",
      isEquipped: true,
      equippedSlots: [second],
      stats: [
        { stat: "ATTACK", type: "FLAT", value: 8 },
        { stat: "DEFENSE", type: "PERCENT", value: 10 },
      ],
    });
    const greenRing = item({
      id: "green",
      type: "RING",
      name: "Green Ring",
      description: "A green stone set in silver.",
      compatibleSlots: [second, first],
      stats: [{ stat: "ATTACK", type: "FLAT", value: 6 }],
    });
    const amberRing = { ...greenRing, id: "amber", name: "Amber Ring" };
    api.getInventory.mockResolvedValue({
      ...inventory,
      items: [blueRing, redRing, greenRing, amberRing],
    });
    const view = await mountView();
    const bagItem = view.get('button[title="Green Ring"]');
    await bagItem.trigger("click");
    await bagItem.trigger("dblclick");
    expect(api.equipItem).not.toHaveBeenCalled();
    const bag = view.get('[aria-label="Inventory bags"]');
    expect(bag.isVisible()).toBe(true);
    await bagItem.trigger("click");
    expect(view.find('[aria-label="Item details"]').exists()).toBe(false);
    expect(bagItem.attributes("aria-pressed")).toBe("false");
    await bagItem.trigger("click");
    expect(view.find('.inventory-item[aria-label="Green Ring"]').exists()).toBe(true);
    await bag.get('button[title="Amber Ring"]').trigger("click");
    expect(view.find('.inventory-item[aria-label="Amber Ring"]').exists()).toBe(true);
    expect(view.find('.inventory-item[aria-label="Green Ring"]').exists()).toBe(false);
    expect(bag.isVisible()).toBe(true);
    await bagItem.trigger("click");
    const reference = view.get('[aria-label="Currently equipped"]');
    const [jewelryOne, jewelryTwo] = reference.findAll("section");
    expect(jewelryOne!.attributes("aria-label")).toBe("Jewelry 1");
    expect(jewelryOne!.text()).toContain("Blue Ring");
    expect(jewelryOne!.get(".equipment-bonus-changes__gain").text()).toBe("Attack +2");
    expect(jewelryTwo!.attributes("aria-label")).toBe("Jewelry 2");
    expect(jewelryTwo!.text()).toContain("Red Ring");
    expect(
      jewelryTwo!.findAll(".equipment-bonus-changes__loss").map((row) => row.text()),
    ).toEqual(["Attack −2", "Defense −10%"]);
    expect(view.find(".inventory-item__comparison").exists()).toBe(false);

    const info = view.get('button[aria-label="Item description"]');
    await info.trigger("click");
    expect(info.attributes("aria-expanded")).toBe("true");
    await reference.trigger("click");
    expect(info.attributes("aria-expanded")).toBe("false");
    expect(bagItem.attributes("aria-pressed")).toBe("true");
    expect(reference.text()).toContain("Blue Ring");

    const clickEquip = () =>
      view
        .findAll("button")
        .find((button) => button.text() === "Equip")!
        .trigger("click");
    expect(view.find("select").exists()).toBe(false);
    await clickEquip();
    const picker = view.get('[role="dialog"]');
    expect(picker.text()).toContain("Click a jewelry slot to equip this item.");
    expect(api.equipItem).not.toHaveBeenCalled();
    await picker.trigger("keydown", { key: "Escape" });
    expect(view.find('[role="dialog"]').exists()).toBe(false);
    expect(api.equipItem).not.toHaveBeenCalled();

    await clickEquip();
    await view
      .get('button[aria-label="Equip in Jewelry 2: Red Ring"]')
      .trigger("click");
    expect(api.equipItem).toHaveBeenCalledExactlyOnceWith("hero", "green", second.id);
    expect(view.find('[role="dialog"]').exists()).toBe(false);
    await flushPromises();

    await view.get('button[title="Red Ring"]').trigger("click");
    expect(view.find('[aria-label="Currently equipped"]').exists()).toBe(false);
    const details = view.get('[aria-label="Red Ring"].inventory-item');
    expect(
      details
        .get(".inventory-item__actions")
        .findAll("button")
        .map((button) => button.text()),
    ).toEqual(["Unequip"]);
  });

  it("does not use a potion outside a run, even on a double click", async () => {
    const view = await mountView();
    await view.get('button[title="Mana potion"]').trigger("dblclick");
    await flushPromises();

    expect(api.equipItem).not.toHaveBeenCalled();
    expect(api.unequipItem).not.toHaveBeenCalled();
    expect(view.find(".hero-effect").exists()).toBe(false);
    expect(view.findAll("button").map((button) => button.text())).not.toContain(
      "Drink",
    );
    expect(view.text()).not.toContain("Your next fight uses this equipment.");
  });

  describe("during a run", () => {
    const message = "Mana potion: +15 MP.";
    const drink = vi.fn<DrinkPotion>();
    beforeEach(() => {
      drink.mockResolvedValue({ tone: FeedbackTone.SUCCESS, message });
    });
    const find = (view: Awaited<ReturnType<typeof mountView>>, label: string) =>
      view.findAll("button").find((button) => button.text() === label);

    it("drinks from the detail or on a double click, then reads the bag again", async () => {
      const view = await mountView({ drink });
      await view.get('button[title="Mana potion"]').trigger("click");
      await find(view, "Drink")!.trigger("click");
      await flushPromises();

      expect(drink).toHaveBeenCalledExactlyOnceWith(potion);
      expect(view.get(".hero-inventory__feedback").text()).toBe(message);
      expect(api.getInventory).toHaveBeenCalledTimes(2);

      await view.get('button[title="Mana potion"]').trigger("dblclick");
      await flushPromises();
      expect(drink).toHaveBeenCalledTimes(2);
    });

    it("keeps an empty flask in the bag, shows its 0 of its charges and does not drink it", async () => {
      const flask = item({
        id: "flask",
        type: "POTION",
        name: "Life Flask",
        quantity: 0,
        effects: giving("RESTORE_HP"),
      });
      api.getInventory.mockResolvedValue({ ...inventory, consumables: [flask] });
      const view = await mountView({
        drink,
        hero: { name: "Ayla", classCode: "mage" },
      });
      const slot = view.get('button[title="Life Flask: Empty"]');

      expect(slot.text()).toBe("0/3");
      await slot.trigger("dblclick");
      await slot.trigger("click");
      expect(view.get(".inventory-item__blocked").text()).toBe("Empty");
      expect(find(view, "Drink")!.attributes("disabled")).toBeDefined();
      expect(drink).not.toHaveBeenCalled();
    });

    it("does not drink a vial, and says when it works", async () => {
      const view = await mountView({ drink });
      const vialSlot = view.get('button[title="Strength vial"]');
      await vialSlot.trigger("click");
      await vialSlot.trigger("dblclick");
      await flushPromises();

      expect(drink).not.toHaveBeenCalled();
      expect(find(view, "Drink")).toBeUndefined();
      expect(view.text()).toContain("Only works in a fight.");
    });

    it("leads nowhere out of the dungeon, and says what the next fight uses", async () => {
      const view = await mountView({ drink });

      expect(view.find("h1").exists()).toBe(false);
      expect(view.text()).toContain("Your next fight uses this equipment.");
    });

    it("shows a hero without a bag as an empty one", async () => {
      api.getInventory.mockRejectedValue(
        new GatewayError(404, { code: "INVENTORY_NOT_CREATED", message: "No bag." }),
      );
      const view = await mountView({ drink });

      expect(view.text()).toContain("This bag is empty.");
      expect(view.text()).not.toContain("Your next fight uses this equipment.");
    });

    it("lets the player try again a potion that left the bag without a known outcome", async () => {
      const last = item({ id: "last", type: "POTION", name: "Health potion" });
      const view = await mountView({ drink, unconfirmedDrinks: [last, potion] });

      // The mana potion still has its square: it is tried again from there.
      expect(view.findAll(".ui-notice")).toHaveLength(1);
      expect(view.get(".ui-notice").text()).toContain(
        "Health potion may have been drunk",
      );
      await find(view, "Try again")!.trigger("click");
      await flushPromises();
      expect(drink).toHaveBeenCalledExactlyOnceWith(last);
    });
  });

  it("crosses out in the bag an item this hero cannot equip, and says why", async () => {
    api.getInventory.mockResolvedValue({
      ...inventory,
      items: [worn, { ...spare, equipBlockReason: "Not for your class" }],
    });
    const view = await mountView();
    const blocked = view.get('button[title="Gold Sword: Not for your class"]');
    await blocked.trigger("dblclick");
    await flushPromises();

    expect(blocked.classes()).toContain("item-slot--blocked");
    expect(blocked.attributes("aria-label")).toContain("Not for your class");
    expect(api.equipItem).not.toHaveBeenCalled();
  });

  it("equips in the compatible slot after the player uses Equip", async () => {
    const view = await mountView();
    const sword = view.get('button[title="Gold Sword"]');
    await sword.trigger("dblclick");
    expect(api.equipItem).not.toHaveBeenCalled();
    await sword.trigger("click");
    await view
      .findAll("button")
      .find((button) => button.text() === "Equip")!
      .trigger("click");
    await flushPromises();

    expect(api.equipItem).toHaveBeenCalledWith("hero", "spare", "right");
    expect(view.find(".hero-effect").exists()).toBe(true);
  });
});
