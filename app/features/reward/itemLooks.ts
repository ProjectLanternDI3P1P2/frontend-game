/**
 * What an item looks like: its icon, and what it puts on the hero who wears it. Pure
 * rules, no framework. Reward sends a type, a name and a rarity, never a picture.
 *
 * The icons are cells of `assets/items/icons.png`, drawn by `scripts/item-icons/build.py`
 * from the sheets the hero wears: an icon and its piece are the same drawing.
 */
import type { HeroPiece } from "~/features/player/appearance";
import type { InventoryItem } from "./types";

type Look = Pick<InventoryItem, "type" | "name" | "rarity" | "effects">;

/** A cell of the icon sheet. */
export interface IconCell {
  column: number;
  row: number;
}

/** The pieces an equipment puts on the hero (page `pONE2` of the art). */
export interface HeroGear {
  outfit?: HeroPiece;
  weapon?: HeroPiece;
  shield?: HeroPiece;
}

/** The liquid drawn in a consumable's icon. */
export type ConsumableEffect =
  "health" | "mana" | "regeneration" | "strength" | "protection" | "mystery";

/** The rows of the sheet that hold a piece the hero wears, in order. */
const WORN_STYLES = [
  "sw01",
  "sw02",
  "ax01",
  "mc01",
  "wand",
  "sh01",
  "sh02",
  "sh03",
  "fstr",
  "pfpn",
];
const ROW = { ring: 10, amulet: 11, potion: 12, vial: 13, misc: 14 } as const;
const BAG: IconCell = { column: 4, row: ROW.misc };

export const ATTRIBUTE_ICONS = {
  strength: { column: 0, row: ROW.misc },
  endurance: { column: 1, row: ROW.misc },
  agility: { column: 2, row: ROW.misc },
  intelligence: { column: 3, row: ROW.misc },
} as const satisfies Record<string, IconCell>;

const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
/** The art's colour of a piece, by rarity: dull iron, steel, blue steel, violet, gold. */
const PIECE_VARIANTS = [3, 1, 4, 2, 5];
/** The wands only come in four colours. */
const WAND_VARIANTS = [1, 3, 2, 4, 4];

function rarityRank(rarity: string): number {
  const name = rarity.trim().toLowerCase();
  if (name === "magic") return 1;
  if (name === "mythic") return 4;
  return Math.max(RARITIES.indexOf(name), 0);
}

/** The same name always picks the same drawing: two copies of an item look alike. */
function pick<T>(choices: readonly T[], name: string): T {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  return choices[hash % choices.length]!;
}

const typeOf = (item: Look) => item.type.trim().toUpperCase();

function styleOf(item: Look): { slot: keyof HeroGear; style: string } | null {
  switch (typeOf(item)) {
    case "SWORD":
      return { slot: "weapon", style: "sw01" };
    case "TWO_HANDED_SWORD":
      return { slot: "weapon", style: "sw02" };
    // Reward does not say which weapon it is: a name that does is trusted first.
    case "WEAPON":
      return {
        slot: "weapon",
        style: /sword/i.test(item.name)
          ? "sw01"
          : pick(["sw01", "ax01", "mc01", "wand"], item.name),
      };
    case "SHIELD":
      return { slot: "shield", style: pick(["sh01", "sh02", "sh03"], item.name) };
    case "ARMOR":
      return { slot: "outfit", style: pick(["fstr", "pfpn"], item.name) };
    default:
      return null;
  }
}

/** The piece of the art an item puts on the hero, and where; null for a ring or a potion. */
export function wornPiece(
  item: Look,
): { slot: keyof HeroGear; piece: HeroPiece } | null {
  const worn = styleOf(item);
  if (!worn) return null;
  const variants = worn.style === "wand" ? WAND_VARIANTS : PIECE_VARIANTS;
  return {
    slot: worn.slot,
    piece: { style: worn.style, variant: variants[rarityRank(item.rarity)]! },
  };
}

/** What the hero wears and holds. With a weapon in each hand, the first one shows. */
export function heroGear(equipped: readonly Look[]): HeroGear {
  const gear: HeroGear = {};
  for (const item of equipped) {
    const worn = wornPiece(item);
    if (worn) gear[worn.slot] ??= worn.piece;
  }
  return gear;
}

/** Rings and amulets are too small to be drawn on the hero: they glint. */
export const isJewel = (item: Look) => ["RING", "AMULET"].includes(typeOf(item));

const EFFECT_NAMES: readonly [RegExp, ConsumableEffect][] = [
  [/health|heal/i, "health"],
  [/mana/i, "mana"],
  [/regen/i, "regeneration"],
  [/strength|attack/i, "strength"],
  [/protect|defen[cs]e/i, "protection"],
];

const EFFECT_CODES: Record<string, ConsumableEffect> = {
  RESTORE_HP: "health",
  RESTORE_MANA: "mana",
  REGEN_HP: "regeneration",
  BUFF_ATTACK: "strength",
  BUFF_DEFENSE: "protection",
};

/**
 * Told by the first effect Reward sends. shortcut: told by the name when there is none
 * (older Reward versions, chest loot) or its code is unknown.
 */
export function consumableEffect(item: Look): ConsumableEffect {
  const code = item.effects?.[0]?.effect;
  return (
    (code && EFFECT_CODES[code]) ||
    (EFFECT_NAMES.find(([name]) => name.test(item.name))?.[1] ?? "mystery")
  );
}

const LIQUID_COLUMNS: Record<ConsumableEffect, number> = {
  health: 0,
  mana: 1,
  regeneration: 2,
  strength: 3,
  protection: 4,
  mystery: 5,
};

export function itemIcon(item: Look): IconCell {
  const worn = wornPiece(item);
  if (worn)
    return {
      column: worn.piece.variant - 1,
      row: WORN_STYLES.indexOf(worn.piece.style),
    };
  switch (typeOf(item)) {
    case "RING":
      return { column: rarityRank(item.rarity), row: ROW.ring };
    case "AMULET":
      return { column: rarityRank(item.rarity), row: ROW.amulet };
    case "POTION":
      // A flask comes back at each entry: drawn as a flask, not as the round potion.
      return {
        column: LIQUID_COLUMNS[consumableEffect(item)],
        row: /flask/i.test(item.name) ? ROW.vial : ROW.potion,
      };
    case "VIAL":
      return { column: LIQUID_COLUMNS[consumableEffect(item)], row: ROW.vial };
    default:
      return BAG;
  }
}
