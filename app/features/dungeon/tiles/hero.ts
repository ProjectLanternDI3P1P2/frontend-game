/**
 * The hero, drawn as a Mana Seed paper doll: a body, then an outfit, hair, maybe a hat, a
 * weapon and what its other hand holds, each on a sheet of its own, which the Player
 * feature's catalogue (`features/player/appearance.ts`) gives by their codes. Its weapon
 * decides its fighting style, hence the page of the art it is drawn from; every sheet of a
 * page has the same layout, so the layers play the same frames and move as one.
 *
 * It is the hero the fights draw (`heroAppearanceFromPlayer`): the look chosen in Player's
 * hero editor and the gear of its class. Data only: the viewport stacks the layers.
 */
import {
  CLASS_GEAR,
  HERO_CATALOGUE,
  HERO_SLOTS,
  heroCombatPieces,
  heroSheetUrl,
  resolveAppearance,
  type HeroAppearance as PlayerHeroAppearance,
  type HeroPage,
  type HeroPiece,
  type HeroSlot,
  type HeroStyles,
} from "~/features/player/appearance";
import {
  heroGear,
  heroJewels,
  type EquipmentLook,
  type JewelTone,
} from "~/features/player/equipmentLook";
import type { HeroClassCode } from "~/features/player/types";
import type { Direction } from "../types";
import type { AnimatedSprite } from "./sprites";

/**
 * Every sheet: 512 x 512, in cells of 64 x 64, one row per facing. The hero stands on the
 * line y = 43 of its cell, around x = 32.
 */
export const HERO_SHEET = { width: 512, height: 512, cell: 64 } as const;

/**
 * The hero's fighting styles, each the page of the art that holds its idle and move: a
 * weapon in one hand and a shield, a bow and a quiver, or a polearm in both hands. Their
 * rows and cells are laid out alike (see `heroSprite`).
 */
export const HERO_STANCES = [
  "pONE2",
  "pBOW2",
  "pPOL2",
] as const satisfies readonly HeroPage[];

export type HeroStance = (typeof HERO_STANCES)[number];

/** Every slot but the off hand, which a polearm leaves empty. */
type HeroWardrobe = Record<Exclude<HeroSlot, "shield">, HeroStyles> & {
  shield?: HeroStyles;
};

/**
 * What a hero of each fighting style can wear: every piece its page has. Typed without a
 * cast, so that a page lacking a slot does not compile here.
 */
export const HERO_WARDROBES: Record<HeroStance, HeroWardrobe> = {
  pONE2: HERO_CATALOGUE.pONE2,
  pBOW2: HERO_CATALOGUE.pBOW2,
  pPOL2: HERO_CATALOGUE.pPOL2,
};

export interface HeroAppearance {
  /** Its fighting style: the page it is drawn from. */
  stance: HeroStance;
  jewels?: JewelTone[];
  body: HeroPiece;
  outfit: HeroPiece;
  /** Bald when null. */
  hair: HeroPiece | null;
  /** Bare-headed when null. */
  hat: HeroPiece | null;
  weapon: HeroPiece | null;
  /** A shield, or a quiver with a bow; null when the off hand is free. */
  shield: HeroPiece | null;
}

/** The class and look of a hero as Dungeon passes them on: codes of another service, unchecked. */
interface ReceivedLook extends Partial<Record<keyof PlayerHeroAppearance, unknown>> {
  classCode?: unknown;
}

/**
 * The hero of a run as the fights draw it (`heroCombatPieces`): the skin and hair chosen in
 * Player's hero editor, and the headwear, outfit, weapon and shield of its class.
 *
 * A missing look, or an unknown skin, hair style or colour, falls back field by field to
 * Player's default look, and an unknown class to the warrior's gear: never a broken sprite.
 */
export function heroAppearanceFromPlayer(
  chosen: ReceivedLook | null | undefined,
  equipment?: readonly EquipmentLook[] | null,
): HeroAppearance {
  const pieces = heroCombatPieces(
    chosen?.classCode as HeroClassCode | undefined,
    chosen as Partial<PlayerHeroAppearance> | null,
    heroGear(equipment),
  );
  const pieceOf = (slot: HeroSlot) =>
    pieces.find((layer) => layer.slot === slot)?.piece ?? null;
  const jewels = heroJewels(equipment);
  return {
    stance: "pONE2",
    ...(jewels.length ? { jewels } : {}),
    // Every hero has a body and an outfit.
    body: pieceOf("body")!,
    outfit: pieceOf("outfit")!,
    hair: pieceOf("hair"),
    hat: pieceOf("hat"),
    weapon: pieceOf("weapon"),
    shield: pieceOf("shield"),
  };
}

/**
 * The look Player sent can be drawn as it is: every code is one the client knows. When it is
 * false, `heroAppearanceFromPlayer` falls back on part or all of the default look.
 */
