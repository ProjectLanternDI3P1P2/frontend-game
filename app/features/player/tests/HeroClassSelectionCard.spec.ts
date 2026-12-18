import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import HeroClassSelectionCard from "../components/HeroClassSelectionCard.vue";
import type { HeroClassOption } from "../types";

const mage: HeroClassOption = {
  code: "mage",
  label: "Mage",
  description: "Bends the arcane.",
  baseHealth: 45,
};

const card = (heroClass: Partial<HeroClassOption>) =>
  mount(HeroClassSelectionCard, {
    props: { heroClass: { ...mage, ...heroClass }, selected: false },
    global: { stubs: { HeroSprite: true } },
  });

describe("HeroClassSelectionCard", () => {
  it("shows the starting HP and mana of the class, not its base health", () => {
    const text = card({ startingHealth: 99, startingMana: 60 }).text();

    expect(text).toContain("Starting HP 99 · MP 60");
    expect(text).not.toContain("45");
  });

  it("leaves out a mana of 0", () => {
    expect(card({ startingHealth: 156, startingMana: 0 }).get("small").text()).toBe(
      "Starting HP 156",
    );
  });

  it("shows nothing when Player does not send the starting values", () => {
    expect(card({}).find("small").exists()).toBe(false);
  });

  it("shows nothing for an unknown class, whose starting values are null", () => {
    expect(
      card({ startingHealth: null, startingMana: null }).find("small").exists(),
    ).toBe(false);
  });
});
