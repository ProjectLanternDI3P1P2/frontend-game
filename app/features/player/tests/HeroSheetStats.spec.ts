import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { computed, nextTick, onMounted, ref, type Ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HeroEquipmentPreview from "~/features/reward/components/HeroEquipmentPreview.vue";
import type { InventoryItem } from "~/features/reward/types";
import HeroSheetView from "../components/HeroSheetView.vue";
import HeroRenameModal from "../components/HeroRenameModal.vue";
import { GatewayError } from "~/shared/utils/gateway";
import { campProgressKey } from "../composables/useHeroProgress";
import { clearHeroes } from "../composables/useHeroes";
import type { HeroProgress, HeroSheet } from "../types";

enableAutoUnmount(afterEach);

const getHeroSheet = vi.fn();
const getLobbyHeroSheet = vi.fn();
const getProgress = vi.fn();
const listHeroes = vi.fn();
const state = new Map<string, Ref<unknown>>();
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({
    getHeroSheet,
    getLobbyHeroSheet,
    listHeroes,
    listHeroClasses: async () => [],
  }),
}));
vi.mock("../api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getProgress }),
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

async function showSheet(
  hero: HeroSheet,
  equipment?: InventoryItem[],
  weaponBaseDamage?: number,
  settings?: { lobbyId?: string; readOnly?: boolean },
  recent = new Map<string, HeroProgress>(),
) {
  getHeroSheet.mockResolvedValue(hero);
  const page = mount(HeroSheetView, {
    props: { playerId: "me", heroId: hero.id, ...settings },
    global: {
      provide: { [campProgressKey]: recent },
      stubs: {
        NuxtLink: true,
        UiButton: true,
        UiNotice: true,
        DungeonHall: { template: "<div><slot /></div>" },
        EquippedHero: true,
        HeroEquipmentPreview: true,
        HeroDeletionModal: true,
        HeroRenameModal: true,
        ItemIcon: true,
      },
    },
  });
  await flushPromises();
  if (equipment) {
    page
      .getComponent(HeroEquipmentPreview)
      .vm.$emit("equipped", equipment, weaponBaseDamage);
    await nextTick();
  }
  return page;
}

/** The identity panel as "term: value" lines. */
const identity = (page: Awaited<ReturnType<typeof showSheet>>) =>
  page
    .get(".hero-detail__identity dl")
    .findAll("div")
    .map(
      (row) => `${row.get("dt").text()}: ${row.get("dd").text().replace(/\s+/g, " ")}`,
    );

describe("Hero sheet stats", () => {
  beforeEach(() => {
    getProgress.mockResolvedValue([]);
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

  it("displays a lobby teammate's sheet and worn items without editing controls", async () => {
    getLobbyHeroSheet.mockResolvedValue({
      hero: { ...sheet, attack: 28, speed: 20 },
      activeWeaponBaseDamage: 12,
      equipment: [
        {
          id: "ring",
          type: "RING",
          name: "Moon ring",
          rarity: "Rare",
          equippedSlots: [{ id: "jewelry", name: "JEWELRY_1" }],
          stats: [{ stat: "SPEED", value: 3, type: "FLAT" }],
        },
        {
          id: "sword",
          type: "TWO_HANDED_SWORD",
          name: "Moonblade",
          rarity: "Rare",
          equippedSlots: [
            { id: "right", name: "RIGHT_HAND" },
            { id: "left", name: "LEFT_HAND" },
          ],
          stats: [{ stat: "ATTACK", value: 4, type: "FLAT" }],
        },
      ],
    });
    const page = await showSheet(sheet, undefined, undefined, {
      lobbyId: "lobby",
      readOnly: true,
    });

    expect(getLobbyHeroSheet).toHaveBeenCalledExactlyOnceWith("lobby", sheet.id);
    expect(getHeroSheet).not.toHaveBeenCalled();
    expect(page.find('[aria-label="Rename the hero"]').exists()).toBe(false);
    expect(page.find(".hero-detail__delete").exists()).toBe(false);
    expect(identity(page)).toContain("Speed: 23 (20 + 3)");
    expect(identity(page)).toContain("Attack: 44 (28 + 12 + 4)");
    const preview = page.getComponent(HeroEquipmentPreview);
    expect(preview.props("heroId")).toBeUndefined();
    expect(preview.props("providedEquipment")?.[0]?.name).toBe("Moon ring");
    page.unmount();
  });

  it("adds weapon damage and equipped modifiers to the hero's combat stats", async () => {
    const equipment: InventoryItem[] = [
      {
        id: "armor",
        type: "ARMOR",
        name: "Steel armor",
        rarity: "Rare",
        state: "EQUIPPED",
        quantity: 1,
        isEquipped: true,
        isReserved: false,
        stats: [
          { stat: "ATTACK", value: 4, type: "FLAT" },
          { stat: "DEFENSE", value: 15, type: "FLAT" },
          { stat: "DEFENSE", value: 10, type: "PERCENT" },
          { stat: "SPEED", value: -2, type: "FLAT" },
          { stat: "SPEED", value: 25, type: "PERCENT" },
        ],
      },
      {
        id: "sword",
        type: "SWORD",
        name: "Steel sword",
        rarity: "Rare",
        state: "EQUIPPED",
        quantity: 1,
        isEquipped: true,
        isReserved: false,
        equippedSlots: [{ id: "hand", name: "RIGHT_HAND" }],
        stats: [{ stat: "ATTACK", value: 25, type: "PERCENT" }],
      },
    ];
    const page = await showSheet(
      { ...sheet, maximumMana: 84, attack: 28, speed: 20 },
      equipment,
      12,
    );

    expect(identity(page)).toEqual([
      "Attack: 55 ((28 + 12 + 4) × (100% + 25%))",
      "Defense: 17 ((0 + 15) × (100% + 10%))",
      "Speed: 23 ((20 − 2) × (100% + 25%))",
      "Created: 01/12/2026",
    ]);
    expect(page.get(".hero-xp__level").text()).toBe("Level 5");
    expect(page.find(".hero-xp progress").exists()).toBe(false);
    expect(page.get(".hero-xp [role=status]").text()).toBe("Loading XP…");
    const gauges = page.get(".hero-gauges");
    expect(gauges.findAll(".hero-gauges__label").map((label) => label.text())).toEqual([
      "HP 139 / 139",
      "MP 84 / 84",
    ]);
    expect(
      gauges.findAll("progress").map(({ element }) => [element.value, element.max]),
    ).toEqual([
      [139, 139],
      [84, 84],
    ]);
    expect(page.get(".hero-detail__panel--class h2").text()).toBe("Mage");
    const weapon = page.get('[title="Weapon damage from Steel sword"]');
    expect(weapon.text()).toBe("+ 12");
    expect(weapon.classes()).toContain("hero-stat-value__bonus");
    expect(page.get(".hero-stat-value__penalty").text()).toBe("− 2");
    expect(page.get('[title="Base stat"]').classes()).toEqual([
      "hero-stat-value__base",
    ]);
  });

  it("shows base attack while the active weapon damage is unavailable", async () => {
    const page = await showSheet({ ...sheet, attack: 28 });

    expect(identity(page)).toContain("Base attack: 28");
  });

  it("shows nothing of the stats Player does not send", async () => {
    const page = await showSheet(sheet, []);

    expect(identity(page)).toEqual(["Defense: 0", "Created: 01/12/2026"]);
    expect(page.get(".hero-gauges__label").text()).toBe("HP 139 / 139");
    expect(page.findAll(".hero-gauges__label")).toHaveLength(1);
  });

  it("shows the Player level and NG+ with XP when the levels differ", async () => {
    getProgress.mockResolvedValue([
      { heroId: sheet.id, level: 2, xpIntoLevel: 340, xpForNextLevel: 2200 },
    ]);
    const page = await showSheet({ ...sheet, dungeonLevel: 3 });

    expect(page.get(".hero-xp__level > span").text()).toBe("Level 5");
    expect(page.get(".hero-xp__level .new-game-plus").text()).toBe("NG+2");
    expect(page.get(".hero-xp__points").text()).toBe("340 / 2200 XP");
    expect(page.get(".hero-xp progress").attributes()).toMatchObject({
      value: "340",
      max: "2200",
    });
    expect(page.get(".hero-detail__identity").text()).not.toContain("XP level");
    expect(identity(page)).toEqual(["Defense: Unavailable", "Created: 01/12/2026"]);
  });

  it("shows secondary stats in the identity tabs and updates them with equipment", async () => {
    const page = await showSheet(
      { ...sheet, maximumMana: 24, attack: 20, attributePower: sheet.attributes },
      [],
      0,
    );
    const panel = page.get(".hero-detail__identity");
    const tabs = panel.findAll('[role="tab"]');
    expect(tabs.map((tab) => tab.text())).toEqual(["Combat stats", "Secondary stats"]);
    expect(page.find(".hero-detail__panels details").exists()).toBe(false);
    expect(panel.get(".hero-combat-stats").text()).toContain("Attack");
    await tabs[1]!.trigger("click");
    expect(panel.text()).toContain("No active secondary stats");
    page.getComponent(HeroEquipmentPreview).vm.$emit(
      "equipped",
      [
        {
          name: "Watch sword",
          stats: [{ stat: "ACCURACY", value: 5, type: "FLAT" }],
        },
      ],
      0,
    );
    await nextTick();
    expect(panel.get(".hero-secondary-stats dt").text()).toBe("Accuracy");
    expect(panel.get(".hero-secondary-stats dd").text()).toBe("5%");
    expect(panel.get(".hero-gauges").text()).toContain("MP 24 / 24");
    await tabs[0]!.trigger("click");
    expect(identity(page)).toContain("Created: 01/12/2026");
  });

  it("reuses only the viewed hero's camp XP across remounts and retries on demand", async () => {
    const recent = new Map<string, HeroProgress>();
    const progress = {
      heroId: sheet.id,
      level: 5,
      xpIntoLevel: 320,
      xpForNextLevel: 1000,
    };
    getProgress.mockResolvedValueOnce([progress]);
    const first = await showSheet(sheet, [], 0, undefined, recent);
    first.unmount();

    const unavailable = new GatewayError(403, {
      code: "FORBIDDEN",
      message: "Unavailable",
    });
    getProgress.mockRejectedValueOnce(unavailable);
    const second = await showSheet(sheet, [], 0, undefined, recent);
    expect(second.get(".hero-xp__points").text()).toBe("320 / 1000 XP");
    getProgress.mockResolvedValueOnce([{ ...progress, xpIntoLevel: 480 }]);
    await second.get(".hero-inventory-stats__retry").trigger("click");
    await flushPromises();
    expect(second.get(".hero-xp__points").text()).toBe("480 / 1000 XP");
    expect(second.find(".hero-inventory-stats__retry").exists()).toBe(false);
    second.unmount();

    getProgress.mockRejectedValueOnce(unavailable);
    const another = await showSheet(
      { ...sheet, id: "aldric" },
      [],
      0,
      undefined,
      recent,
    );
    expect(another.find(".hero-xp__points").exists()).toBe(false);
    expect(another.text()).toContain("XP unavailable");
  });

  it("refreshes the identity after a rename within Camp", async () => {
    const page = await showSheet({ ...sheet });
    const rename = page.get(
      '.hero-detail__portrait button[aria-label="Rename the hero"]',
    );
    expect(rename.attributes("title")).toBe("Rename the hero");
    getHeroSheet.mockResolvedValue({ ...sheet, name: "Maëlle" });
    page.getComponent(HeroRenameModal).vm.$emit("renamed", "Maëlle");
    await flushPromises();

    expect(page.find(".hero-detail__identity").exists()).toBe(true);
    expect(page.get(".hero-portrait-heading h2").text()).toBe("Maëlle");
    expect(getHeroSheet).toHaveBeenCalledTimes(2);
    expect(state.get("toasts")!.value).toMatchObject([{ title: "Hero renamed" }]);
    // The Camp roster shares this list and must see the new name.
    expect(listHeroes).toHaveBeenCalledTimes(2);
  });
});
