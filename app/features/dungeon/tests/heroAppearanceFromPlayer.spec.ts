import { describe, expect, it } from "vitest";
import {
  CLASS_GEAR,
  DEFAULT_HERO_APPEARANCE,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  heroCombatPieces,
  heroSheetUrl,
} from "~/features/player/appearance";
import {
  heroAppearanceFromPlayer,
  heroLayers,
  isKnownPlayerAppearance,
  type HeroAppearance,
} from "../tiles/hero";
import { heroGear } from "~/features/player/equipmentLook";
import type { Direction } from "../types";

const FACINGS: Direction[] = ["south", "north", "east", "west"];

/** The file name at the end of a sheet's URL. */
const fileOf = (url: string) => url.split("/").at(-1)!.split("?")[0]!;

/** The file names of the sheets the viewport stacks, back to front. */
function sheetsOf(appearance: HeroAppearance, facing: Direction = "south"): string[] {
  return heroLayers(appearance, facing)
    .sort((a, b) => a.depth - b.depth)
    .map(({ sheet }) => fileOf(sheet));
}

/** The body and hair the viewport draws, as Player's codes. */
function lookOf(appearance: HeroAppearance) {
  return {
    skinTone: appearance.body.variant,
    hairStyle: appearance.hair?.style ?? "bald",
    hairColor: appearance.hair?.variant ?? null,
  };
}

describe("heroAppearanceFromPlayer", () => {
  it.each([
    ["BOW", "longbow", "pBOW2"],
    ["SPEAR", "sentinel-pike", "pPOL2"],
    ["HALBERD", "halberd", "pPOL2"],
  ])(
    "keeps every %s layer on its weapon's page when moving in any direction",
    (type, visualKey, page) => {
      const hero = heroAppearanceFromPlayer({ classCode: "warrior", skinTone: 7 }, [
        { type, visualKey, name: "Renamed weapon", rarity: "Legendary" },
        {
          type: "SHIELD",
          visualKey: "buckler",
          name: "Old saved shield",
          rarity: "Rare",
        },
      ]);
      expect(hero.stance).toBe(page);
      for (const facing of FACINGS) {
        const layers = heroLayers(hero, facing);
        expect(layers.length).toBeGreaterThan(2);
        for (const layer of layers) {
          expect(layer.sheet).toContain(`_${page}_`);
          expect(layer.depth).toBeGreaterThanOrEqual(0);
        }
      }
      expect(hero.shield?.style ?? null).toBe(page === "pBOW2" ? "qv01" : null);
    },
  );

  it("draws the skin and hair chosen in the hero editor", () => {
    const appearance = heroAppearanceFromPlayer({
      skinTone: 7,
      hairStyle: "dap1",
      hairColor: 12,
    });

    expect(lookOf(appearance)).toEqual({
      skinTone: 7,
      hairStyle: "dap1",
      hairColor: 12,
    });
    const sheets = sheetsOf(appearance);
    expect(sheets.some((sheet) => sheet.includes("_0bas_humn_v07"))).toBe(true);
    expect(sheets.some((sheet) => sheet.includes("_4har_dap1_v12"))).toBe(true);
  });

  it("uses the current equipment in the same sprite layers as combat", () => {
    const look = { classCode: "mage", skinTone: 8, hairStyle: "bald" } as const;
    const items = [
      { type: "ARMOR", name: "Rare armor", rarity: "rare" },
      { type: "SHIELD", name: "Defender", rarity: "epic" },
      { type: "SWORD", name: "Moonblade", rarity: "legendary" },
      { type: "RING", name: "Band", rarity: "mythic" },
    ];
    const appearance = heroAppearanceFromPlayer(look, items);

    expect(appearance.weapon).toEqual({ style: "sw01", variant: 5 });
    expect(appearance.jewels).toEqual(["#f48686"]);
    expect(sheetsOf(appearance)).toEqual(
      heroCombatPieces(look.classCode, look, heroGear(items)).map(({ slot, piece }) =>
        fileOf(heroSheetUrl("pONE2", slot, piece)),
      ),
    );
    expect(heroAppearanceFromPlayer(look, [])).toMatchObject({
      outfit: { style: "undi", variant: 1 },
      weapon: null,
      shield: null,
    });
  });

  it.each([
    [
      "warrior",
      [
        "char_a_pONE2_0bas_humn_v07",
        "char_a_pONE2_1out_undi_v01",
        "char_a_pONE2_4har_dap1_v12",
        "char_a_pONE2_6tla_sw01_v01",
        "char_a_pONE2_7tlb_sh01_v01",
      ],
    ],
    [
      "shaman",
      [
        "char_a_pONE2_0bas_humn_v07",
        "char_a_pONE2_1out_undi_v01",
        "char_a_pONE2_5hat_pfht_v04",
        "char_a_pONE2_6tla_mc01_v01",
      ],
    ],
    [
      "mage",
      [
        "char_a_pONE2_0bas_humn_v07",
        "char_a_pONE2_1out_undi_v01",
        "char_a_pONE2_5hat_pnty_v01",
        "char_a_pONE2_6tla_wand_v01",
      ],
    ],
  ] as const)(
    "wears and holds what a %s has in a fight, and nothing else",
    (classCode, expected) => {
      const look = { skinTone: 7, hairStyle: "dap1", hairColor: 12 } as const;
      const sheets = sheetsOf(heroAppearanceFromPlayer({ ...look, classCode }));

      expect(sheets.map((sheet) => sheet.split(/[.-]/)[0])).toEqual(expected);
      // The very list the combat board draws from.
      expect(sheets.toSorted()).toEqual(
        heroCombatPieces(classCode, look)
          .map(({ slot, piece }) => fileOf(heroSheetUrl("pONE2", slot, piece)))
          .toSorted(),
      );
    },
  );

  it.each([undefined, null, "paladin"])(
    "holds the warrior's gear, as in a fight, for the class %s",
    (classCode) => {
      const appearance = heroAppearanceFromPlayer({ classCode });
      expect(appearance).toMatchObject({ hat: null, ...CLASS_GEAR.warrior });
    },
  );

  it("draws a bald hero without any hair layer", () => {
    const appearance = heroAppearanceFromPlayer({
      skinTone: 4,
      hairStyle: "bald",
      hairColor: null,
    });

    expect(appearance.hair).toBeNull();
    for (const facing of FACINGS) {
      expect(heroLayers(appearance, facing).map(({ slot }) => slot)).not.toContain(
        "hair",
      );
    }
  });

  it.each([
    ["no look at all", null],
    ["an undefined look", undefined],
    ["an empty look", {}],
  ])("falls back to the default look for %s", (_case, chosen) => {
    const appearance = heroAppearanceFromPlayer(chosen);
    const { gender: _gender, ...bodyAndHair } = DEFAULT_HERO_APPEARANCE;
    expect(lookOf(appearance)).toEqual(bodyAndHair);
    expect(appearance.outfit.style).toBe("undi");
  });

  it("draws the gender chosen in the hero editor", () => {
    const look = { classCode: "warrior", skinTone: 1, hairStyle: "bob1", hairColor: 1 };

    expect(
      sheetsOf(heroAppearanceFromPlayer({ ...look, gender: "male" })),
    ).toContainEqual(expect.stringContaining("_1out_boxr_v01"));
    expect(
      sheetsOf(heroAppearanceFromPlayer({ ...look, gender: "female" })),
    ).toContainEqual(expect.stringContaining("_1out_undi_v01"));
  });

  it.each([
    [
      "an unknown skin tone",
      { skinTone: 99, hairStyle: "dap1", hairColor: 4 },
      "skinTone",
    ],
    [
      "a skin tone sent as text",
      { skinTone: "3", hairStyle: "dap1", hairColor: 4 },
      "skinTone",
    ],
    [
      "an unknown hair style",
      { skinTone: 3, hairStyle: "mohawk", hairColor: 4 },
      "hairStyle",
    ],
    [
      "an unknown hair colour",
      { skinTone: 3, hairStyle: "dap1", hairColor: 0 },
      "hairColor",
    ],
    [
      "no hair colour for a haired hero",
      { skinTone: 3, hairStyle: "dap1", hairColor: null },
      "hairColor",
    ],
  ] as const)(
    "replaces only the part it cannot draw, for %s",
    (_case, chosen, wrongField) => {
      const look = lookOf(heroAppearanceFromPlayer(chosen));
      const expected = { skinTone: 3, hairStyle: "dap1", hairColor: 4 };

      expect(look).toEqual({
        ...expected,
        [wrongField]: DEFAULT_HERO_APPEARANCE[wrongField],
      });
    },
  );

  it("draws every look the hero editor offers, for every class and facing", () => {
    // Guards the two catalogues (Player's editor, the dungeon's sheets) against drifting apart:
    // `heroSheetUrl` throws on a sheet that does not exist.
    for (const classCode of Object.keys(CLASS_GEAR)) {
      for (const tone of SKIN_TONES) {
        for (const style of HAIR_STYLES) {
          for (const color of HAIR_COLORS) {
            const appearance = heroAppearanceFromPlayer({
              classCode,
              skinTone: tone.value,
              hairStyle: style.value,
              hairColor: style.value === "bald" ? null : color.value,
            });
            for (const facing of FACINGS) {
              expect(() => heroLayers(appearance, facing)).not.toThrow();
            }
          }
        }
      }
    }
  });
});

