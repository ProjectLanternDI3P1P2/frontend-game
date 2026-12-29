import { flushPromises, mount } from "@vue/test-utils";
import { computed, onMounted, ref, type Ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HeroSheetPage from "~/pages/players/[playerId]/heroes/[heroId]/index.vue";
import HeroRenameModal from "../components/HeroRenameModal.vue";
import { clearHeroes } from "../composables/useHeroes";
import type { HeroSheet } from "../types";

const getHeroSheet = vi.fn();
const listHeroes = vi.fn();
const selectHero = vi.fn();
const state = new Map<string, Ref<unknown>>();
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({
    getHeroSheet,
    selectHero,
    listHeroes,
    listHeroClasses: async () => [],
  }),
}));
vi.mock("../api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getProgress: async () => [] }),
}));

const sheet: HeroSheet = {
  id: "lyra",
  name: "Lyra",
  classCode: "mage",
  level: 5,
  createdAt: "2026-12-01T00:00:00Z",
  attributes: { strength: 1, endurance: 1, agility: 1, intelligence: 1 },
  maximumHealth: 139,
  abilities: [],
};

async function showSheet(hero: HeroSheet) {
  getHeroSheet.mockResolvedValue(hero);
  const page = mount(HeroSheetPage, {
    global: {
      stubs: {
        NuxtLink: true,
        UiButton: true,
        UiNotice: true,
        DungeonHall: true,
        EquippedHero: true,
        HeroEquipmentPreview: true,
        HeroDeletionModal: true,
        HeroRenameModal: true,
        HeroXpBar: true,
        ItemIcon: true,
      },
    },
  });
  await flushPromises();
  return page;
}

/** The identity panel as "term: value" lines. */
const identity = (page: Awaited<ReturnType<typeof showSheet>>) =>
  page
    .get(".hero-detail__identity dl")
    .findAll("div")
    .map((row) => `${row.get("dt").text()}: ${row.get("dd").text()}`);

describe("Hero sheet stats", () => {
  beforeEach(() => {
    clearHeroes();
    listHeroes.mockResolvedValue([]);
    for (const [name, value] of Object.entries({
      computed,
      onMounted,
      ref,
      useHead: vi.fn(),
      definePageMeta: vi.fn(),
      navigateTo: vi.fn(),
      useRoute: () => ({ params: { playerId: "me", heroId: "lyra" } }),
      useState: (key: string, init: () => unknown) => {
        if (!state.has(key)) state.set(key, ref(init()));
        return state.get(key);
      },
    }))
      vi.stubGlobal(name, value);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    state.clear();
  });

  it("shows health, mana, attack and speed next to the level", async () => {
    const page = await showSheet({ ...sheet, maximumMana: 84, attack: 28, speed: 20 });

    expect(identity(page)).toEqual([
      "Class: Mage",
      "Level: 5",
      "Health: 139 HP",
      "Mana: 84 MP",
      "Attack: 28",
      "Speed: 20",
      "Created: 01/12/2026",
    ]);
  });

  it("shows nothing of the stats Player does not send", async () => {
    const page = await showSheet(sheet);

    expect(identity(page)).toEqual([
      "Class: Mage",
      "Level: 5",
      "Health: 139 HP",
      "Created: 01/12/2026",
    ]);
  });

  it("shows the renamed hero again, even after a failed selection", async () => {
    const page = await showSheet(sheet);
    selectHero.mockRejectedValue(new Error("down"));
    await page.get('[aria-label="Select this hero"]').trigger("click");
    await flushPromises();
    expect(page.find(".hero-detail__identity").exists()).toBe(false);

    getHeroSheet.mockResolvedValue({ ...sheet, name: "Maëlle" });
    page.getComponent(HeroRenameModal).vm.$emit("renamed", "Maëlle");
    await flushPromises();

    expect(page.find(".hero-detail__identity").exists()).toBe(true);
    expect(page.get("h1").text()).toBe("Maëlle");
    expect(getHeroSheet).toHaveBeenCalledTimes(2);
    expect(state.get("toasts")!.value).toMatchObject([{ title: "Hero renamed" }]);
    // The header shows the same list: the rename reads it again.
    expect(listHeroes).toHaveBeenCalledTimes(2);
  });
});
