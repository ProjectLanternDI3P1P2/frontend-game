import { describe, expect, it } from "vitest";
import type { HeroStyles } from "~/features/player/appearance";
import {
  HERO_SHEET,
  HERO_WARDROBES,
  heroLayers,
  heroSprite,
  type HeroAppearance,
  type HeroStance,
} from "../tiles/hero";
import type { Direction } from "../types";

const FACINGS: Direction[] = ["south", "north", "east", "west"];

/** A hero of a fighting style, in the first piece and colour of every slot, hat on. */
function heroOf(stance: HeroStance): HeroAppearance {
  const wardrobe = HERO_WARDROBES[stance];
  const first = (styles: HeroStyles) => ({
    style: Object.keys(styles)[0]!,
    variant: 1,
  });
  return {
    stance,
    body: first(wardrobe.body),
    outfit: first(wardrobe.outfit),
    hair: first(wardrobe.hair),
    hat: first(wardrobe.hat),
    weapon: first(wardrobe.weapon),
    shield: wardrobe.shield ? first(wardrobe.shield) : null,
  };
}

describe("hero", () => {
  it("hides the hair under headwear, which it would stick out of", () => {
    const hatted = heroOf("pONE2");
    expect(hatted.hat).not.toBeNull();
    for (const facing of FACINGS) {
      expect(heroLayers(hatted, facing).map(({ slot }) => slot)).not.toContain("hair");
      expect(
        heroLayers({ ...hatted, hat: null }, facing).map(({ slot }) => slot),
      ).toContain("hair");
    }
  });

  it("stacks the clothes over the body, and the weapon and shield as the art's guides say", () => {
    const appearance = heroOf("pONE2");
    const depthOf = (worn: HeroAppearance, facing: Direction) =>
      Object.fromEntries(
        heroLayers(worn, facing).map(({ slot, depth }) => [slot, depth]),
      );
    const depth = (facing: Direction) => depthOf(appearance, facing);

    for (const facing of FACINGS) {
      const { body, outfit, hat } = depth(facing);
      expect(body).toBeLessThan(outfit!);
      expect(outfit).toBeLessThan(hat!);
      const { outfit: bareOutfit, hair } = depthOf(
        { ...appearance, hat: null },
        facing,
      );
      expect(bareOutfit).toBeLessThan(hair!);
    }
    const south = depth("south");
    expect(south.hat).toBeLessThan(south.weapon!);
    expect(south.weapon).toBeLessThan(south.shield!);
    const north = depth("north");
    expect(north.shield).toBeLessThan(north.weapon!);
    expect(north.weapon).toBeLessThan(north.body!);
    for (const facing of ["east", "west"] as const) {
      const side = depth(facing);
      expect(side.shield).toBeLessThan(side.body!);
      expect(side.weapon).toBeGreaterThan(side.hat!);
    }
  });

  it("puts the bow in front facing south only, and the quiver on the back in front facing north only", () => {
    const depth = (facing: Direction) =>
      Object.fromEntries(
        heroLayers(heroOf("pBOW2"), facing).map(({ slot, depth }) => [slot, depth]),
      );
    expect(depth("south").weapon).toBeGreaterThan(depth("south").hat!);
    expect(depth("south").shield).toBeLessThan(depth("south").body!);
    expect(depth("north").weapon).toBeLessThan(depth("north").body!);
    expect(depth("north").shield).toBeGreaterThan(depth("north").hat!);
    for (const facing of ["east", "west"] as const) {
      expect(depth(facing).weapon).toBeLessThan(depth(facing).body!);
      expect(depth(facing).shield).toBeLessThan(depth(facing).body!);
    }
  });

  it("holds the polearm behind facing north, in front otherwise", () => {
    const depth = (facing: Direction) =>
      Object.fromEntries(
        heroLayers(heroOf("pPOL2"), facing).map(({ slot, depth }) => [slot, depth]),
      );
    expect(depth("north").weapon).toBeLessThan(depth("north").body!);
    for (const facing of ["south", "east", "west"] as const) {
      expect(depth(facing).weapon).toBeGreaterThan(depth(facing).hat!);
    }
  });

  it("lists the layers in the same order whatever the facing, so the view never reorders them", () => {
    const appearance = heroOf("pONE2");
    const order = (facing: Direction) =>
      heroLayers(appearance, facing).map(({ slot }) => slot);
    for (const facing of FACINGS) expect(order(facing)).toEqual(order("south"));
  });

  it("turns the hero with the rows of the sheet and keeps every frame inside it", () => {
    expect(new Set(FACINGS.map((facing) => heroSprite("idle", facing).y)).size).toBe(4);
    for (const pose of ["idle", "move"] as const) {
      for (const facing of FACINGS) {
        const sprite = heroSprite(pose, facing);
        expect(
          sprite.x + sprite.pitch * (sprite.frames - 1) + sprite.w,
        ).toBeLessThanOrEqual(HERO_SHEET.width);
        expect(sprite.y + sprite.h).toBeLessThanOrEqual(HERO_SHEET.height);
      }
    }
    expect(heroSprite("idle", "south").x).not.toBe(heroSprite("move", "south").x);
  });

  it("stands the hero on its tile", () => {
    const hero = heroSprite("idle", "south");
    // The middle of the cell, where the hero is drawn, is the middle of the tile.
    expect(hero.dx + hero.w / 2).toBe(8);
    // Its feet (y = 43 in a cell) are near the bottom of the tile.
    expect(hero.dy + 43).toBe(14);
  });
});