export function isKnownPlayerAppearance(
  chosen: ReceivedLook | null | undefined,
): boolean {
  if (!chosen) return false;
  const look = resolveAppearance(chosen as Partial<PlayerHeroAppearance>);
  return (
    typeof chosen.classCode === "string" &&
    Object.keys(CLASS_GEAR).includes(chosen.classCode) &&
    // Absent from a Player or a Dungeon older than the choice: drawn as the default one.
    (chosen.gender == null || look.gender === chosen.gender) &&
    look.skinTone === chosen.skinTone &&
    look.hairStyle === chosen.hairStyle &&
    // A bald hero has no hair colour to check.
    (look.hairStyle === "bald" || look.hairColor === chosen.hairColor)
  );
}

/** The rows of the sheets. */
const FACING_ROWS: Record<Direction, number> = { south: 0, north: 1, east: 2, west: 3 };

/**
 * The layers from back to front, by fighting style and facing, as the art's layer order
 * guides draw the idle and move rows:
 * - one hand (a sword, an axe, a mace or a wand): the weapon in the right hand, the shield
 *   on the left arm. Facing south both
 *   are in front, the shield over the weapon; facing north both are behind, the weapon over
 *   the shield; sideways the weapon is in front and the shield behind;
 * - bow: the bow is in front facing south only; the quiver, on the back, in front facing
 *   north only;
 * - polearm: behind facing north, in front otherwise.
 */
const LAYER_ORDER: Record<HeroStance, Record<Direction, readonly HeroSlot[]>> = {
  pONE2: {
    south: ["body", "outfit", "hair", "hat", "weapon", "shield"],
    north: ["shield", "weapon", "body", "outfit", "hair", "hat"],
    east: ["shield", "body", "outfit", "hair", "hat", "weapon"],
    west: ["shield", "body", "outfit", "hair", "hat", "weapon"],
  },
  pBOW2: {
    south: ["shield", "body", "outfit", "hair", "hat", "weapon"],
    north: ["weapon", "body", "outfit", "hair", "hat", "shield"],
    east: ["shield", "weapon", "body", "outfit", "hair", "hat"],
    west: ["shield", "weapon", "body", "outfit", "hair", "hat"],
  },
  pPOL2: {
    south: ["shield", "body", "outfit", "hair", "hat", "weapon"],
    north: ["shield", "weapon", "body", "outfit", "hair", "hat"],
    east: ["shield", "body", "outfit", "hair", "hat", "weapon"],
    west: ["shield", "body", "outfit", "hair", "hat", "weapon"],
  },
};

export interface HeroLayer {
  slot: HeroSlot;
  /** The URL of its sheet. */
  sheet: string;
  /** 0 at the back. */
  depth: number;
}

/**
 * The sheets to stack for a hero facing a way. Always listed in the same order, whatever
 * the facing, with their depth: turning only changes the depths, so the view never
 * reorders its layers, which would restart their animation out of step.
 *
 * Headwear hides the hair: the hair sheets stick out of the headscarf and the pointy hat,
 * so the hair is left out while one is worn (the art's guide: "some hats will require the
 * hair to be removed").
 */
export function heroLayers(appearance: HeroAppearance, facing: Direction): HeroLayer[] {
  return HERO_SLOTS.flatMap((slot) => {
    const piece = appearance[slot];
    if (!piece) return [];
    if (slot === "hair" && appearance.hat) return [];
    return [
      {
        slot,
        sheet: heroSheetUrl(appearance.stance, slot, piece),
        depth: LAYER_ORDER[appearance.stance][facing].indexOf(slot),
      },
    ];
  });
}

/** On guard, or shuffling from one tile to the next with its weapon drawn. */
export type HeroPose = "idle" | "move";

/**
 * Combat idle and combat move: the first and the last four cells of each row, on the page of
 * every fighting style.
 */
const HERO_POSES: Record<
  HeroPose,
  { column: number; frames: number; duration: number }
> = {
  idle: { column: 0, frames: 4, duration: 0.8 },
  move: { column: 4, frames: 4, duration: 0.6 },
};

/**
 * The hero in a pose, facing a way. The window is a whole cell, wide enough for the
 * weapon, with the hero's feet near the bottom middle of its tile. It is nearly two tiles
 * tall: its head overlaps the row above, drawn behind it.
 */
export function heroSprite(pose: HeroPose, facing: Direction): AnimatedSprite {
  const { column, frames, duration } = HERO_POSES[pose];
  const { cell } = HERO_SHEET;
  return {
    sheet: "hero",
    x: column * cell,
    y: FACING_ROWS[facing] * cell,
    w: cell,
    h: cell,
    frames,
    pitch: cell,
    duration,
    dx: -24,
    dy: -29,
  };
}
