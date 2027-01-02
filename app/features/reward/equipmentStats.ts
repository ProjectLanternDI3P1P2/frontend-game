import type { HeroSheet } from "../player/types";
import { previewEquipment, statSources } from "./equipmentSets";
import { equipmentStatBreakdown, statName, statUnit } from "./inventoryRules";
import type { InventoryItem, WeaponScaling } from "./types";

export function scalingRanks(scaling: WeaponScaling) {
  const ranks: Record<number, string> = {
    120: "S",
    100: "A",
    75: "B",
    50: "C",
    25: "D",
  };
  return (["strength", "agility", "intelligence"] as const)
    .filter((key) => scaling[key] > 0)
    .map((key) => ({
      name: statName(key),
      rank: ranks[scaling[key]] ?? scaling[key] + "%",
      percent: scaling[key],
    }));
}

export function maximums(
  hero: Pick<HeroSheet, "maximumHealth" | "maximumMana">,
  equipped: readonly InventoryItem[] = [],
) {
  const sources = statSources(equipped);
  const stat = (name: string, base = 0) =>
    equipmentStatBreakdown(base, name, sources).total;
  return {
    maxHp: Math.max(1, stat("MAX_HP", hero.maximumHealth + stat("ENDURANCE") * 6)),
    maxMana:
      hero.maximumMana === undefined
        ? undefined
        : stat("MAX_MANA", hero.maximumMana + stat("INTELLIGENCE") * 3),
  };
}

// Same order and integer rounding as HeroFighterFactory. Older snapshots keep class attack.
export function equippedStats(
  hero: Partial<HeroSheet>,
  items: readonly InventoryItem[],
  damage?: number,
) {
  const sources = statSources(items);
  const stat = (name: string, base = 0) =>
    equipmentStatBreakdown(base, name, sources).total;
  const weapon = items.find((item) =>
    item.equippedSlots?.some((s) => s.name === "RIGHT_HAND"),
  );
  const scale = weapon?.scaling;
  const power = hero.attributePower;
  const strength = stat("STRENGTH", power?.strength);
  const intelligence = stat("INTELLIGENCE", power?.intelligence);
  const agility = stat("AGILITY", power?.agility);
  const base =
    scale && power
      ? Math.round(
          (strength * scale.strength +
            agility * scale.agility +
            intelligence * scale.intelligence) /
            100,
        )
      : hero.attack;
  const raw = weapon?.baseDamage ?? damage;
  const attack =
    base === undefined || raw === undefined
      ? undefined
      : equipmentStatBreakdown(
          base,
          scale?.magical ? "MAGIC_POWER" : "ATTACK",
          sources,
          raw,
        );
  if (attack && !scale?.magical) {
    // Combat applies duplicate modifiers but activates each catalogue power only once.
    const active = new Set<string>();
    for (const { power: passive } of items) {
      if (!passive) continue;
      if (passive.catalogueCode) {
        if (active.has(passive.catalogueCode)) continue;
        active.add(passive.catalogueCode);
      }
      const bonus =
        passive.operation === "DefenseToAttack"
          ? Math.min(12, Math.floor((stat("DEFENSE") * passive.amount) / 100))
          : passive.operation === "EnduranceToAttack"
            ? Math.min(
                10,
                Math.floor(
                  (stat("ENDURANCE", power?.endurance) * passive.amount) / 100,
                ),
              )
            : 0;
      if (bonus) {
        attack.total += bonus;
        attack.flat.push({ source: passive.name, value: bonus });
      }
    }
  }
  const block = Math.min(65, stat("BLOCK_CHANCE"));
  return {
    attack,
    defense: equipmentStatBreakdown(0, "DEFENSE", sources),
    speed:
      hero.speed === undefined
        ? undefined
        : equipmentStatBreakdown(hero.speed + stat("AGILITY"), "SPEED", sources),
    spell: scale?.magical ? attack?.total : stat("MAGIC_POWER", intelligence),
    crit: Math.min(75, stat("CRIT_CHANCE", 10)),
    critDamage: Math.min(250, stat("CRIT_DAMAGE", 150)),
    block,
    blockPower: block
      ? Math.min(
          75,
          stat("BLOCK_POWER", 35 + Math.floor(stat("ENDURANCE", power?.endurance) / 3)),
        )
      : 0,
    initiative: Math.min(50, stat("INITIATIVE")),
  };
}

/** Keep zeroes in the comparison so gaining or losing the last bonus is visible. */
function secondaryStats(hero: Partial<HeroSheet>, items: readonly InventoryItem[]) {
  const sources = statSources(items);
  const stat = (name: string, base = 0) =>
    equipmentStatBreakdown(base, name, sources).total;
  const power = hero.attributePower;
  const intelligence = stat("INTELLIGENCE", power?.intelligence);
  const strength = stat("STRENGTH", power?.strength);
  const bonuses: Array<[string, number, number?]> = [
    ["PENETRATION", 35, Math.floor(strength / 10)],
    ["ACCURACY", 30],
    ["EXECUTION", 50],
    ["LIFE_STEAL", 20],
    ["DODGE", 35],
    ["MAGIC_RESISTANCE", 100],
    ["THORNS", 30],
    ["HP_REGEN", 10],
    ["MANA_REGEN", 3],
    ["MANA_COST_REDUCTION", 40],
    ["HEALING_POWER", 75, Math.floor(intelligence / 2)],
    ["HEALING_RECEIVED", 50],
    ["STATUS_RESISTANCE", 60],
    ["EFFECT_DURATION", 100],
  ];
  return Object.fromEntries(
    bonuses.map(([name, cap, base]) => [name, Math.min(cap, stat(name, base))]),
  );
}

export function secondaryBonuses(
  hero: Partial<HeroSheet>,
  items: readonly InventoryItem[],
) {
  return Object.entries(secondaryStats(hero, items))
    .filter(([, value]) => value > 0)
    .map(([stat, value]) => ({ stat, value, type: "FLAT" }));
}

export function compareGear(
  hero: Partial<HeroSheet>,
  current: readonly InventoryItem[],
  item: InventoryItem,
  replaced: readonly InventoryItem[],
  slots: InventoryItem["equippedSlots"],
) {
  if (!hero.attributePower || hero.maximumHealth === undefined) return [];
  const vitals = { maximumHealth: hero.maximumHealth, maximumMana: hero.maximumMana };
  function figures(
    items: readonly InventoryItem[],
  ): Record<string, number | undefined> {
    const stats = equippedStats(hero, items, 0);
    const gauges = maximums(vitals, items);
    return {
      ATTACK: stats.attack?.total,
      DEFENSE: stats.defense.total,
      SPEED: stats.speed?.total,
      MAX_HP: gauges.maxHp,
      MAX_MANA: gauges.maxMana,
      MAGIC_POWER: hero.classCode === "warrior" ? undefined : stats.spell,
      CRIT_CHANCE: stats.crit,
      CRIT_DAMAGE: stats.critDamage,
      BLOCK_CHANCE: stats.block,
      BLOCK_POWER: stats.blockPower,
      INITIATIVE: stats.initiative,
      ...secondaryStats(hero, items),
    };
  }
  const before = figures(current);
  const after = figures(previewEquipment(current, item, replaced, slots));
  return Object.entries(before).flatMap(([code, from]) => {
    const to = after[code];
    if (from === undefined || to === undefined || from === to) return [];
    const name =
      code === "MAX_HP" ? "Max HP" : code === "MAX_MANA" ? "Max mana" : statName(code);
    return [{ name, from, to, unit: statUnit(code) }];
  });
}
