import { describe, expect, it } from "vitest";
import {
  availableActions,
  CAPACITY_ERROR_CODE,
  defaultSlot,
  describeActionError,
  describeClaimError,
  describeLoadError,
  drinkBlockReason,
  effectLabel,
  flaskCharges,
  itemStateLabel,
  rarityTone,
  slotLabel,
  statLabel,
} from "../inventoryRules";
import { FeedbackTone, InventoryAction, type InventoryItem } from "../types";
import { ItemRarity } from "~/shared/ui/ui.types";
import { GatewayError } from "~/shared/utils/gateway";

const RIGHT = { id: "right", name: "RIGHT_HAND" };
const JEWEL_1 = { id: "j1", name: "JEWELRY_1" };
const JEWEL_2 = { id: "j2", name: "JEWELRY_2" };

const item = (overrides: Partial<InventoryItem> = {}): InventoryItem => ({
  id: "item",
  type: "SWORD",
  name: "Sword",
  rarity: "Common",
  state: "AVAILABLE",
  quantity: 1,
  isEquipped: false,
  isReserved: false,
  equippedSlots: [],
  compatibleSlots: [RIGHT],
  ...overrides,
});

const problem = (status: number, code?: string) =>
  new GatewayError(status, {
    code: "REQUEST_REJECTED",
    message: "Refused by Reward.",
    details: code ? { code } : {},
  });

describe("rarityTone", () => {
  it("maps known rarities case-insensitively", () => {
    expect(rarityTone("Rare")).toBe(ItemRarity.RARE);
    expect(rarityTone(" EPIC ")).toBe(ItemRarity.LEGENDARY);
    expect(rarityTone("mythic")).toBe(ItemRarity.MYTHIC);
  });

  it("falls back to common for an unknown rarity", () => {
    expect(rarityTone("cursed")).toBe(ItemRarity.COMMON);
  });
});

describe("itemStateLabel and slotLabel", () => {
  it("prefers the reserved flag over equipped", () => {
    expect(itemStateLabel(item({ isReserved: true, isEquipped: true }))).toBe(
      "Reserved",
    );
    expect(itemStateLabel(item({ isEquipped: true }))).toBe("Equipped");
    expect(itemStateLabel(item())).toBe("In bag");
  });

  it("humanises slot codes", () => {
    expect(slotLabel("RIGHT_HAND")).toBe("Right hand");
    expect(slotLabel("JEWELRY_2")).toBe("Jewelry 2");
  });
});

