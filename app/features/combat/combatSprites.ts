/**
 * The animated sprites of the combat screen. Data only: `CombatFighter.vue` binds
 * `spriteStyle` and CSS plays the frames with `steps()`; no JavaScript runs per frame
 * (ADR-FE-006).
 *
 * Monsters are drawn from the art team's sheets already in the repository: the slimes and
 * bats of `objects.png`, and `placeholder_mob.png`. Each monster type of the Combat
 * service (its `spriteKey`, from the seeded `ImageUrl`) picks one of them, a size and a
 * tint. Art backlog: give each monster type its own animated sheet — adding one is one entry
 * in `MONSTER_LOOKS` and one line in `SHEETS`.
 *
 * Heroes are drawn from their Player look by `CombatHeroSprite.vue`: only their box is here.
 */
export type CombatSheet = "objects" | "mob";

export const SHEETS: Record<CombatSheet, { width: number; height: number }> = {
  objects: { width: 320, height: 480 },
  mob: { width: 32, height: 32 },
};

export interface CombatSprite {
  /** Absent for the hero box: `CombatHeroSprite.vue` draws inside it. */
  sheet?: CombatSheet;
  /** First frame, in source pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  frames: number;
  /** Distance between two frames, in source pixels. */
  pitch: number;
  /** One loop, in seconds. */
  duration: number;
  /** Multiplies the board scale: a boss is drawn bigger. */
  scale: number;
  /** CSS `filter` giving the monster type its colour. */
  filter?: string;
  /** Empty rows above and below the drawing in its frame: the feet stand on the board. */
  padTop: number;
  padBottom: number;
  /** Flying or still: it bobs above its shadow. */
  floats?: boolean;
}

/**
 * The box of a hero on the board, the same in every stance: the scene places the hero and
 * measures its reach with it; the stances are played by `CombatHeroSprite.vue`.
 */
export const HERO_BOX: CombatSprite = {
  x: 0,
  y: 0,
  w: 56,
  h: 40,
  frames: 1,
  pitch: 0,
  duration: 1,
  scale: 1,
  padTop: 14,
  padBottom: 6,
};

const slime = (row: number): Omit<CombatSprite, "scale"> => ({
  sheet: "objects",
  x: 0,
  y: row,
  w: 32,
  h: 32,
  frames: 4,
  pitch: 32,
  duration: 0.8,
  padTop: 11,
  padBottom: 10,
});
const GREEN_SLIME = slime(160);
const RED_SLIME = slime(192);
const GREY_SLIME = slime(224);
const BAT: Omit<CombatSprite, "scale"> = {
  sheet: "objects",
  x: 0,
  y: 288,
  w: 32,
  h: 32,
  frames: 3,
  pitch: 32,
  duration: 0.45,
  padTop: 5,
  padBottom: 3,
  floats: true,
};
const PLACEHOLDER: Omit<CombatSprite, "scale"> = {
  sheet: "mob",
  x: 0,
  y: 0,
  w: 32,
  h: 32,
  frames: 1,
  pitch: 0,
  duration: 1,
  padTop: 2,
  padBottom: 2,
  floats: true,
};

/** Tints a sheet's colours; brightens the dark placeholder first. */
const tint = (hue: number, saturation = 2) =>
  `sepia(1) saturate(${saturation}) hue-rotate(${hue}deg)`;

/** Monster type → look. Ordinary at 1.5x, sub-bosses 2.5x, bosses about 3x. */
export const MONSTER_LOOKS: Readonly<Record<string, CombatSprite>> = {
  "cave-goblin": { ...GREEN_SLIME, scale: 1.5 },
  "moss-wolf": { ...BAT, scale: 1.5, filter: "brightness(1.6) saturate(1.3)" },
  "skeleton-scout": { ...GREY_SLIME, scale: 1.5 },
  "ash-ogre": { ...RED_SLIME, scale: 2.5 },
  "crypt-warden": { ...GREY_SLIME, scale: 2.5, filter: tint(200) },
  "thorn-matriarch": {
    ...BAT,
    scale: 2.5,
    filter: "brightness(1.4) hue-rotate(90deg)",
  },
  "magma-behemoth": { ...RED_SLIME, scale: 3.5, filter: "saturate(2) brightness(1.2)" },
  "crypt-sovereign": {
    ...PLACEHOLDER,
    scale: 2.4,
    filter: `brightness(1.8) ${tint(230, 1.5)}`,
  },
  "abyssal-tyrant": {
    ...PLACEHOLDER,
    scale: 2.4,
    filter: `brightness(1.8) ${tint(250, 1.5)}`,
  },
};

const UNKNOWN_MONSTER: CombatSprite = {
  ...PLACEHOLDER,
  scale: 1.5,
  filter: "brightness(2)",
};

export function monsterSprite(spriteKey: string): CombatSprite {
  return MONSTER_LOOKS[spriteKey] ?? UNKNOWN_MONSTER;
}

/** CSS custom properties of a sprite; `--u` (one source pixel) is set by the scene. */
export function spriteStyle(sprite: CombatSprite): Record<string, string> {
  const sheet = sprite.sheet ? SHEETS[sprite.sheet] : { width: 0, height: 0 };
  return {
    "--sx": String(sprite.x),
    "--sy": String(sprite.y),
    "--sw": String(sprite.w),
    "--sh": String(sprite.h),
    "--sheet-w": String(sheet.width),
    "--sheet-h": String(sheet.height),
    "--frames": String(sprite.frames),
    "--pitch": String(sprite.pitch),
    "--duration": `${sprite.duration}s`,
    "--scale": String(sprite.scale),
    "--pad-top": String(sprite.padTop),
    "--pad-bottom": String(sprite.padBottom),
    "--filter": sprite.filter ?? "none",
  };
}
