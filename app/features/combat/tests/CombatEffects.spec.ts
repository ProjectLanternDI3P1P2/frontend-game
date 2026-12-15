import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import CombatEffects from "../components/CombatEffects.vue";
import type { FighterEffect } from "../types";

const effect = (overrides: Partial<FighterEffect>): FighterEffect => ({
  id: "effect-1",
  name: "Vial of Rage",
  kind: "Buff",
  remainingTurns: 3,
  ...overrides,
});
const texts = (effects: FighterEffect[]) =>
  mount(CombatEffects, { props: { effects, owner: "Aldric" } })
    .findAll("li")
    .map((item) => item.text().replace(/\s+/g, " "));

describe("CombatEffects", () => {
  it("shows the kind, the name and the turns left of each effect", () => {
    expect(
      texts([
        effect({}),
        effect({ id: "effect-2", name: "Curse", kind: "Debuff", remainingTurns: 1 }),
      ]),
    ).toEqual(["▲Buff: Vial of Rage 3 turns left", "▼Debuff: Curse 1 turn left"]);
  });

  it("shows no duration for an effect that does not wear off", () => {
    expect(texts([effect({ kind: "StatusEffect", remainingTurns: null })])).toEqual([
      "●Status effect: Vial of Rage",
    ]);
  });

  it("still shows an effect whose kind the screen does not know", () => {
    expect(texts([effect({ kind: "Aura" as FighterEffect["kind"] })])).toEqual([
      "●Status effect: Vial of Rage 3 turns left",
    ]);
  });
});
