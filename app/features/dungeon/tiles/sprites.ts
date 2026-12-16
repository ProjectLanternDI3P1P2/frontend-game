/**
 * The sprites that stand on the board: enemies, bosses, items, traps, the boss gate and the
 * decorations of the easter-egg rooms (the hero, a paper doll, is in `hero.ts`). Data only:
 * the viewport binds `spriteStyle` and CSS plays the frames.
 *
 * An animation is a row of frames `pitch` pixels apart in its sheet; CSS steps through
 * them by moving the background, so no JavaScript runs per frame.
 */
import type { DecorationKindName, MobState } from "../types";
import type { Theme } from "./tileset";

export type SpriteSheet = "objects" | "hero" | "mob" | "eggs";

export interface AnimatedSprite {
  sheet: SpriteSheet;
  /** First frame, in source pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  frames: number;
  pitch: number;
  /** Duration of one loop, in seconds. */
  duration: number;
  /** Offset from the tile's top-left corner, in source pixels (before scaling). */
  dx: number;
  dy: number;
  scale?: number;
}

const still = { frames: 1, pitch: 0, duration: 1 };

/**
 * Every enemy, the boss included, is the art team's placeholder for now: one still image,
 * 32 pixels square, which the viewport makes float above the floor. An enemy is drawn at
 * three quarters of it, about the size of the hero, a few pixels above its tile.
 */
export const ENEMY: AnimatedSprite = {
  sheet: "mob",
  x: 0,
  y: 0,
  w: 32,
  h: 32,
  ...still,
  dx: -4,
  dy: -11,
  scale: 0.75,
};

/** The classes of a mob of the run: its kind tints it, its aggro lights it up. */
export function mobClassName(mob: MobState): string {
  return (
    `dungeon-sprite dungeon-sprite--${ENEMY.sheet} dungeon-element dungeon-element--enemy ` +
    `dungeon-element--${mob.kind} dungeon-mob${mob.aggro ? " dungeon-mob--aggro" : ""}`
  );
}

/** The boss: twice the size of the image. */
export const BOSS: AnimatedSprite = { ...ENEMY, dx: -24, dy: -52, scale: 2 };

/** Red, grey and green chests, closed. */
const CHESTS: readonly AnimatedSprite[] = [64, 96, 128].map((y) => ({
  sheet: "objects",
  x: 0,
  y,
  w: 32,
  h: 32,
  ...still,
  dx: -8,
  dy: -16,
}));

/** The matching open, emptied chest sprites: lid up, from the same three colour rows. */
const OPENED_CHESTS: readonly AnimatedSprite[] = [64, 96, 128].map((y) => ({
  sheet: "objects",
  x: 100,
  y,
  w: 24,
  h: 32,
  ...still,
  dx: -4,
  dy: -16,
}));

/** A chest, of a colour chosen by the item's id. */
function stableIndex(id: string | number, length: number): number {
  if (typeof id === "number") return Math.abs(id) % length;
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.codePointAt(0)!) >>> 0;
  return hash % length;
}

export function itemSprite(id: string | number): AnimatedSprite {
  return CHESTS[stableIndex(id, CHESTS.length)]!;
}

/** The opened version of an item chest, with the same deterministic colour. */
export function openedItemSprite(id: string | number): AnimatedSprite {
  return OPENED_CHESTS[stableIndex(id, OPENED_CHESTS.length)]!;
}

/** Spikes that come out of the floor and go back in. */
export const TRAP: AnimatedSprite = {
  sheet: "objects",
  x: 160,
  y: 262,
  w: 32,
  h: 20,
  frames: 3,
  pitch: 32,
  duration: 1.2,
  dx: -8,
  dy: -2,
};

/**
 * The portcullis of a boss room, drawn over the gate down: closed on its first frame, it
 * rises through the others once the boss is defeated.
 */
export function gateSprite(theme: Theme): AnimatedSprite {
  return {
    sheet: "objects",
    x: 0,
    y: theme === "stone" ? 320 : 0,
    w: 64,
    h: 64,
    frames: 5,
    pitch: 64,
    duration: 0.9,
    dx: -24,
    dy: -48,
  };
}

/**
 * The easter-egg decorations, from `assets/dongeon/easter-eggs.png` (200 x 64, drawn by
 * `scripts/easter-eggs/`). A decoration stands on the first tile of its footprint in
 * reading order, the top-left one: the offsets put each sprite on its footprint.
 *
 * To add one: draw it in the sheet, add its kind to `DecorationKindName` and here, then a
 * room template on the Dungeon service.
 */
export const DECORATIONS: Readonly<Record<DecorationKindName, AnimatedSprite>> = {
  // Three tiles wide, two deep: it stands on its footprint and rises above it.
  ship: { sheet: "eggs", x: 0, y: 0, w: 48, h: 42, ...still, dx: 0, dy: -10 },
  // One tile, a small cube standing on it.
  grassBlock: { sheet: "eggs", x: 48, y: 0, w: 16, h: 16, ...still, dx: 0, dy: -4 },
  // Hung on the north wall, above the top row of the room, the vortex turning.
  bluePortal: {
    sheet: "eggs",
    x: 72,
    y: 0,
    w: 16,
    h: 32,
    frames: 4,
    pitch: 16,
    duration: 0.8,
    dx: 0,
    dy: -32,
  },
  orangePortal: {
    sheet: "eggs",
    x: 136,
    y: 0,
    w: 16,
    h: 32,
    frames: 4,
    pitch: 16,
    duration: 0.8,
    dx: 0,
    dy: -32,
  },
  // Floats a few pixels above its tile, wings beating.
  strawberry: {
    sheet: "eggs",
    x: 0,
    y: 48,
    w: 16,
    h: 16,
    frames: 2,
    pitch: 16,
    duration: 0.5,
    dx: 0,
    dy: -5,
  },
  campfire: {
    sheet: "eggs",
    x: 32,
    y: 48,
    w: 16,
    h: 16,
    frames: 3,
    pitch: 16,
    duration: 0.45,
    dx: 0,
    dy: -2,
  },
};

/**
 * Shown for a decoration whose kind this client does not know (a newer Dungeon service, a
 * typo): Minecraft's violet and black missing texture, in the easter-egg sheet, so the
 * mistake is seen in the room rather than leaving a hole in it.
 */
export const MISSING_DECORATION: AnimatedSprite = {
  sheet: "eggs",
  x: 48,
  y: 16,
  w: 16,
  h: 16,
  ...still,
  dx: 0,
  dy: 0,
};

const DECORATION_SPRITES: Readonly<Record<string, AnimatedSprite | undefined>> =
  DECORATIONS;

/** The sprite of a decoration, whatever kind the service sent: unknown or missing is the placeholder. */
export function decorationSprite(kind: string | null): AnimatedSprite {
  // Own keys only: a kind named `constructor` is not a decoration.
  if (kind === null || !Object.hasOwn(DECORATIONS, kind)) return MISSING_DECORATION;
  return DECORATION_SPRITES[kind] ?? MISSING_DECORATION;
}

/** CSS custom properties of a sprite standing on tile (x, y). */
export function spriteStyle(
  sprite: AnimatedSprite,
  { x, y }: { x: number; y: number },
): string {
  return (
    `--x:${x};--y:${y};--dx:${sprite.dx};--dy:${sprite.dy};` +
    `--sx:${sprite.x};--sy:${sprite.y};--sw:${sprite.w};--sh:${sprite.h};` +
    `--frames:${sprite.frames};--pitch:${sprite.pitch};--duration:${sprite.duration}s;` +
    `--scale:${sprite.scale ?? 1}`
  );
}
