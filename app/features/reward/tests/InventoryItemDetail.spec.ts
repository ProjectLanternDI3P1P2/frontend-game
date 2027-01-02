import { mount } from "@vue/test-utils";
import HeroInventoryStats from "../components/HeroInventoryStats.vue";
import { describe, expect, it } from "vitest";
import InventoryItemDetail from "../components/InventoryItemDetail.vue";
import type { InventoryItem } from "../types";

const sword: InventoryItem = {
  id: "sword",
  type: "SWORD",
  name: "Iron Sword",
  rarity: "Rare",
  state: "AVAILABLE",
  quantity: 1,
  isEquipped: false,
  isReserved: false,
  equippedSlots: [],
  compatibleSlots: [{ id: "right", name: "RIGHT_HAND" }],
};

const stubs = {
  UiButton: {
    props: ["disabled", "busy"],
    emits: ["click"],
    template:
      '<button :disabled="disabled || busy" @click="$emit(\'click\')"><slot/></button>',
  },
  UiSelect: { props: ["modelValue", "options"], template: "<select />" },
};

function mountRow(item: InventoryItem, props: Record<string, unknown> = {}) {
  return mount(InventoryItemDetail, {
    props: {
      item,
      isConsumable: false,
      allItems: [item],
      busy: false,
      locked: false,
      ...props,
    },
    global: { stubs },
  });
}

const button = (wrapper: ReturnType<typeof mountRow>, label: string) =>
  wrapper.findAll("button").find((candidate) => candidate.text() === label);

