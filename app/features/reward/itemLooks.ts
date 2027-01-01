/**
 * What an item looks like: its icon, and what it puts on the hero who wears it. Pure
 * rules, no framework. Reward sends a type, a name and a rarity, never a picture.
 *
 * The icons are cells of `assets/items/icons.png`, drawn by `scripts/item-icons/build.py`
 * from the sheets the hero wears. Inventory-only grips complete the parts hidden
 * by the hero's hands; animation layers retain the artist's original hand masks.
 */
import { rarityRank, typeOf, wornPiece } from "~/features/player/equipmentLook";

import type { InventoryItem } from "./types";

export {
  heroGear,
  isJewel,
  wornPiece,
  type HeroGear,
} from "~/features/player/equipmentLook";

type Look = Pick<InventoryItem, "type" | "name" | "rarity" | "effects" | "visualKey">;

/** A cell of the icon sheet. */
export interface IconCell {
  column: number;
  row: number;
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
  // Rows 10–14 of the existing atlas remain unchanged.
];
const TWO_HANDED_STYLES = ["bo01", "bo02", "bo03", "sp01", "sp02", "hb01"];
const ROW = { ring: 10, amulet: 11, potion: 12, vial: 13, misc: 14 } as const;
const BAG: IconCell = { column: 4, row: ROW.misc };

export const ATTRIBUTE_ICONS = {
  strength: { column: 0, row: ROW.misc },
  endurance: { column: 1, row: ROW.misc },
  agility: { column: 2, row: ROW.misc },
  intelligence: { column: 3, row: ROW.misc },
} as const satisfies Record<string, IconCell>;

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
      row: TWO_HANDED_STYLES.includes(worn.piece.style)
        ? 15 + TWO_HANDED_STYLES.indexOf(worn.piece.style)
        : WORN_STYLES.indexOf(worn.piece.style),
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
        row:
          item.visualKey === "flask" || (!item.visualKey && /flask/i.test(item.name))
            ? ROW.vial
            : ROW.potion,
      };
    case "VIAL":
      return { column: LIQUID_COLUMNS[consumableEffect(item)], row: ROW.vial };
    default:
      return BAG;
  }
}