describe("isKnownPlayerAppearance", () => {
  it("accepts a look made only of codes the client can draw", () => {
    expect(
      isKnownPlayerAppearance({
        classCode: "warrior",
        skinTone: 10,
        hairStyle: "bob1",
        hairColor: 13,
      }),
    ).toBe(true);
    expect(
      isKnownPlayerAppearance({
        classCode: "warrior",
        skinTone: 1,
        hairStyle: "bald",
        hairColor: null,
      }),
    ).toBe(true);
  });

  it("accepts both genders, and a look sent before the gender existed", () => {
    const look = { classCode: "warrior", skinTone: 1, hairStyle: "bob1", hairColor: 1 };
    for (const gender of ["female", "male", null, undefined]) {
      expect(isKnownPlayerAppearance({ ...look, gender })).toBe(true);
    }
    expect(isKnownPlayerAppearance({ ...look, gender: "other" })).toBe(false);
  });

  it.each([
    ["no look", null],
    ["an empty look", {}],
    ["no class", { skinTone: 1, hairStyle: "bob1", hairColor: 1 }],
    [
      "an unknown class",
      { classCode: "paladin", skinTone: 1, hairStyle: "bob1", hairColor: 1 },
    ],
    [
      "an unknown skin tone",
      { classCode: "warrior", skinTone: 11, hairStyle: "bob1", hairColor: 1 },
    ],
    [
      "an unknown hair style",
      { classCode: "warrior", skinTone: 1, hairStyle: "BOB1", hairColor: 1 },
    ],
    [
      "an unknown hair colour",
      { classCode: "warrior", skinTone: 1, hairStyle: "bob1", hairColor: 14 },
    ],
  ])("rejects %s", (_case, chosen) => {
    expect(isKnownPlayerAppearance(chosen)).toBe(false);
  });
});
