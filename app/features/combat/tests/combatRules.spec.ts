import { describe, expect, it } from "vitest";
import {
  abilityStyle,
  activeHero,
  applyEvent,
  describeEvent,
  describeItem,
  gaugesOf,
  groupIntoBeats,
  hpTone,
  isHeavyHit,
  itemBlockReason,
  nextRoundOrder,
  targetsFor,
} from "../combatRules";
import type { Combatant, FightEvent, FightResponse, ItemEffect } from "../types";

const combatant = (id: string, side: Combatant["side"], hp = 50): Combatant => ({
  combatantId: id,
  side,
  externalId: id,
  name: id,
  level: 1,
  spriteKey: side === "Hero" ? "hero" : "cave-goblin",
  hp,
  maxHp: 50,
  mana: 20,
  maxMana: 20,
  attack: 10,
  defense: 5,
  speed: 5,
  criticalChance: null,
  dodgeChance: null,
  heroDodgeChance: null,
  isDefending: false,
  effects: [],
  isKnockedOut: hp === 0,
  abilities: [],
  items: [],
  visual: {
    kind: side === "Hero" ? "hero" : "monster",
    classCode: side === "Hero" ? "warrior" : null,
    appearance: null,
    spriteKey: side === "Hero" ? null : "cave-goblin",
    isBoss: false,
  },
});

const fight = (overrides: Partial<FightResponse> = {}): FightResponse => ({
  fightId: "f",
  dungeonRunId: "r",
  status: "Active",
  encounter: "Ordinary",
  floor: 1,
  round: 1,
  turn: 1,
  activeCombatantId: "aldric",
  upcomingTurns: [],
  heroes: [combatant("aldric", "Hero"), combatant("lyra", "Hero", 0)],
  monsters: [combatant("goblin", "Monster"), combatant("bat", "Monster", 0)],
  events: [],
  encounterId: "e",
  deadlineUtc: null,
  timeMaxSeconds: 30,
  ...overrides,
});

const event = (overrides: Partial<FightEvent>): FightEvent => ({
  sequence: 1,
  turn: 1,
  type: "Damaged",
  actorId: "goblin",
  targetId: "aldric",
  amount: 12,
  label: null,
  isCritical: false,
  ...overrides,
});

describe("activeHero", () => {
  it("is the hero whose turn it is", () => {
    expect(activeHero(fight())?.combatantId).toBe("aldric");
  });

  it("is nobody once the fight is over", () => {
    expect(activeHero(fight({ status: "Victory" }))).toBeUndefined();
  });
});

const traits = {
  blockChance: 20,
  blockPower: 40,
  critDamage: 150,
  magicPower: 0,
  spellCaster: false,
  initiative: 4,
  healingReceived: 20,
  effectDuration: 25,
};

describe("nextRoundOrder", () => {
  it("adds initiative to speed before breaking ties", () => {
    const slow = { ...combatant("aldric", "Hero"), speed: 3, traits };
    expect(nextRoundOrder(fight({ heroes: [slow] }))[0]).toBe("aldric");
  });
  it("orders the standing fighters fastest first, a hero before a monster as fast", () => {
    const slow = { ...combatant("aldric", "Hero"), speed: 0 };
    const quick = { ...combatant("mira", "Hero"), speed: 6 };
    const goblin = { ...combatant("goblin", "Monster"), speed: 6 };
    const wolf = { ...combatant("wolf", "Monster"), speed: 9 };
    const down = { ...combatant("bat", "Monster", 0), speed: 20 };
    const order = nextRoundOrder(
      fight({ heroes: [slow, quick], monsters: [goblin, down, wolf] }),
    );
    expect(order).toEqual(["wolf", "mira", "goblin", "aldric"]);
  });
});

