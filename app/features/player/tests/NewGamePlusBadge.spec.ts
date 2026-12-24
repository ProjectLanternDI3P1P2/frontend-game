import { mount } from "@vue/test-utils";
import { computed } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import HeroCollectionCard from "../components/HeroCollectionCard.vue";
import NewGamePlusBadge from "../components/NewGamePlusBadge.vue";

afterEach(() => vi.unstubAllGlobals());

describe("NewGamePlusBadge", () => {
  it.each([
    [3, "NG+2"],
    [2, "NG+1"],
    [1, ""],
    [undefined, ""],
  ])("dungeon level %s shows '%s'", (dungeonLevel, text) => {
    const badge = mount(NewGamePlusBadge, { props: { dungeonLevel } });

    expect(badge.text()).toBe(text);
    expect(badge.find(".ui-badge").exists()).toBe(Boolean(text));
  });

  it("is read out by the link of the hero card", () => {
    vi.stubGlobal("computed", computed);
    const card = mount(HeroCollectionCard, {
      props: {
        hero: {
          id: "lyra",
          name: "Lyra",
          classCode: "mage",
          level: 5,
          dungeonLevel: 3,
          maximumHealth: 139,
          isEngagedInActiveSession: false,
          isSelected: false,
        },
        to: "/",
      },
      global: {
        stubs: {
          NuxtLink: { template: "<a><slot /></a>" },
          DungeonHall: true,
        },
      },
    });

    expect(card.get(".ui-badge").text()).toBe("NG+2");
    expect(card.attributes("aria-label")).toBe("View Lyra's hero sheet, level 5, NG+2");
  });
});