describe("availableActions", () => {
  it("offers nothing on a reserved item (US-INV-05/06/08)", () => {
    expect(availableActions(item({ isReserved: true }), false)).toEqual([]);
    expect(availableActions(item({ isReserved: true }), true)).toEqual([]);
  });

  it("offers equip and remove on a free equippable item", () => {
    expect(availableActions(item(), false)).toEqual([
      InventoryAction.EQUIP,
      InventoryAction.REMOVE,
    ]);
  });

  it("offers only unequip on an equipped item (US-INV-07)", () => {
    expect(availableActions(item({ isEquipped: true }), false)).toEqual([
      InventoryAction.UNEQUIP,
    ]);
  });

  it("does not offer equip when no slot is compatible", () => {
    expect(availableActions(item({ compatibleSlots: [] }), false)).toEqual([
      InventoryAction.REMOVE,
    ]);
  });

  it("never offers use outside a run: the HP are only kept in a run", () => {
    expect(availableActions(item({ quantity: 2 }), true)).toEqual([
      InventoryAction.REMOVE,
    ]);
  });

  it("offers to drink, during a run, what works out of a fight", () => {
    const giving = (...effects: string[]) =>
      item({
        effects: effects.map((effect) => ({
          effect,
          valueType: "FLAT",
          value: 25,
          durationTurns: 0,
        })),
      });
    const drinkable = [InventoryAction.DRINK, InventoryAction.REMOVE];

    expect(availableActions(giving("RESTORE_HP"), true, true)).toEqual(drinkable);
    expect(availableActions(giving("REGEN_HP", "RESTORE_MANA"), true, true)).toEqual(
      drinkable,
    );
    for (const other of [giving("BUFF_ATTACK"), giving("REGEN_HP"), item()])
      expect(availableActions(other, true, true)).toEqual([InventoryAction.REMOVE]);
    expect(availableActions(giving("RESTORE_HP"), true)).toEqual([
      InventoryAction.REMOVE,
    ]);
    expect(
      availableActions({ ...giving("RESTORE_HP"), isReserved: true }, true, true),
    ).toEqual([]);
  });

  it("blocks a potion whose gauges are already full, as Dungeon refuses it", () => {
    const giving = (...effects: string[]) =>
      item({
        effects: effects.map((effect) => ({
          effect,
          valueType: "FLAT",
          value: 25,
          durationTurns: 0,
        })),
      });
    const gauges = (hp: number, mana: number) => ({
      hp,
      maxHp: 100,
      mana,
      maxMana: 50,
    });

    expect(drinkBlockReason(giving("RESTORE_HP"), gauges(100, 10))).toBe(
      "HP already full",
    );
    expect(drinkBlockReason(giving("RESTORE_MANA"), gauges(10, 50))).toBe(
      "Mana already full",
    );
    expect(
      drinkBlockReason(giving("RESTORE_HP", "RESTORE_MANA"), gauges(100, 50)),
    ).toBe("HP and mana already full");
    expect(drinkBlockReason(giving("RESTORE_HP"), gauges(99, 50))).toBeNull();
    // One useful effect is enough: Dungeon applies that one.
    expect(
      drinkBlockReason(giving("RESTORE_HP", "RESTORE_MANA"), gauges(100, 49)),
    ).toBeNull();
    expect(drinkBlockReason(giving("BUFF_ATTACK"), gauges(100, 50))).toBeNull();
  });

  it("blocks an empty flask, which stays in the bag until the next entry", () => {
    const flask = item({
      name: "Life Flask",
      quantity: 0,
      effects: [
        { effect: "RESTORE_HP", valueType: "PERCENT", value: 40, durationTurns: 0 },
      ],
    });
    const hurt = { hp: 10, maxHp: 100, mana: 0, maxMana: 50 };

    expect(drinkBlockReason(flask, hurt)).toBe("Empty");
    // Before the gauges are known, an empty flask is still empty; nothing else is blocked.
    expect(drinkBlockReason(flask, null)).toBe("Empty");
    expect(drinkBlockReason({ ...flask, quantity: 2 }, null)).toBeNull();
  });

  it("counts the charges of a flask from the class of the hero", () => {
    const life = { name: "Life Flask" };
    const moonlight = { name: "Moonlight Flask" };

    expect(flaskCharges(life, "MAGE")).toBe(3);
    expect(flaskCharges(moonlight, "mage")).toBe(2);
    expect(flaskCharges(life, "warrior")).toBe(4);
    expect(flaskCharges(moonlight, "warrior")).toBeNull();
    expect(flaskCharges(life, null)).toBeNull();
    expect(flaskCharges({ name: "Health potion" }, "mage")).toBeNull();
  });

  it("does not offer equip on an item this hero cannot equip", () => {
    expect(
      availableActions(
        item({ compatibleSlots: [RIGHT], equipBlockReason: "Requires level 5" }),
        false,
      ),
    ).toEqual([InventoryAction.REMOVE]);
    expect(
      availableActions(
        item({ compatibleSlots: [RIGHT], equipBlockReason: null }),
        false,
      ),
    ).toEqual([InventoryAction.EQUIP, InventoryAction.REMOVE]);
  });
});

