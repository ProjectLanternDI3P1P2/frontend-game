import { describe, expect, it } from "vitest";
import {
  HERO_CATALOGUE,
  heroCombatPage,
  heroCombatPieces,
  heroSheetUrl,
} from "~/features/player/appearance";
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
  it.each([
    ["BOW", "shortbow", "bo01", "pBOW2", 15],
    ["BOW", "longbow", "bo02", "pBOW2", 16],
    ["BOW", "recurve-bow", "bo03", "pBOW2", 17],
    ["SPEAR", "hunting-spear", "sp01", "pPOL2", 18],
    ["SPEAR", "sentinel-pike", "sp02", "pPOL2", 19],
    ["HALBERD", "halberd", "hb01", "pPOL2", 20],
  ])(
    "uses the complete %s/%s stance and its icon",
    (type, visualKey, style, page, row) => {
      for (const rarity of RARITIES) {
        const item = { ...look(type, "Translated name", rarity), visualKey };
        const gear = heroGear([item, look("ARMOR"), look("SHIELD")]);
        expect(wornPiece(item)?.piece.style).toBe(style);
        expect(itemIcon(item)).toEqual({
          column: wornPiece(item)!.piece.variant - 1,
          row,
        });
        expect(heroCombatPage(gear)).toBe(page);
        const layers = heroCombatPieces(
          "warrior",
          { skinTone: 10, hairStyle: "dap1", hairColor: 13 },
          gear,
        );
        for (const { slot, piece } of layers)
          expect(heroSheetUrl(heroCombatPage(gear), slot, piece)).toBeTruthy();
        const offhand = layers.find((layer) => layer.slot === "shield");
        if (style === "bo01") expect(offhand?.piece.style).toBe(gear.shield?.style);
        else if (page === "pBOW2") expect(offhand?.piece.style).toBe("qv01");
        else expect(offhand).toBeUndefined();
      }
    },
  );

  it.each([
    ["WEAPON", "sword", "sw01"],
    ["WEAPON", "twinblade", "sw02"],
    ["WEAPON", "axe", "ax01"],
    ["WEAPON", "mace", "mc01"],
    ["WEAPON", "wand", "wand"],
    ["SHIELD", "buckler", "sh01"],
    ["SHIELD", "guard-shield", "sh02"],
    ["SHIELD", "ward-shield", "sh03"],
    ["ARMOR", "forester-tunic", "fstr"],
    ["ARMOR", "traveler-garb", "pfpn"],
  ])("keeps the %s/%s artwork when its name changes", (type, visualKey, style) => {
    for (const rarity of RARITIES) {
      const item = { ...look(type, "Before", rarity), visualKey };
      const renamed = { ...item, name: "Un nom entièrement différent" };
      expect(wornPiece(item)?.piece.style).toBe(style);
      expect(itemIcon(item)).toEqual(itemIcon(renamed));
      const { slot, piece } = wornPiece(item)!;
      expect(heroSheetUrl("pONE2", slot, piece)).toBeTruthy();
    }
  });

  it("ignores unknown keys and keys belonging to another equipment category", () => {
    const sword = look("SWORD");
    expect(wornPiece({ ...sword, visualKey: "ward-shield" })).toEqual(wornPiece(sword));
    expect(wornPiece({ ...sword, visualKey: "does-not-exist" })).toEqual(
      wornPiece(sword),
    );
  });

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

  it("keeps a sapphire on the same cell in all five rarities", () => {
    for (const rarity of RARITIES)
      expect(
        itemIcon({
          ...look("AMULET", "Pendant", rarity),
          visualKey: "amulet-sapphire",
        }),
      ).toEqual({ row: 11, column: 2 });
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
