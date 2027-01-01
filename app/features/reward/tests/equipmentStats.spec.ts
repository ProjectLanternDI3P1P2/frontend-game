import { describe, expect, it } from "vitest";
import { equippedStats, compareGear, maximums, scalingLabel } from "../equipmentStats";
import { equipmentComparison } from "../inventoryRules";
import type { InventoryItem } from "../types";

const right = { id: "r", name: "RIGHT_HAND" },
  left = { id: "l", name: "LEFT_HAND" };
const hero = {
  classCode: "mage" as const,
  speed: 9,
  attack: 20,
  maximumHealth: 120,
  maximumMana: 20,
  attributePower: { strength: 8, agility: 12, intelligence: 20, endurance: 12 },
};
function gear(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "w",
    type: "SWORD",
    name: "Sword",
    isEquipped: true,
    isReserved: false,
    state: "EQUIPPED",
    rarity: "Rare",
    quantity: 1,
    baseDamage: 10,
    equippedSlots: [right],
    scaling: { strength: 100, agility: 25, intelligence: 0, magical: false },
    ...overrides,
  };
}
function flat(stat: string, value: number) {
  return { stat, type: "FLAT", value };
}

describe("equipped combat stats", () => {
  it("uses the attack type once and keeps sword damage out of spells", () => {
    const sword = gear();
    expect(scalingLabel(sword.scaling!)).toBe("Strength A · Agility D");
    const physical = equippedStats(hero, [sword]);
    expect(physical.attack?.total).toBe(21);
    expect(physical.spell).toBe(20);
    const wand = gear({
      type: "WAND",
      scaling: { strength: 0, agility: 0, intelligence: 100, magical: true },
      stats: [flat("MAGIC_POWER", 2), flat("ATTACK", 10)],
    });
    const magical = equippedStats(hero, [wand]);
    expect(magical.attack?.total).toBe(32);
    expect(magical.spell).toBe(32);
  });
  it("matches the combat resource and probability caps", () => {
    const items = [
      gear({
        stats: [
          flat("MAX_HP", 18),
          flat("ENDURANCE", 2),
          { stat: "MAX_HP", type: "PERCENT", value: 10 },
          flat("INTELLIGENCE", 3),
          flat("MAX_MANA", 7),
          ...["CRIT_CHANCE", "CRIT_DAMAGE", "BLOCK_CHANCE", "BLOCK_POWER"].map((name) =>
            flat(name, 500),
          ),
        ],
      }),
    ];
    expect(maximums(hero, items)).toEqual({ maxHp: 165, maxMana: 36 });
    expect(equippedStats(hero, items)).toMatchObject({
      crit: 75,
      critDamage: 250,
      block: 65,
      blockPower: 75,
    });
  });
  it("includes the shield in a shortbow preview and removes it for the longbow", () => {
    const current = [
      gear(),
      gear({
        id: "s",
        type: "SHIELD",
        equippedSlots: [left],
        stats: [flat("DEFENSE", 4), flat("BLOCK_CHANCE", 15)],
      }),
    ];
    for (const twoHanded of [true, false]) {
      const bow = gear({
        id: "b",
        type: "BOW",
        visualKey: twoHanded ? "longbow" : "shortbow",
        twoHanded,
        isEquipped: false,
        equippedSlots: [],
        compatibleSlots: twoHanded ? [right, left] : [right],
        scaling: { strength: 0, agility: 100, intelligence: 0, magical: false },
      });
      const comparison = equipmentComparison(bow, right.id, current)!;
      expect(comparison.replaced).toHaveLength(twoHanded ? 2 : 1);
      const preview = compareGear(
        hero,
        current,
        bow,
        comparison.replaced,
        comparison.slots,
      );
      expect(preview).toContainEqual({ name: "Attack", from: 21, to: 22, unit: "" });
      expect(
        preview.some(
          (change) => change.name === "Block" && change.unit === "%" && change.to === 0,
        ),
      ).toBe(twoHanded);
    }
  });
});
