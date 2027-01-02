import { describe, expect, it } from "vitest";
import {
  equippedStats,
  compareGear,
  maximums,
  scalingRanks,
  secondaryBonuses,
} from "../equipmentStats";
import { compareSets, previewEquipment } from "../equipmentSets";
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
  it("accounts for capped physical passives in the preview without buffing spells", () => {
    const spear = gear({
      stats: [flat("DEFENSE", 60)],
      power: {
        name: "Oath",
        description: "",
        operation: "DefenseToAttack",
        amount: 25,
      },
    });
    const armor = gear({
      id: "a",
      equippedSlots: [],
      power: {
        name: "Titan",
        description: "",
        operation: "EnduranceToAttack",
        amount: 25,
      },
    });
    const stats = equippedStats(hero, [spear, armor]);
    expect(stats.attack?.total).toBe(21 + 12 + 3);
    expect(stats.spell).toBe(20);
    const bow = gear({
      scaling: { magical: true, intelligence: 100, strength: 0, agility: 0 },
    });
    expect(equippedStats(hero, [bow, armor]).attack?.total).toBe(30);
  });
  it("uses the attack type once and keeps sword damage out of spells", () => {
    const sword = gear();
    expect(scalingRanks(sword.scaling!)).toEqual([
      { name: "Strength", rank: "A", percent: 100 },
      { name: "Agility", rank: "D", percent: 25 },
    ]);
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
          (change) =>
            change.name === "Block chance" && change.unit === "%" && change.to === 0,
        ),
      ).toBe(twoHanded);
    }
  });

  it("distinguishes flat item modifiers from the effective sword to mace swap", () => {
    const aldric = {
      ...hero,
      classCode: "warrior" as const,
      attributePower: { strength: 44, agility: 12, intelligence: 4, endurance: 22 },
      maximumHealth: 291,
    };
    const sword = gear({
      baseDamage: 15,
      stats: [flat("ACCURACY", 5), flat("ATTACK", 5), flat("CRIT_CHANCE", 5)],
    });
    const shield = gear({
      id: "shield",
      equippedSlots: [left],
      stats: [
        flat("BLOCK_CHANCE", 24),
        flat("BLOCK_POWER", 12),
        flat("DEFENSE", 25),
        flat("CRIT_CHANCE", 6),
      ],
    });
    const mace = gear({
      id: "mace",
      baseDamage: 16,
      compatibleSlots: [right],
      equippedSlots: [],
      isEquipped: false,
      scaling: { strength: 100, agility: 0, intelligence: 0, magical: false },
      stats: [flat("ATTACK", 5), flat("DEFENSE", 5), flat("ENDURANCE", 5)],
    });
    const current = [sword, shield];
    const comparison = equipmentComparison(mace, right.id, current)!;
    expect(comparison.differences).toEqual([
      flat("DEFENSE", 5),
      flat("ENDURANCE", 5),
      flat("ACCURACY", -5),
      flat("CRIT_CHANCE", -5),
    ]);
    expect(
      compareGear(aldric, current, mace, comparison.replaced, comparison.slots),
    ).toEqual([
      { name: "Attack", from: 67, to: 65, unit: "" },
      { name: "Defense", from: 25, to: 30, unit: "" },
      { name: "Max HP", from: 291, to: 321, unit: "" },
      { name: "Critical chance", from: 21, to: 16, unit: "%" },
      { name: "Damage blocked", from: 54, to: 56, unit: "%" },
      { name: "Accuracy", from: 5, to: 0, unit: "%" },
    ]);
  });

  it("compares secondaries after caps and attribute thresholds including zeros", () => {
    const weapon = gear({ stats: [flat("LIFE_STEAL", 19), flat("MANA_REGEN", 3)] });
    const ring = gear({
      id: "ring",
      equippedSlots: [],
      stats: [
        flat("STRENGTH", 2),
        flat("INTELLIGENCE", 2),
        flat("LIFE_STEAL", 6),
        flat("MANA_REGEN", 2),
        flat("MAGIC_RESISTANCE", 5),
      ],
    });
    const changes = compareGear(
      hero,
      [weapon],
      ring,
      [],
      [{ id: "j1", name: "JEWELRY_1" }],
    );
    expect(changes).toContainEqual({ name: "Life steal", from: 19, to: 20, unit: "%" });
    expect(changes).toContainEqual({
      name: "Armor penetration",
      from: 0,
      to: 1,
      unit: "",
    });
    expect(changes).toContainEqual({
      name: "Magic resistance",
      from: 0,
      to: 5,
      unit: "",
    });
    expect(changes).toContainEqual({
      name: "Healing power",
      from: 10,
      to: 11,
      unit: "%",
    });
    expect(changes.some(({ name }) => name === "Mana per turn")).toBe(false);
    expect(secondaryBonuses(hero, [weapon, ring])).toContainEqual(
      flat("MANA_REGEN", 3),
    );
  });

  it("counts duplicate item stats twice but a shared passive only once", () => {
    const first = gear({
      stats: [flat("DEFENSE", 8)],
      power: {
        name: "Oath",
        description: "",
        catalogueCode: "oath",
        operation: "DefenseToAttack",
        amount: 25,
      },
    });
    const second = { ...first, id: "other", equippedSlots: [] };
    const stats = equippedStats(hero, [first, second]);
    expect(stats.defense.total).toBe(16);
    expect(stats.attack?.total).toBe(21 + 4);
  });
});

