import { shallowMount } from "@vue/test-utils";
import * as vue from "vue";
import { expect, it, vi } from "vitest";
import CombatFighter from "../components/CombatFighter.vue";
import CombatScene from "../components/CombatScene.vue";
import { useBattleStage } from "../composables/useBattleStage";
import type { Combatant, FightResponse } from "../types";

for (const name of [
  "computed",
  "ref",
  "watch",
  "nextTick",
  "onMounted",
  "onBeforeUnmount",
] as const) {
  vi.stubGlobal(name, vue[name]);
}

const hero: Combatant = {
  combatantId: "aldric",
  side: "Hero",
  externalId: "aldric",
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
    classCode: "mage",
    appearance: null,
    spriteKey: null,
    isBoss: false,
  },
};

const fight: FightResponse = {
  fightId: "f",
  dungeonRunId: "r",
  encounterId: "e",
  status: "Active",
  encounter: "Ordinary",
  floor: 1,
  round: 1,
  turn: 1,
  activeCombatantId: "aldric",
  upcomingTurns: [],
  heroes: [hero],
  monsters: [],
  events: [],
  deadlineUtc: null,
  timeMaxSeconds: 30,
};

it("shows the gauges being replayed, not the state the fight settles on", () => {
  const scene = shallowMount(CombatScene, {
    props: {
      fight,
      gauges: { aldric: { hp: 31, mana: 7 } },
      stage: useBattleStage(),
      shownTurnId: null,
      awaitingCommand: false,
      targetIds: [],
    },
  });

  expect(scene.getComponent(CombatFighter).props()).toMatchObject({ hp: 31, mana: 7 });
});
