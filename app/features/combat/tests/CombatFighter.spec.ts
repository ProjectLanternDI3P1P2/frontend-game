import { mount } from "@vue/test-utils";
import { computed, nextTick, ref, watch } from "vue";
import { describe, expect, it, vi } from "vitest";
import CombatFighter from "../components/CombatFighter.vue";
import { HERO_BOX, monsterSprite } from "../combatSprites";
import type { Combatant } from "../types";

vi.stubGlobal("computed", computed);
vi.stubGlobal("ref", ref);
vi.stubGlobal("watch", watch);
vi.stubGlobal("nextTick", nextTick);

const combatant = (side: Combatant["side"]): Combatant => ({
  combatantId: "fighter",
  side,
  externalId: "fighter",
  name: side === "Hero" ? "Aldric" : "Cave Goblin",
  level: 3,
  spriteKey: side === "Hero" ? "hero" : "cave-goblin",
  hp: 50,
  maxHp: 50,
  mana: side === "Hero" ? 20 : 0,
  maxMana: side === "Hero" ? 20 : 0,
  attack: 10,
  defense: 5,
  speed: 5,
  criticalChance: null,
  dodgeChance: null,
  heroDodgeChance: null,
  isDefending: false,
  effects: [],
  isKnockedOut: false,
  abilities: [],
  items: [],
  visual: {
    kind: side === "Hero" ? "hero" : "monster",
    classCode: side === "Hero" ? "mage" : null,
    appearance: null,
    spriteKey: side === "Hero" ? null : "cave-goblin",
    isBoss: false,
  },
});

const mountFighter = (
  side: Combatant["side"],
  {
    hp = 50,
    mana = 0,
    isTurn = false,
    isTargetable = false,
    criticalChance = null as number | null,
    dodgeChance = null as number | null,
    heroDodgeChance = null as number | null,
  } = {},
) =>
  mount(CombatFighter, {
    props: {
      combatant: { ...combatant(side), criticalChance, dodgeChance, heroDodgeChance },
      sprite: side === "Hero" ? HERO_BOX : monsterSprite("cave-goblin"),
      hp,
      mana,
      x: 0,
      y: 0,
      stance: "idle",
      facesBack: false,
      isTurn,
      isTargetable,
      floating: [],
    },
    global: { stubs: { CombatHeroSprite: true } },
  });

/** The gauges of a mounted fighter: their classes and how full they are. */
const gauges = (side: Combatant["side"], hp: number, mana = 0) =>
  mountFighter(side, { hp, mana })
    .findAll(".combat-fighter__gauge")
    .map((gauge) => [
      gauge.classes().at(-1),
      gauge.get(".combat-fighter__gauge-fill").attributes("style"),
    ]);

describe("CombatFighter", () => {
  it("draws health and mana over a hero, from the replayed gauges", () => {
    expect(gauges("Hero", 25, 5)).toEqual([
      ["combat-fighter__gauge--medium", "inline-size: 50%;"],
      ["combat-fighter__gauge--mana", "inline-size: 25%;"],
    ]);
  });

  it("draws health alone over a monster, which has no mana", () => {
    expect(gauges("Monster", 10)).toEqual([
      ["combat-fighter__gauge--low", "inline-size: 20%;"],
    ]);
  });

  it.each(["Hero", "Monster"] as const)("draws none over a %s knocked out", (side) => {
    expect(gauges(side, 0, 5)).toEqual([]);
  });

  it("names a monster that is not targetable, level included", () => {
    const label = mountFighter("Monster").get(".combat-fighter__label");
    expect(label.text()).toBe("Cave Goblin Lv 3");
    expect(label.attributes("aria-hidden")).toBeUndefined();
  });

  it("names a hero for the eye only: the command panel reads it out", () => {
    const label = mountFighter("Hero", { isTurn: true }).get(".combat-fighter__label");
    expect(label.text()).toBe("Aldric Lv 3");
    expect(label.find(".combat-fighter__marker").exists()).toBe(true);
    expect(label.attributes("aria-hidden")).toBe("true");
  });

  it.each(["Hero", "Monster"] as const)("no longer names a %s knocked out", (side) => {
    expect(mountFighter(side, { hp: 0 }).text()).toBe("");
  });

  it("marks a target and says its level", () => {
    const target = mountFighter("Monster", { isTargetable: true });
    expect(target.classes()).toContain("combat-fighter--targetable");
    expect(target.attributes("aria-label")).toBe(
      "Target Cave Goblin, level 3, 50 of 50 HP",
    );
  });

  describe("odds", () => {
    const both = { criticalChance: 15, dodgeChance: 8 };
    const all = { ...both, heroDodgeChance: 6 };
    const badges = (...args: Parameters<typeof mountFighter>) =>
      mountFighter(...args)
        .findAll(".combat-fighter__odd")
        .map((badge) => badge.text());

    it("shows both over a monster, critical first, and says them in words", () => {
      const odds = mountFighter("Monster", both).get(".combat-fighter__odds");

      expect(badges("Monster", both)).toEqual(["15%", "8%"]);
      expect(odds.attributes("role")).toBe("img");
      expect(odds.attributes("aria-label")).toBe("Critical 15%, dodge 8%");
    });

    it.each([
      [{ criticalChance: 15 }, "15%", "Critical 15%"],
      [{ dodgeChance: 8 }, "8%", "Dodge 8%"],
      [{ criticalChance: 0 }, "0%", "Critical 0%"],
      [{ heroDodgeChance: 6 }, "6%", "You dodge 6%"],
    ])("shows the only one known: %o", (known, badge, words) => {
      expect(badges("Monster", known)).toEqual([badge]);
      expect(
        mountFighter("Monster", known)
          .get(".combat-fighter__odds")
          .attributes("aria-label"),
      ).toBe(words);
    });

    it.each([
      ["a monster without any", "Monster", {}],
      ["a hero without any", "Hero", {}],
      ["a monster knocked out", "Monster", { ...all, hp: 0 }],
      ["a hero knocked out", "Hero", { criticalChance: 10, hp: 0 }],
    ] as const)("shows none over %s", (_, side, options) => {
      expect(mountFighter(side, options).find(".combat-fighter__odds").exists()).toBe(
        false,
      );
    });

    it("adds the hero's chance to dodge a monster as a third badge", () => {
      const odds = mountFighter("Monster", all).get(".combat-fighter__odds");

      expect(badges("Monster", all)).toEqual(["15%", "8%", "6%"]);
      expect(odds.attributes("aria-label")).toBe(
        "Critical 15%, dodge 8%, you dodge 6%",
      );
    });

    it("shows its critical chance over a hero, for the eye only like its name", () => {
      const hero = mountFighter("Hero", { criticalChance: 10, isTurn: true });
      const label = hero.get(".combat-fighter__label");

      expect(badges("Hero", { criticalChance: 10 })).toEqual(["10%"]);
      expect(label.get(".combat-fighter__odds").attributes("aria-label")).toBe(
        "Critical 10%",
      );
      expect(label.attributes("aria-hidden")).toBe("true");
      expect(label.find(".combat-fighter__marker").exists()).toBe(true);
    });

    it("says them on a target, whose label replaces its content", () => {
      const target = mountFighter("Monster", { ...all, isTargetable: true });

      expect(target.attributes("aria-label")).toBe(
        "Target Cave Goblin, level 3, 50 of 50 HP, Critical 15%, dodge 8%, you dodge 6%",
      );
    });
  });
});