describe("InventoryItemDetail", () => {
  it("separates set tiers from item bonuses and previews switching sets", () => {
    const pieces = (code: string) =>
      ["blade", "coat", "ring", "eye"].map((part) => ({
        code: code + part,
        name: part,
      }));
    const blood = {
      code: "blood",
      name: "Bloodbound",
      pieces: pieces("blood"),
      bonuses: [{ stat: "LIFE_STEAL", type: "FLAT", value: 4 }],
      power: { name: "Crimson harvest", description: "On a kill" },
    };
    const hawk = {
      code: "hawk",
      name: "Hawkeye",
      pieces: pieces("hawk"),
      bonuses: [{ stat: "CRIT_CHANCE", type: "FLAT", value: 5 }],
      power: { name: "Perfect mark", description: "Every third critical hit" },
    };
    const item = {
      ...sword,
      stats: [],
      catalogueCode: "hawkblade",
      equipmentSet: hawk,
    };
    function worn(code: string, set: typeof blood) {
      return {
        ...item,
        id: code,
        isEquipped: true,
        catalogueCode: code,
        equipmentSet: set,
        equippedSlots: code === "bloodblade" ? sword.compatibleSlots : [],
      };
    }
    const wrapper = mountRow(item, {
      allItems: [
        item,
        worn("bloodblade", blood),
        worn("bloodcoat", blood),
        worn("bloodring", blood),
        worn("hawkeye", hawk),
      ],
    });
    const card = wrapper.get(".inventory-item--card");
    expect(card.text()).toContain("Owned");
    expect(card.text()).toContain("Equipped");
    expect(card.text()).toContain("Missing");
    expect(card.text()).toContain("Locked");
    expect(card.get(".equipment-bonus-changes").text()).toContain("No change");
    const reference = wrapper.get(".inventory-item-reference").text();
    expect(reference).toContain("Bloodbound 3 → 2");
    expect(reference).toContain("Lose Crimson harvest");
    expect(reference).toContain("Hawkeye 1 → 2");
    expect(reference).toContain("Gain Critical chance +5%");
  });

  it("only shows Sets for a worn piece, and returns to combat stats when the last one is gone", async () => {
    const item = {
      ...sword,
      catalogueCode: "blade",
      isEquipped: true,
      stats: [],
      equipmentSet: {
        code: "test",
        name: "Bastion",
        pieces: [{ code: "blade", name: "Sword" }],
        bonuses: [],
        power: { name: "Guard", description: "Block" },
      },
    };
    const hero = {
      level: 5,
      maximumHealth: 110,
      classCode: "warrior" as const,
      attributePower: { strength: 15, agility: 8, intelligence: 6, endurance: 12 },
    };
    const wrapper = mount(HeroInventoryStats, { props: { hero, equipped: [item] } });
    const tabs = () => wrapper.findAll('[role="tab"]');
    expect(tabs()).toHaveLength(3);
    await tabs()[2]!.trigger("click");
    expect(wrapper.text()).toContain("Bastion");
    await wrapper.setProps({ equipped: [] });
    expect(tabs()).toHaveLength(2);
    expect(tabs()[0]!.attributes("aria-selected")).toBe("true");
  });

  it("shows the item identity and rarity", () => {
    const wrapper = mountRow(sword);
    expect(wrapper.text()).toContain("Iron Sword");
    expect(wrapper.text()).toContain("Rare");
    expect(wrapper.get(".inventory-item").classes()).toContain("inventory-item--rare");
  });

  it("uses the same weapon details and separate scaling ranks on both cards", () => {
    const right = { id: "right", name: "RIGHT_HAND" };
    const equipped = {
      ...sword,
      id: "worn",
      name: "Watch sword",
      isEquipped: true,
      equippedSlots: [right],
      stats: [{ stat: "ACCURACY", type: "FLAT", value: 5 }],
      baseDamage: 15,
      scaling: { strength: 100, agility: 25, intelligence: 0, magical: false },
      power: {
        name: "Measured blow",
        description: "Extra damage.",
        operation: "AttackDamage",
        amount: 12,
      },
    };
    const candidate = {
      ...sword,
      stats: [],
      baseDamage: 16,
      scaling: { ...equipped.scaling, agility: 0 },
    };
    const wrapper = mountRow(candidate, {
      allItems: [candidate, equipped],
      hero: {
        classCode: "warrior",
        maximumHealth: 99,
        attributePower: { strength: 44, agility: 12, intelligence: 4, endurance: 22 },
      },
    });

    expect(wrapper.findAll(".equipment-properties")).toHaveLength(2);
    const current = wrapper.get(".inventory-item-reference__item");
    expect(current.get(".weapon__damage").text()).toContain("15 physical damage");
    expect(current.findAll(".weapon__ranks li").map((rank) => rank.text())).toEqual([
      "Strength A",
      "Agility D",
    ]);
    expect(current.get(".inventory-power strong").text()).toBe("Measured blow");
    expect(current.get(".inventory-power p").text()).toBe("Extra damage.");
    expect(wrapper.get(".equipment-bonus-changes__loss").text()).toBe("Accuracy −5%");
    expect(wrapper.get('[aria-label="After equipping"]').text()).toContain("5% → 0%");
    expect(wrapper.text()).not.toContain("\u00b7");
  });

  it("emits equip with the proposed slot", async () => {
    const wrapper = mountRow(sword);
    await button(wrapper, "Equip")!.trigger("click");
    expect(wrapper.emitted("equip")).toEqual([["right"]]);
  });

  it.each(["TWO_HANDED_SWORD", "BOW", "SPEAR", "HALBERD"])(
    "compares %s with both hands and counts a displaced item once",
    (type) => {
      const right = { id: "right", name: "RIGHT_HAND" };
      const left = { id: "left", name: "LEFT_HAND" };
      const inspected = {
        ...sword,
        type,
        compatibleSlots: [right, left],
        stats: [{ stat: "ATTACK", type: "FLAT", value: 8 }],
      };
      const equipped = {
        ...inspected,
        id: "old",
        name: "Steel Greatsword",
        isEquipped: true,
        equippedSlots: [right, left],
        stats: [{ stat: "ATTACK", type: "FLAT", value: 6 }],
      };
      const wrapper = mountRow(inspected, {
        allItems: [inspected, equipped],
      });

      expect(wrapper.find("select").exists()).toBe(false);
      const reference = wrapper.get('[aria-label="Currently equipped"]');
      expect(reference.findAll(".inventory-item-reference__item")).toHaveLength(1);
      expect(reference.text()).toContain("Right hand + Left hand");
      expect(wrapper.get(".equipment-bonus-changes__gain").text()).toBe("Attack +2");
    },
  );

  it("identifies a free slot in the comparison", () => {
    const inspected = { ...sword, stats: [{ stat: "ATTACK", type: "FLAT", value: 4 }] };
    const wrapper = mountRow(inspected);

    expect(wrapper.get(".inventory-item-reference__empty").text()).toBe(
      "Right hand is empty.",
    );
    expect(wrapper.get(".equipment-bonus-changes__gain").text()).toBe("Attack +4");
  });

  it("asks for confirmation before removing", async () => {
    const wrapper = mountRow(sword);
    await button(wrapper, "Remove")!.trigger("click");
    expect(wrapper.emitted("remove")).toBeUndefined();
    await button(wrapper, "Confirm removal")!.trigger("click");
    expect(wrapper.emitted("remove")).toHaveLength(1);
  });

  it("offers only unequip for an equipped item", () => {
    const wrapper = mountRow({
      ...sword,
      isEquipped: true,
      equippedSlots: [{ id: "right", name: "RIGHT_HAND" }],
    });
    expect(button(wrapper, "Unequip")).toBeDefined();
    expect(button(wrapper, "Equip")).toBeUndefined();
  });

  it("shows a compact equipped card with a description disclosure", async () => {
    const wrapper = mountRow({
      ...sword,
      description: "A two-edged iron blade.",
      levelRequired: 5,
      isEquipped: true,
      equippedSlots: [{ id: "right", name: "RIGHT_HAND" }],
    });
    expect(wrapper.find('[aria-label="Currently equipped"]').exists()).toBe(false);
    expect(wrapper.get(".inventory-item__requirement").text()).toBe("Level 5 required");
    expect(button(wrapper, "Unequip")).toBeDefined();

    const info = wrapper.get('button[aria-label="Item description"]');
    const description = wrapper.get(".inventory-item__description");
    expect(description.attributes("id")).toBe(info.attributes("aria-controls"));
    expect(description.attributes("hidden")).toBeDefined();
    await info.trigger("click");
    expect(info.attributes("aria-expanded")).toBe("true");
    expect(description.attributes("hidden")).toBeUndefined();
    await info.trigger("click");
    expect(info.attributes("aria-expanded")).toBe("false");
    expect(description.attributes("hidden")).toBeDefined();

    await wrapper.get('button[aria-label="Close item details"]').trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("offers no action on a reserved item", () => {
    const wrapper = mountRow({ ...sword, isReserved: true });
    expect(wrapper.find(".inventory-item__actions").exists()).toBe(false);
    expect(wrapper.text()).toContain("Locked by a trade or a sale");
  });

  it("shows the item sheet: description, level required and effects", () => {
    const wrapper = mountRow(
      {
        ...sword,
        type: "POTION",
        name: "Health potion",
        description: "A bitter red draught.",
        levelRequired: 5,
        effects: [
          { effect: "RESTORE_HP", valueType: "PERCENT", value: 25, durationTurns: 0 },
          { effect: "BUFF_ATTACK", valueType: "PERCENT", value: 20, durationTurns: 3 },
        ],
      },
      { isConsumable: true },
    );
    expect(wrapper.text()).toContain("A bitter red draught.");
    expect(wrapper.text()).toContain("Level 5 required");
    expect(wrapper.get('[aria-label="Effects of Health potion"]').text()).toContain(
      "Restores 25% HP",
    );
    expect(wrapper.text()).toContain("+20% attack for 3 turns");
  });

  it("shows nothing of a sheet Reward does not send, nor a level 1 requirement", () => {
    const absent = mountRow(sword);
    expect(absent.find(".inventory-item__description").exists()).toBe(false);
    expect(absent.text()).not.toContain("required");
    expect(absent.find('[aria-label="Effects of Iron Sword"]').exists()).toBe(false);
    expect(absent.find(".inventory-item__blocked").exists()).toBe(false);
    expect(mountRow({ ...sword, levelRequired: 1 }).text()).not.toContain("required");
  });

  it("offers remove but not use on a consumable outside a run", () => {
    const wrapper = mountRow({ ...sword, quantity: 2 }, { isConsumable: true });
    expect(button(wrapper, "Use")).toBeUndefined();
    expect(button(wrapper, "Remove")).toBeDefined();
  });

  it("offers to drink a potion during a run, and says a vial needs a fight", async () => {
    const giving = (effect: string) => ({
      ...sword,
      effects: [{ effect, valueType: "FLAT", value: 25, durationTurns: 0 }],
    });
    const potion = mountRow(giving("RESTORE_HP"), { isConsumable: true, inRun: true });
    await button(potion, "Drink")!.trigger("click");
    expect(potion.emitted("drink")).toHaveLength(1);
    expect(potion.text()).not.toContain("Only works in a fight.");

    const vial = mountRow(giving("BUFF_ATTACK"), { isConsumable: true, inRun: true });
    expect(button(vial, "Drink")).toBeUndefined();
    expect(vial.text()).toContain("Only works in a fight.");

    const outside = mountRow(giving("BUFF_ATTACK"), { isConsumable: true });
    expect(outside.text()).not.toContain("Only works in a fight.");
    expect(mountRow(sword, { inRun: true }).text()).not.toContain("Only works");
  });

  it("writes why this hero cannot equip the item, and offers no equip", () => {
    const wrapper = mountRow({ ...sword, equipBlockReason: "Requires level 5" });
    expect(wrapper.get(".inventory-item__blocked").text()).toBe("Requires level 5");
    expect(wrapper.get(".inventory-item").classes()).toContain(
      "inventory-item--blocked",
    );
    expect(button(wrapper, "Equip")).toBeUndefined();
    expect(button(wrapper, "Remove")).toBeDefined();
  });

  it("writes only the reason when the item is blocked by its level", () => {
    const wrapper = mountRow({
      ...sword,
      levelRequired: 5,
      equipBlockReason: "Requires level 5",
    });
    expect(wrapper.text()).toContain("Requires level 5");
    expect(wrapper.text()).not.toContain("Level 5 required");
  });

  it("keeps the level line when the item is blocked for another reason", () => {
    const wrapper = mountRow({
      ...sword,
      levelRequired: 5,
      equipBlockReason: "Not for your class",
    });
    expect(wrapper.text()).toContain("Not for your class");
    expect(wrapper.text()).toContain("Level 5 required");
  });

  it("disables its actions while another item is being updated", () => {
    const wrapper = mountRow(sword, { locked: true });
    expect(button(wrapper, "Equip")!.attributes("disabled")).toBeDefined();
  });
});
