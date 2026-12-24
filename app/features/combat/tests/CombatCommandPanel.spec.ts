import { mount } from "@vue/test-utils";
import { computed } from "vue";
import { describe, expect, it, vi } from "vitest";
import CombatCommandPanel from "../components/CombatCommandPanel.vue";
import type { Combatant, FightResponse } from "../types";

vi.stubGlobal("computed", computed);

const hero: Combatant = {
  combatantId: "aldric",
  side: "Hero",
  externalId: "hero-1",
  name: "Aldric",
  level: 1,
  spriteKey: "hero",
  hp: 50,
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
  isKnockedOut: false,
  abilities: [],
  items: [],
  visual: {
    kind: "hero",
    classCode: "warrior",
    appearance: null,
    spriteKey: null,
    isBoss: false,
  },
};

const fight = (encounter: FightResponse["encounter"]): FightResponse => ({
  fightId: "f",
  dungeonRunId: "r",
  status: "Active",
  encounter,
  floor: 1,
  round: 1,
  turn: 1,
  activeCombatantId: hero.combatantId,
  upcomingTurns: [],
  heroes: [hero],
  monsters: [],
  events: [],
  encounterId: "e",
  deadlineUtc: null,
  timeMaxSeconds: 30,
});

describe("CombatCommandPanel", () => {
  it.each(["Ordinary", "SubBoss", "Boss"] as const)(
    "offers no way to flee a %s fight",
    (encounter) => {
      const panel = mount(CombatCommandPanel, {
        props: {
          fight: fight(encounter),
          gauges: {},
          hero,
          shownTurnId: hero.combatantId,
          step: { kind: "root" },
          busy: false,
          log: [],
        },
      });

      const commands = panel.findAll("button").map((button) => button.text());

      expect(commands).toEqual(["Fight"]);
    },
  );

  it("colours a hero's health by what is left, from the replayed gauges", () => {
    const panel = mount(CombatCommandPanel, {
      props: {
        fight: fight("Ordinary"),
        gauges: { [hero.combatantId]: { hp: 10, mana: 20 } },
        hero,
        shownTurnId: hero.combatantId,
        step: { kind: "root" },
        busy: false,
        log: [],
      },
    });

    const health = panel.get('meter[aria-label="Aldric health"]');

    expect(health.attributes("value")).toBe("10");
    expect(panel.get(".combat-panel__bar").classes()).toContain(
      "combat-panel__bar--low",
    );
  });

  it("reads out the level of a hero, hidden from screen readers on the board", () => {
    const panel = mount(CombatCommandPanel, {
      props: {
        fight: fight("Ordinary"),
        gauges: {},
        hero,
        shownTurnId: hero.combatantId,
        step: { kind: "root" },
        busy: false,
        log: [],
      },
    });

    expect(panel.get(".combat-panel__name").text()).toBe("Aldric level 1");
  });

  it("tells what a potion gives, next to its quantity", () => {
    const owner: Combatant = {
      ...hero,
      maxHp: 99,
      items: [
        {
          itemId: "potion",
          name: "Health Potion",
          quantity: 2,
          effects: [{ kind: "RestoreHp", percent: true, value: 25, turns: 0 }],
        },
      ],
    };
    const panel = mount(CombatCommandPanel, {
      props: {
        fight: { ...fight("Ordinary"), heroes: [owner] },
        gauges: { [owner.combatantId]: { hp: 60, mana: 20 } },
        hero: owner,
        shownTurnId: owner.combatantId,
        step: { kind: "items" },
        busy: false,
        log: [],
      },
    });

    expect(panel.get("button").text()).toBe("Health Potion x2 +25 HP");
  });

  describe("with a potion that would be wasted and a useful one", () => {
    const potion = (kind: "RestoreHp" | "RestoreMana", name: string) => ({
      itemId: name,
      name,
      quantity: 1,
      effects: [{ kind, percent: true, value: 50, turns: 0 }],
    });
    const heal = potion("RestoreHp", "Health Potion");
    const ether = potion("RestoreMana", "Ether");
    const open = (items: Combatant["items"], step: "root" | "items") => {
      const owner = { ...hero, items };
      return mount(CombatCommandPanel, {
        props: {
          fight: { ...fight("Ordinary"), heroes: [owner] },
          gauges: { [owner.combatantId]: { hp: 50, mana: 5 } },
          hero: owner,
          shownTurnId: owner.combatantId,
          step: { kind: step },
          busy: false,
          log: [],
        },
      });
    };

    it("keeps the blocked one reachable with its reason, but deaf to clicks", async () => {
      const panel = open([heal, ether], "items");
      const blocked = panel.get("button");

      expect(blocked.text()).toContain("HP already full");
      expect(blocked.attributes("aria-disabled")).toBe("true");
      expect(blocked.attributes("disabled")).toBeUndefined();

      await blocked.trigger("click");
      expect(panel.emitted("item")).toBeUndefined();
    });

    it("sends the useful one", async () => {
      const panel = open([heal, ether], "items");
      const usable = panel.findAll("button")[1]!;

      expect(usable.attributes("aria-disabled")).toBe("false");

      await usable.trigger("click");
      expect(panel.emitted("item")).toEqual([[ether]]);
    });

    it("still offers the bag when nothing in it can be used", () => {
      const commands = open([heal], "root").findAll("button");

      expect(commands.map((button) => button.text())).toEqual(["Fight", "Object"]);
    });

    it("offers no bag to a hero who carries nothing", () => {
      const commands = open([], "root").findAll("button");

      expect(commands.map((button) => button.text())).toEqual(["Fight"]);
    });
  });
});
