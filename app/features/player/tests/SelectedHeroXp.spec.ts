import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { computed, reactive, ref, watch } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SelectedHeroXp from "../components/SelectedHeroXp.vue";
import { clearHeroes, useHeroes } from "../composables/useHeroes";

// They all follow the same route.
enableAutoUnmount(afterEach);

const listHeroes = vi.fn();
const selectHero = vi.fn();
const getProgress = vi.fn();
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({ listHeroes, selectHero }),
}));
vi.mock("../api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getProgress }),
}));

const hero = (id: string, isSelected: boolean) => ({ id, name: id, isSelected });
const xp = (lastCombatId: string | null = null) => [
  {
    heroId: "lyra",
    level: 2,
    xpIntoLevel: 340,
    xpForNextLevel: 2200,
    lastCombatId,
    lastCombatXp: 118,
  },
];
const route = reactive({ path: "/home" });

const NuxtLink = { props: ["to"], template: '<a :href="to"><slot /></a>' };

async function show(props = {}) {
  const wrapper = mount(SelectedHeroXp, { props, global: { stubs: { NuxtLink } } });
  await flushPromises();
  return wrapper;
}

describe("SelectedHeroXp", () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries({
      computed,
      ref,
      watch,
      useRoute: () => route,
    }))
      vi.stubGlobal(name, value);
    route.path = "/home";
    clearHeroes();
    listHeroes.mockResolvedValue([hero("aldric", false), hero("lyra", true)]);
    getProgress.mockResolvedValue(xp());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("shows the name and the XP of the selected hero", async () => {
    const wrapper = await show();

    expect(getProgress.mock.calls[0]![0]).toEqual(["lyra"]);
    expect(wrapper.get(".selected-hero-xp__name").text()).toBe("lyra");
    expect(wrapper.text()).toContain("340 / 2200 XP");
  });

  it("links to the inventory of the selected hero", async () => {
    const link = (await show()).get(".selected-hero-xp__inventory");

    expect(link.text()).toBe("Inventory");
    expect(link.attributes("href")).toBe("/players/me/heroes/lyra/inventory");
  });

  it("hides the inventory link in a run, which it would leave", async () => {
    const wrapper = await show({ inventoryLink: false });

    expect(wrapper.find(".selected-hero-xp__inventory").exists()).toBe(false);
    expect(wrapper.text()).toContain("340 / 2200 XP");
  });

  it("shows nothing, and asks for no XP, without a selected hero", async () => {
    listHeroes.mockResolvedValue([hero("aldric", false)]);

    expect((await show()).find(".selected-hero-xp").exists()).toBe(false);
    expect(getProgress).not.toHaveBeenCalled();
  });

  it.each([
    ["roster", listHeroes],
    ["XP", getProgress],
  ])("shows nothing when the %s request fails", async (_, request) => {
    request.mockRejectedValue(new Error("down"));

    expect((await show()).find(".selected-hero-xp").exists()).toBe(false);
  });

  it.each([
    ["the selected hero, even without its XP", [hero("lyra", true)], "lyra"],
    ["no hero when none is selected", [hero("aldric", false)], null],
  ])("tells its parent %s", async (_, heroes, id) => {
    listHeroes.mockResolvedValue(heroes);
    getProgress.mockRejectedValue(new Error("down"));

    expect((await show()).emitted("selected")).toEqual([[id]]);
  });

  it("reads the XP again on a page change", async () => {
    await show();
    route.path = "/players/play";
    await flushPromises();

    expect(getProgress).toHaveBeenCalledTimes(2);
  });

  it("reads the roster again when a hero changes on the same page", async () => {
    const wrapper = await show();
    listHeroes.mockResolvedValue([{ ...hero("lyra", true), name: "Maëlle" }]);
    await useHeroes().refresh();
    await flushPromises();

    expect(wrapper.get(".selected-hero-xp__name").text()).toBe("Maëlle");
  });

  it("follows a hero selected on another view of the same page", async () => {
    const wrapper = await show();
    listHeroes.mockResolvedValue([hero("aldric", true), hero("lyra", false)]);
    getProgress.mockResolvedValue([{ ...xp()[0], heroId: "aldric" }]);
    await useHeroes().select("aldric");
    await flushPromises();

    expect(wrapper.get(".selected-hero-xp__name").text()).toBe("aldric");
    expect(wrapper.emitted("selected")).toEqual([["lyra"], ["aldric"]]);
  });

  it("ignores the roster of a page already left", async () => {
    let stale!: (heroes: unknown[]) => void;
    listHeroes.mockReturnValueOnce(new Promise((resolve) => (stale = resolve)));
    const wrapper = await show();
    route.path = "/players/play";
    await flushPromises();
    stale([hero("aldric", true)]);
    await flushPromises();

    expect(getProgress.mock.calls.map(([ids]) => ids)).toEqual([["lyra"]]);
    expect(wrapper.get(".selected-hero-xp__name").text()).toBe("lyra");
  });

  it("waits for the XP of the fight just left", async () => {
    vi.useFakeTimers();
    try {
      getProgress.mockResolvedValueOnce(xp("older")).mockResolvedValue(xp("fight"));
      mount(SelectedHeroXp, {
        props: { afterCombat: "fight" },
        global: { stubs: { NuxtLink } },
      });
      await vi.advanceTimersByTimeAsync(5000);

      expect(getProgress).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
