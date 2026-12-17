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
  name: "Fighter",
  level: 1,
  spriteKey: side === "Hero" ? "hero" : "cave-goblin",
  hp: 50,
  maxHp: 50,
  mana: side === "Hero" ? 20 : 0,
  maxMana: side === "Hero" ? 20 : 0,
  attack: 10,
  defense: 5,
  speed: 5,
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

/** The gauges of a mounted fighter: their classes and how full they are. */
const gauges = (side: Combatant["side"], hp: number, mana = 0) =>
  mount(CombatFighter, {
    props: {
      combatant: combatant(side),
      sprite: side === "Hero" ? HERO_BOX : monsterSprite("cave-goblin"),
      hp,
      mana,
      x: 0,
      y: 0,
      stance: "idle",
      facesBack: false,
      isTurn: false,
      isTargetable: false,
      floating: [],
    },
    global: { stubs: { CombatHeroSprite: true } },
  })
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
});
