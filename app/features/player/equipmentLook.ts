// Framework-independent mapping from Reward catalogue items to the shared hero sprites.
import type { HeroPiece } from "./heroLook";

export interface EquipmentLook {
  type: string;
  name: string;
  rarity: string;
  /** Stable catalogue appearance, independent of the display name. */
  visualKey?: string | null;
}

/** The pieces an equipment puts on the hero, on the page chosen by its weapon. */
export interface HeroGear {
  outfit?: HeroPiece;
  weapon?: HeroPiece;
  shield?: HeroPiece;
}

const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
/** The art's colour of a piece, by rarity: dull iron, steel, blue steel, violet, gold. */
const PIECE_VARIANTS = [3, 1, 4, 2, 5];
/** The wands only come in four colours. */
const WAND_VARIANTS = [1, 3, 2, 4, 4];

export function rarityRank(rarity: string): number {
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

export const typeOf = (item: EquipmentLook) => item.type.trim().toUpperCase();

const VISUAL_STYLES: Readonly<
  Record<string, { slot: keyof HeroGear; style: string; types: readonly string[] }>
> = {
  sword: { slot: "weapon", style: "sw01", types: ["WEAPON", "SWORD"] },
  twinblade: { slot: "weapon", style: "sw02", types: ["WEAPON", "TWO_HANDED_SWORD"] },
  axe: { slot: "weapon", style: "ax01", types: ["WEAPON"] },
  mace: { slot: "weapon", style: "mc01", types: ["WEAPON"] },
  wand: { slot: "weapon", style: "wand", types: ["WEAPON"] },
  shortbow: { slot: "weapon", style: "bo01", types: ["BOW"] },
  longbow: { slot: "weapon", style: "bo02", types: ["BOW"] },
  "recurve-bow": { slot: "weapon", style: "bo03", types: ["BOW"] },
  "hunting-spear": { slot: "weapon", style: "sp01", types: ["SPEAR"] },
  "sentinel-pike": { slot: "weapon", style: "sp02", types: ["SPEAR"] },
  halberd: { slot: "weapon", style: "hb01", types: ["HALBERD"] },
  buckler: { slot: "shield", style: "sh01", types: ["SHIELD"] },
  "guard-shield": { slot: "shield", style: "sh02", types: ["SHIELD"] },
  "ward-shield": { slot: "shield", style: "sh03", types: ["SHIELD"] },
  "forester-tunic": { slot: "outfit", style: "fstr", types: ["ARMOR"] },
  "traveler-garb": { slot: "outfit", style: "pfpn", types: ["ARMOR"] },
};

function styleOf(item: EquipmentLook): { slot: keyof HeroGear; style: string } | null {
  const key = item.visualKey ?? "";
  const visual = Object.hasOwn(VISUAL_STYLES, key) ? VISUAL_STYLES[key] : undefined;
  if (visual?.types.includes(typeOf(item))) return visual;
  // Compatibility with old services and saved fights without a visual key.
  switch (typeOf(item)) {
    case "SWORD":
      return { slot: "weapon", style: "sw01" };
    case "TWO_HANDED_SWORD":
      return { slot: "weapon", style: "sw02" };
    case "BOW":
      return { slot: "weapon", style: "bo01" };
    case "SPEAR":
      return { slot: "weapon", style: "sp01" };
    case "HALBERD":
      return { slot: "weapon", style: "hb01" };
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
  item: EquipmentLook,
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
export function heroGear(equipped: readonly EquipmentLook[]): HeroGear;
export function heroGear(
  equipped: readonly EquipmentLook[] | null | undefined,
): HeroGear | undefined;
export function heroGear(
  equipped: readonly EquipmentLook[] | null | undefined,
): HeroGear | undefined {
  if (!equipped) return undefined;
  const gear: HeroGear = {};
  for (const item of equipped) {
    const worn = wornPiece(item);
    if (worn) gear[worn.slot] ??= worn.piece;
  }
  return gear;
}

/** Rings and amulets are too small to draw as separate pieces. */
export const isJewel = (item: EquipmentLook) =>
  ["RING", "AMULET"].includes(typeOf(item));

// Atlas columns encode the gem, not the item's rarity. Old snapshots use the neutral stone.
const GEMS = ["ruby", "emerald", "sapphire", "amethyst", "topaz"] as const;
const GLINTS = ["#f48686", "#98cf76", "#71b5fa", "#b698fa", "#ffd56d"] as const;
export type JewelTone = (typeof GLINTS)[number];

export function gemColumn(item: EquipmentLook): number {
  const key = item.visualKey?.split("-").at(-1);
  return Math.max(
    0,
    GEMS.findIndex((gem) => gem === key),
  );
}

export function heroJewels(
  equipment: readonly EquipmentLook[] | null | undefined,
): JewelTone[] {
  return (equipment ?? [])
    .filter(isJewel)
    .map((item) => GLINTS[gemColumn(item)]!)
    .sort();
}
