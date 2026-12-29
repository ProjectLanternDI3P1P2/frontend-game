import { flushPromises, mount } from "@vue/test-utils";
import { computed, onMounted, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HeroRoster from "~/pages/players/[playerId]/heroes/index.vue";

const getProgress = vi.fn();
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({
    listHeroes: async () =>
      ["aldric", "lyra"].map((id) => ({
        id,
        name: id,
        classCode: "mage",
        level: 1,
        maximumHealth: 100,
      })),
  }),
}));
vi.mock("../api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getProgress }),
}));

vi.mock("~/features/reward/api/inventoryApi", () => ({
  useInventoryApi: () => ({
    getInventory: async (heroId: string) => ({ heroId, items: [], consumables: [] }),
  }),
}));

async function showRoster() {
  const page = mount(HeroRoster, {
    global: {
      stubs: {
        NuxtLink: { template: "<a><slot /></a>" },
        UiButton: true,
        HeroPortraitPlaceholder: true,
      },
    },
  });
  await flushPromises();
  return page;
}

describe("XP in the hero roster", () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries({
      computed,
      onMounted,
      ref,
      useHead: vi.fn(),
      definePageMeta: vi.fn(),
      useRoute: () => ({ params: { playerId: "me" } }),
    }))
      vi.stubGlobal(name, value);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("shows the XP of every hero from one request", async () => {
    getProgress.mockResolvedValue(
      ["aldric", "lyra"].map((heroId, index) => ({
        heroId,
        level: 1,
        xpIntoLevel: index,
        xpForNextLevel: 1000,
      })),
    );
    const page = await showRoster();

    expect(getProgress).toHaveBeenCalledOnce();
    expect(page.findAll(".hero-xp__points").map((points) => points.text())).toEqual([
      "0 / 1000 XP",
      "1 / 1000 XP",
    ]);
    // One level on the card, the bar's, read out by its link.
    const card = page.get(".hero-collection-card");
    expect(card.text()).not.toContain("Level");
    expect(card.get(".hero-collection-card__details").text()).toBe("100 HP");
    expect(card.attributes("aria-label")).toBe(
      "View aldric's hero sheet, level 1, 0 / 1000 XP",
    );
  });

  it("shows the heroes without a bar nor an error when the request fails", async () => {
    getProgress.mockRejectedValue(new Error("down"));
    const page = await showRoster();

    expect(page.findAll(".hero-collection-card")).toHaveLength(2);
    expect(page.get(".hero-collection-card__details").text()).toBe("Level 1, 100 HP");
    expect(page.get(".hero-collection-card").attributes("aria-label")).toBe(
      "View aldric's hero sheet, level 1",
    );
    expect(page.find(".hero-xp").exists()).toBe(false);
    expect(page.find('[role="alert"]').exists()).toBe(false);
  });
});
