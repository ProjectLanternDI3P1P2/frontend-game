/**
 * How a chest's loot is revealed: which icon each item shows, how rare the best one is,
 * and the reel of icons that spins before it lands. Pure rules, no framework.
 */
import { rarityTone } from "./inventoryRules";
import { itemIcon, type IconCell } from "./itemLooks";
import type { ChestLootItem } from "./types";
import { ItemRarity } from "~/shared/ui/ui.types";

/** From the most common to the rarest. */
export const RARITY_ORDER: readonly ItemRarity[] = [
  ItemRarity.COMMON,
  ItemRarity.UNCOMMON,
  ItemRarity.RARE,
  ItemRarity.EPIC,
  ItemRarity.LEGENDARY,
];

const TYPE_NAMES: readonly [RegExp, string][] = [
  [/two.?handed|greatsword|claymore/i, "TWO_HANDED_SWORD"],
  [/halberd/i, "HALBERD"],
  [/spear|pike/i, "SPEAR"],
  [/bow/i, "BOW"],
  [/sword|blade|sabre|saber/i, "SWORD"],
  [/axe|mace|hammer|wand|staff|dagger|spear|bow/i, "WEAPON"],
  [/shield|buckler/i, "SHIELD"],
  [/armou?r|mail|plate|tunic|robe|cuirass/i, "ARMOR"],
  [/ring/i, "RING"],
  [/amulet|necklace|pendant|talisman/i, "AMULET"],
  [/vial/i, "VIAL"],
  [/potion|elixir|tonic/i, "POTION"],
];

/**
 * The same explicit type and visual key as the inventory. Older saved loot falls back
 * to its English name; an unknown item shows a bag.
 */
export function lootIcon(item: ChestLootItem): IconCell {
  const type =
    item.type ?? TYPE_NAMES.find(([name]) => name.test(item.name))?.[1] ?? "";
  return itemIcon({
    type,
    name: item.name,
    rarity: item.rarity,
    visualKey: item.visualKey,
  });
}

export const rarityRank = (rarity: string) => RARITY_ORDER.indexOf(rarityTone(rarity));

/** The rarest tone among the items; common for an empty chest. */
export function bestRarity(items: readonly ChestLootItem[]): ItemRarity {
  const best = Math.max(0, ...items.map((item) => rarityRank(item.rarity)));
  return RARITY_ORDER[best]!;
}

/** How long a reel spins, in milliseconds: the rarer, the longer the suspense. */
export function spinDuration(rarity: string): number {
  return 900 + rarityRank(rarity) * 350;
}

/** Every cell of the icon sheet that holds a drawing (`assets/items/icons.png`). */
const DRAWN_CELLS: readonly IconCell[] = [
  ...[0, 1, 2, 3, 5, 6, 7, 8, 9].flatMap((row) =>
    [0, 1, 2, 3, 4].map((column) => ({ column, row })),
  ),
  ...[10, 11].flatMap((row) => [0, 1, 2, 3, 4].map((column) => ({ column, row }))),
  ...[12, 13].flatMap((row) => [0, 1, 2, 3, 4, 5].map((column) => ({ column, row }))),
  ...[15, 16, 17, 18, 19, 20].flatMap((row) =>
    [0, 1, 2, 3, 4].map((column) => ({ column, row })),
  ),
];

/**
 * The icons that scroll past before the item: `length` random drawings, then the item's.
 * `random` is injected so that a test sees the same reel every time.
 */
export function reelStrip(
  target: IconCell,
  length: number,
  random: () => number = Math.random,
): IconCell[] {
  const strip = Array.from(
    { length },
    () => DRAWN_CELLS[Math.floor(random() * DRAWN_CELLS.length)]!,
  );
  return [...strip, target];
}