describe("targetsFor", () => {
  it("offers only the monsters still standing for an attack", () => {
    expect(targetsFor(fight(), { type: "Attack" })?.map((c) => c.combatantId)).toEqual([
      "goblin",
    ]);
  });

  it("needs no target for an area ability", () => {
    const ability = {
      abilityId: "a",
      name: "Frost Nova",
      manaCost: 5,
      target: "AllEnemies" as const,
    };
    expect(targetsFor(fight(), { type: "Ability", ability })).toBeNull();
  });

  it("offers the heroes still standing for a heal", () => {
    const ability = {
      abilityId: "h",
      name: "Heal",
      manaCost: 5,
      target: "SingleAlly" as const,
    };
    expect(
      targetsFor(fight(), { type: "Ability", ability })?.map((c) => c.combatantId),
    ).toEqual(["aldric"]);
  });
});

describe("applyEvent", () => {
  it("lowers the HP of the target of a hit, never below zero", () => {
    const gauges = applyEvent(gaugesOf(fight()), event({ amount: 80 }));
    expect(gauges.aldric!.hp).toBe(0);
  });

  it("spends the mana of the caster of an ability", () => {
    const gauges = applyEvent(
      gaugesOf(fight()),
      event({ type: "AbilityUsed", actorId: "aldric", targetId: "goblin", amount: 5 }),
    );
    expect(gauges.aldric!.mana).toBe(15);
  });
});

describe("describeEvent", () => {
  it("tells who hit whom", () => {
    expect(describeEvent(event({ type: "Attacked" }), (id) => id ?? "")).toBe(
      "goblin attacks aldric.",
    );
  });

  it("keeps the start of a turn silent", () => {
    expect(describeEvent(event({ type: "TurnStarted" }), (id) => id ?? "")).toBeNull();
  });
});

describe("groupIntoBeats", () => {
  it("plays an action together with the hits, heals and knock-outs that follow it", () => {
    const beats = groupIntoBeats([
      event({ sequence: 1, type: "TurnStarted", actorId: "aldric", targetId: null }),
      event({ sequence: 2, type: "Attacked", actorId: "aldric", targetId: "goblin" }),
      event({ sequence: 3, type: "Damaged", actorId: "aldric", targetId: "goblin" }),
      event({ sequence: 4, type: "KnockedOut", actorId: "aldric", targetId: "goblin" }),
      event({ sequence: 5, type: "Victory", actorId: null, targetId: null }),
    ]);

    expect(
      beats.map((beat) => [beat.head.sequence, beat.effects.map((e) => e.sequence)]),
    ).toEqual([
      [1, []],
      [2, [3, 4]],
      [5, []],
    ]);
  });
});

describe("abilityStyle", () => {
  it("knows the abilities by code, not by the label shown", () => {
    expect(abilityStyle("mage-bolt", "SingleEnemy")).toBe("fireball");
    expect(abilityStyle("warrior-strike", "SingleEnemy")).toBe("melee");
  });

  it("falls back on what an unknown ability targets", () => {
    expect(abilityStyle("holy-light", "SingleAlly")).toBe("heal");
    expect(abilityStyle("stone-skin", "Self")).toBe("shield");
    expect(abilityStyle("whirlwind", "AllEnemies")).toBe("frost");
    expect(abilityStyle(null, undefined)).toBe("melee");
  });
});

describe("isHeavyHit", () => {
  it("shakes the board from a fifth of the target's health", () => {
    expect(isHeavyHit(20, 100)).toBe(true);
    expect(isHeavyHit(19, 100)).toBe(false);
  });
});

