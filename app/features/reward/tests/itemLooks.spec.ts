import { describe, expect, it } from "vitest";
import { HERO_CATALOGUE, heroSheetUrl } from "~/features/player/appearance";
import {
  consumableEffect,
  heroGear,
  isJewel,
  itemIcon,
  wornPiece,
  type HeroGear,
} from "../itemLooks";

const look = (type: string, name = "Thing", rarity = "Common") => ({
  type,
  name,
  rarity,
});
const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "???"];

describe("item looks", () => {
  it("only wears pieces the art has, whatever the name and the rarity", () => {
    const page: Record<string, Record<string, number>> = HERO_CATALOGUE.pONE2;
    for (const type of ["SWORD", "TWO_HANDED_SWORD", "WEAPON", "SHIELD", "ARMOR"])
      for (const rarity of RARITIES)
        for (const name of ["a", "Iron Axe", "gold Tuna", "plum Chair", "éà"]) {
          const { slot, piece } = wornPiece(look(type, name, rarity))!;
          expect(piece.variant).toBeLessThanOrEqual(page[slot]![piece.style]!);
          expect(heroSheetUrl("pONE2", slot, piece)).toBeTruthy();
        }
  });

  it("dresses the hero with what is equipped, rings left out", () => {
    const gear: HeroGear = heroGear([
      look("ARMOR"),
      look("SHIELD"),
      look("RING"),
      look("SWORD", "Iron Sword", "Legendary"),
      look("SWORD", "Second Sword"),
    ]);
    expect(Object.keys(gear).sort()).toEqual(["outfit", "shield", "weapon"]);
    expect(gear.weapon).toEqual({ style: "sw01", variant: 5 });
    expect(heroGear([])).toEqual({});
    expect(isJewel(look("AMULET"))).toBe(true);
  });

  it("gives two copies of an item the same icon", () => {
    const item = look("WEAPON", "olive Tuna", "Rare");
    expect(itemIcon(item)).toEqual(itemIcon({ ...item }));
  });

  it.each([
    ["Health potion", "health"],
    ["Mana potion", "mana"],
    ["Regeneration potion", "regeneration"],
    ["Strength vial", "strength"],
    ["Protection vial", "protection"],
    ["violet Granite Table", "mystery"],
  ])("shows %s as %s", (name, effect) => {
    expect(consumableEffect(look("VIAL", name))).toBe(effect);
  });

  it("draws the liquid of the first effect Reward sends, before the name", () => {
    const effect = (code: string) => [
      { effect: code, valueType: "PERCENT", value: 10, durationTurns: 3 },
    ];
    expect(
      consumableEffect({
        ...look("POTION", "Health potion"),
        effects: effect("BUFF_ATTACK"),
      }),
    ).toBe("strength");
    expect(
      itemIcon({ ...look("VIAL", "Odd vial"), effects: effect("BUFF_DEFENSE") }),
    ).toEqual(itemIcon(look("VIAL", "Protection vial")));
    expect(
      consumableEffect({
        ...look("POTION", "Mana potion"),
        effects: effect("TELEPORT"),
      }),
    ).toBe("mana");
    expect(consumableEffect({ ...look("POTION", "Mana potion"), effects: [] })).toBe(
      "mana",
    );
  });

  it("draws the flasks as flasks, apart from the potions of the same liquid", () => {
    const giving = (code: string) => [
      { effect: code, valueType: "PERCENT", value: 40, durationTurns: 0 },
    ];
    const life = itemIcon({
      ...look("POTION", "Life Flask"),
      effects: giving("RESTORE_HP"),
    });
    const moonlight = itemIcon({
      ...look("POTION", "Moonlight Flask"),
      effects: giving("RESTORE_MANA"),
    });
    const potion = itemIcon({
      ...look("POTION", "Health potion"),
      effects: giving("RESTORE_HP"),
    });

    expect(life).toEqual({ column: 0, row: itemIcon(look("VIAL", "Odd vial")).row });
    expect(moonlight).toEqual({ column: 1, row: life.row });
    expect(potion).toEqual({ column: 0, row: potion.row });
    expect(potion.row).not.toBe(life.row);
  });

  it("shows a bag for a type it does not know", () => {
    expect(itemIcon(look("SADDLE"))).toEqual({ column: 4, row: 14 });
  });
});
