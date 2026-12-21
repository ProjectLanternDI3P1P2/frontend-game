import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInventoryApi } from "../api/inventoryApi";
import ChestLootModal from "../components/ChestLootModal.vue";
import type { ChestLootInteraction, ChestLootResult } from "../types";
import { GatewayError } from "~/shared/utils/gateway";

vi.mock("../api/inventoryApi", () => ({ useInventoryApi: vi.fn() }));

const result: ChestLootResult = {
  rewardId: "reward-id",
  dungeonRunId: "run-id",
  chestId: "chest-id",
  floor: 1,
  difficulty: "NORMAL",
  alreadyGenerated: false,
  items: [{ itemId: "item-id", name: "Health Potion", rarity: "Common", quantity: 2 }],
};

function interaction(
  overrides: Partial<ChestLootInteraction> = {},
): ChestLootInteraction {
  return {
    chestElementId: 19,
    status: "loading",
    result: null,
    errorMessage: null,
    ...overrides,
  };
}

function mountModal(value: ChestLootInteraction) {
  return mount(ChestLootModal, {
    props: { interaction: value },
    global: {
      stubs: {
        UiModal: {
          props: ["title"],
          emits: ["close"],
          template:
            '<section role="dialog" :aria-label="title"><button aria-label="Close dialog" @click="$emit(\'close\')">×</button><slot/><footer><slot name="footer"/></footer></section>',
        },
        UiButton: {
          emits: ["click"],
          template: "<button @click=\"$emit('click', $event)\"><slot/></button>",
        },
      },
    },
  });
}

describe("ChestLootModal", () => {
  it("renders loading, error/retry, and accessible saved loot states", async () => {
    const wrapper = mountModal(interaction());

    expect(wrapper.get('[role="dialog"]').attributes("aria-label")).toBe(
      "Opening chest",
    );
    expect(wrapper.get("output").text()).toContain("Generating loot");
    expect(wrapper.text()).not.toContain("Réessayer");

    await wrapper.setProps({
      interaction: interaction({ status: "error", errorMessage: "Try later." }),
    });
    expect(wrapper.get('[role="alert"]').text()).toContain("Try later.");
    await wrapper.get("footer button").trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);

    await wrapper.setProps({
      interaction: interaction({
        status: "success",
        result: { ...result, alreadyGenerated: true },
      }),
    });
    expect(wrapper.get('[role="dialog"]').attributes("aria-label")).toBe("Chest loot");
    expect(wrapper.get('[aria-label="Chest items"]').text()).toContain("Health Potion");
    expect(wrapper.get('[aria-label="Chest items"]').text()).toContain("×2");
    expect(wrapper.text()).toContain("saved loot");
    await wrapper.get('[aria-label="Close dialog"]').trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});

describe("ChestLootModal — taking the loot", () => {
  const claimChest = vi.fn();

  beforeEach(() => {
    claimChest.mockReset();
    vi.mocked(useInventoryApi).mockReturnValue({ claimChest } as never);
  });

  function mountWithHero(heroId: string | null) {
    return mount(ChestLootModal, {
      props: {
        interaction: interaction({
          status: "success",
          result: { ...result, openerHeroId: heroId },
        }),
      },
      global: {
        stubs: {
          UiModal: {
            template:
              '<section><slot/><footer><slot name="footer"/></footer></section>',
          },
          UiButton: {
            emits: ["click"],
            template: "<button @click=\"$emit('click', $event)\"><slot/></button>",
          },
        },
      },
    });
  }

  it("stages the opening, and Skip shows the loot at once", async () => {
    const wrapper = mountWithHero("hero-id");

    expect(wrapper.find(".chest-loot--charging").exists()).toBe(true);
    expect(wrapper.text()).not.toContain("Take the loot");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Skip")!
      .trigger("click");

    expect(wrapper.find(".chest-loot--done").exists()).toBe(true);
    expect(wrapper.find(".chest-loot__item--landed").exists()).toBe(true);
    expect(wrapper.text()).toContain("Take the loot");
  });

  it("puts the loot in the hero's bag, then hides the action", async () => {
    claimChest.mockResolvedValue({ alreadyEmpty: false, items: [] });
    const wrapper = mountWithHero("hero-id");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Skip")!
      .trigger("click");

    const take = wrapper.findAll("button").find((b) => b.text() === "Take the loot")!;
    await take.trigger("click");
    await flushPromises();

    expect(claimChest).toHaveBeenCalledWith("hero-id", "run-id", "chest-id");
    expect(wrapper.emitted("claimed")).toEqual([[19]]);
    expect(wrapper.text()).toContain("The loot is in your bag.");
    expect(wrapper.text()).not.toContain("Take the loot");
  });

  it("shows why the loot could not be taken", async () => {
    claimChest.mockRejectedValue(
      new GatewayError(409, {
        code: "INVENTORY_CAPACITY_INSUFFICIENT",
        message: "Full.",
      }),
    );
    const wrapper = mountWithHero("hero-id");
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Skip")!
      .trigger("click");

    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Take the loot")!
      .trigger("click");
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toContain("inventory is full");
  });

  it.each([{ alreadyClaimed: true }, { reservedForAnotherHero: true }])(
    "does not offer an unavailable chest %o",
    (flags) => {
      const wrapper = mountModal(
        interaction({
          status: "success",
          result: { ...result, openerHeroId: "hero-id", ...flags },
        }),
      );
      expect(wrapper.text()).not.toContain("Take the loot");
      expect(wrapper.text()).not.toContain("Health Potion");
    },
  );

  it("offers nothing to take without a hero", () => {
    expect(mountWithHero(null).text()).not.toContain("Take the loot");
  });
});
