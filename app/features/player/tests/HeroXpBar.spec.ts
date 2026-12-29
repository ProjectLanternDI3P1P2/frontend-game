import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import HeroXpBar from "../components/HeroXpBar.vue";

const progress = {
  heroId: "aldric",
  level: 2,
  xpIntoLevel: 340,
  xpForNextLevel: 2200,
  lastCombatId: null,
  lastCombatXp: null,
};

describe("HeroXpBar", () => {
  it.each([false, true])("says the level and the XP, compact: %s", (compact) => {
    const bar = mount(HeroXpBar, { props: { progress, compact } });

    expect(bar.get(".hero-xp__level").text()).toBe("Lv 2");
    expect(bar.get(".hero-xp__points").text()).toBe("340 / 2200 XP");
    expect(bar.get(".hero-xp__bar").classes()).toContain("ui-progress--framed");
    expect(bar.classes("hero-xp--compact")).toBe(compact);
    expect(bar.get("progress").attributes()).toMatchObject({
      value: "340",
      max: "2200",
    });
  });
});