describe("defaultSlot", () => {
  it("proposes a free slot first so a second ring does not replace the first", () => {
    const ring = item({ id: "ring", compatibleSlots: [JEWEL_1, JEWEL_2] });
    const worn = item({ id: "worn", isEquipped: true, equippedSlots: [JEWEL_1] });
    expect(defaultSlot(ring, [ring, worn])).toEqual(JEWEL_2);
  });

  it("falls back to the first slot when every slot is taken", () => {
    const sword = item({ id: "new" });
    const worn = item({ id: "worn", isEquipped: true, equippedSlots: [RIGHT] });
    expect(defaultSlot(sword, [sword, worn])).toEqual(RIGHT);
  });

  it("returns null for an item that cannot be equipped", () => {
    expect(defaultSlot(item({ compatibleSlots: undefined }), [])).toBeNull();
  });
});

describe("describeActionError", () => {
  it("explains a full inventory from its machine-readable code", () => {
    const feedback = describeActionError(problem(409, CAPACITY_ERROR_CODE));
    expect(feedback.tone).toBe(FeedbackTone.DANGER);
    expect(feedback.message).toContain("inventory is full");
  });

  it("shows the business reason returned by Reward for other refusals", () => {
    expect(describeActionError(problem(409)).message).toBe("Refused by Reward.");
  });

  it("never reports an uncertain outcome as a failure (ADR-FE-008)", () => {
    for (const status of [0, 408, 503]) {
      const feedback = describeActionError(problem(status));
      expect(feedback.tone).toBe(FeedbackTone.WARNING);
      expect(feedback.message).toContain("could not confirm");
    }
  });

  it("handles a vanished item and a forbidden hero", () => {
    expect(describeActionError(problem(404)).message).toContain("no longer");
    expect(describeActionError(problem(403)).message).toContain("cannot manage");
  });

  it("has a generic message for non-gateway errors", () => {
    expect(describeActionError(new Error("boom")).tone).toBe(FeedbackTone.DANGER);
  });
});

describe("describeLoadError", () => {
  it("does not leak details on an access refusal (US-INV-01)", () => {
    expect(describeLoadError(problem(403))).toBe(
      "You are not allowed to see this inventory.",
    );
    expect(describeLoadError(problem(503))).toContain("not reachable");
    expect(describeLoadError("??")).toBe("The inventory could not be loaded.");
  });
});

describe("statLabel", () => {
  it("names combat stats and signs their value", () => {
    expect(statLabel({ stat: "ATTACK", value: 6, type: "FLAT" })).toBe("Attack +6");
    expect(statLabel({ stat: "SPEED", value: -1, type: "FLAT" })).toBe("Speed −1");
    expect(statLabel({ stat: "MAX_HP", value: 10, type: "PERCENT" })).toBe("HP +10%");
    expect(statLabel({ stat: "FIRE_RESIST", value: 2, type: "FLAT" })).toBe(
      "Fire resist +2",
    );
  });
});

describe("effectLabel", () => {
  const effect = (
    code: string,
    value: number,
    durationTurns = 0,
    valueType = "PERCENT",
  ) => effectLabel({ effect: code, valueType, value, durationTurns });

  it("says what a consumable gives, and for how long", () => {
    expect(effect("RESTORE_HP", 25)).toBe("Restores 25% HP");
    expect(effect("RESTORE_MANA", 30, 0, "FLAT")).toBe("Restores 30 MP");
    expect(effect("REGEN_HP", 10, 3)).toBe("+10% HP per turn for 3 turns");
    expect(effect("BUFF_ATTACK", 20, 3)).toBe("+20% attack for 3 turns");
    expect(effect("BUFF_DEFENSE", 15, 1)).toBe("+15% defense for 1 turn");
  });

  it("says nothing of an effect it does not know", () => {
    expect(effect("TELEPORT", 1)).toBeNull();
  });
});

describe("describeClaimError", () => {
  it("explains a full bag and an uncertain outcome", () => {
    expect(describeClaimError(problem(409))).toBe("Refused by Reward.");
    expect(
      describeClaimError(
        new GatewayError(409, {
          code: "INVENTORY_CAPACITY_INSUFFICIENT",
          message: "Full.",
        }),
      ),
    ).toContain("inventory is full");
    expect(
      describeClaimError(new GatewayError(503, { code: "DOWN", message: "Down." })),
    ).toContain("never given twice");
  });
});