describe("describeItem", () => {
  const hero = { ...combatant("aldric", "Hero"), maxHp: 99, maxMana: 60 };
  const effect = (
    kind: ItemEffect["kind"],
    value: number,
    turns = 0,
    percent = true,
  ): ItemEffect => ({ kind, percent, value, turns });
  const describeEffects = (effects: ItemEffect[], owner = hero) =>
    describeItem({ itemId: "i", name: "Potion", quantity: 1, effects }, owner);

  it.each([
    ["+25 HP", effect("RestoreHp", 25)],
    ["+15 MP", effect("RestoreMana", 25)],
    ["+10 HP for 3 turns", effect("RegenHp", 10, 3)],
    ["+20% attack for 3 turns", effect("BuffAttack", 20, 3)],
    ["+20% defense for 3 turns", effect("BuffDefense", 20, 3)],
    ["+30 HP", effect("RestoreHp", 30, 0, false)],
    ["+5 attack for 1 turn", effect("BuffAttack", 5, 1, false)],
    ["", effect("Unsupported", 10)],
  ])("reads %s", (text, itemEffect) => {
    expect(describeEffects([itemEffect])).toBe(text);
  });

  it("previews healing received and duration after equipment", () => {
    expect(
      describeEffects([effect("RestoreHp", 25), effect("RegenHp", 10, 3)], {
        ...hero,
        traits,
      }),
    ).toBe("+30 HP, +12 HP for 4 turns");
  });
  it("joins several effects with a comma", () => {
    expect(
      describeEffects([effect("RestoreHp", 25), effect("BuffAttack", 20, 3)]),
    ).toBe("+25 HP, +20% attack for 3 turns");
  });

  it.each([
    [50, "+12 HP"], // 12.5
    [54, "+14 HP"], // 13.5
  ])("rounds a half to the even number, as the service: 25%% of %i", (maxHp, text) => {
    expect(describeEffects([effect("RestoreHp", 25)], { ...hero, maxHp })).toBe(text);
  });
});

describe("itemBlockReason", () => {
  const hero = combatant("aldric", "Hero"); // 50 max HP, 20 max mana
  const hurt = { hp: 49, mana: 19 };
  const full = { hp: 50, mana: 20 };
  const reason = (
    kinds: ItemEffect["kind"][],
    gauges: typeof full,
    quantity = 1,
  ): string | null =>
    itemBlockReason(
      {
        itemId: "i",
        name: "Potion",
        quantity,
        effects: kinds.map((kind) => ({ kind, percent: true, value: 25, turns: 0 })),
      },
      hero,
      gauges,
    );

  it("lets a useful item through", () => {
    expect(reason(["RestoreHp"], hurt)).toBeNull();
    expect(reason(["RestoreMana"], hurt)).toBeNull();
    expect(reason(["RegenHp"], full)).toBeNull();
    expect(reason(["RestoreHp", "BuffAttack"], full)).toBeNull();
    expect(reason(["RestoreHp", "RestoreMana"], full)).toBeNull();
  });

  it("blocks an item that ran out, before any other reason", () => {
    expect(reason(["RestoreHp"], full, 0)).toBe("None left");
  });

  it("blocks an item without effect, or with one the service refuses", () => {
    expect(reason([], full)).toBe("No usable effect");
    expect(reason(["RestoreHp", "Unsupported"], hurt)).toBe("No usable effect");
  });

  it("blocks a heal on a full gauge, from the gauge on screen", () => {
    expect(reason(["RestoreHp"], { hp: 50, mana: 0 })).toBe("HP already full");
    expect(reason(["RestoreMana"], { hp: 1, mana: 20 })).toBe("Mana already full");
  });
});

describe("hpTone", () => {
  it.each([
    [51, 100, "high"],
    [50, 100, "medium"],
    [21, 100, "medium"],
    [20, 100, "low"],
    [0, 100, "low"],
    [0, 0, "low"],
  ] as const)("reads %i of %i HP as %s", (hp, maxHp, tone) => {
    expect(hpTone(hp, maxHp)).toBe(tone);
  });
});

it("stages a passive with its strike without subtracting absorbed damage twice", () => {
  const shield = event({
    type: "PowerActivated",
    label: "Barrier",
    amount: 8,
    actorId: "h",
    targetId: "h",
  });
  const hit = event({ type: "Damaged", amount: 4, targetId: "h" });
  const beats = groupIntoBeats([event({ type: "Attacked" }), shield, hit]);
  expect(beats).toHaveLength(1);
  expect(describeEvent(shield, () => "Aldric")).toContain("absorbs 8 damage");
  const gauges = { h: { hp: 30, mana: 5 } };
  expect(applyEvent(applyEvent(gauges, shield), hit).h?.hp).toBe(26);
});