describe("equipment sets", () => {
  function piece(
    code: string,
    id = code,
    set = "bastion",
    stats = [flat("BLOCK_CHANCE", 5)],
  ) {
    return gear({
      id,
      catalogueCode: code,
      equipmentSet: {
        code: set,
        name: set,
        pieces: ["a", "b", "c", "d"].map((code) => ({ code, name: code })),
        bonuses: stats,
        power: { name: "Ward", description: "Guard" },
      },
    });
  }
  it("counts duplicate jewels once and still applies both individual bonuses before caps", () => {
    const a = piece("a"),
      copy = piece("a", "copy");
    a.stats = copy.stats = [flat("BLOCK_CHANCE", 31)];
    expect(equippedStats(hero, [a, copy]).block).toBe(62);
    expect(equippedStats(hero, [a, copy, piece("b")]).block).toBe(65);
    expect(
      equippedStats(hero, [a, copy, piece("b"), piece("c"), piece("d")]).block,
    ).toBe(65);
  });
  it("loses both tiers if a two-handed weapon replaces two distinct pieces", () => {
    const worn = [piece("a"), piece("b"), piece("c")];
    const bow = gear({ twoHanded: true, isEquipped: false });
    const slots = [right, left];
    const displaced = worn.slice(0, 2);
    const preview = previewEquipment(worn, bow, displaced, slots);
    expect(compareSets(worn, preview)).toMatchObject([
      { from: 3, to: 1, stats: true, power: true },
    ]);
    expect(compareGear(hero, worn, bow, displaced, slots)).toContainEqual({
      name: "Block chance",
      from: 5,
      to: 0,
      unit: "%",
    });
  });
  it("applies percentage mana after flat stats and keeps both active sets", () => {
    const astral = (code: string) =>
      piece(code, "astral-" + code, "astral", [
        { stat: "MAX_MANA", type: "PERCENT", value: 10 },
      ]);
    const a = astral("a");
    a.stats = [flat("MAX_MANA", 10)];
    const worn = [a, piece("b"), piece("c"), piece("d")];
    const preview = previewEquipment(
      worn,
      { ...astral("a"), id: "second-copy" },
      [],
      [],
    );
    expect(maximums(hero, preview).maxMana).toBe(30);
    const next = previewEquipment(worn, astral("b"), [], []);
    expect(maximums(hero, next).maxMana).toBe(33);
    expect(equippedStats(hero, next).block).toBe(5);
    expect(compareSets(worn, next)).toMatchObject([
      { from: 1, to: 2, stats: true, power: false },
    ]);
  });
});
