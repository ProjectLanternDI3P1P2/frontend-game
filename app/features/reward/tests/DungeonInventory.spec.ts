import { flushPromises, mount } from "@vue/test-utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import DungeonPage from "~/pages/dungeon/[runId].vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiIconButton from "~/shared/ui/UiIconButton.vue";
import UiModal from "~/shared/ui/UiModal.vue";
import { FeedbackTone, type InventoryFeedback } from "../types";

const move = vi.fn();
const drinkPotion = vi.fn();
const getInventory = vi.fn();
const equipItem = vi.fn();
const getHeroSheet = vi.fn();
const desktopQuery = Object.assign(new EventTarget(), { matches: false });
const movementBlocked = ref(false);
const lyra = { heroId: "lyra", currentHp: 57, currentMana: null };
const run = ref();
vi.mock("~/features/dungeon/composables/useRunRecap", () => ({
  useRunRecap: () => ({
    details: ref(undefined),
    ready: ref(true),
    loading: ref(false),
    unavailable: ref([]),
    xpPending: ref(false),
  }),
}));

const potion = {
  id: "potion",
  type: "POTION",
  name: "Health potion",
  rarity: "Common",
  state: "AVAILABLE",
  quantity: 2,
  isEquipped: false,
  isReserved: false,
  effects: [{ effect: "RESTORE_HP", valueType: "FLAT", value: 25, durationTurns: 0 }],
};

vi.mock("../api/inventoryApi", () => ({
  useInventoryApi: () => ({ getInventory, equipItem }),
}));
vi.mock("../api/marketplaceApi", () => ({
  useMarketplaceApi: () => ({ listActiveListings: vi.fn().mockResolvedValue([]) }),
}));
vi.mock("~/features/player/api/playerApi", () => ({
  usePlayerApi: () => ({ getHeroSheet }),
}));
vi.mock("~/features/dungeon/audio/useDungeonAudio", () => ({
  useDungeonAudio: () => ({ startAmbience: vi.fn(), stopAmbience: vi.fn() }),
}));
vi.mock("~/features/dungeon/composables/useBoardViewport", () => ({
  useBoardViewport: () => ({}),
}));
vi.mock("~/features/dungeon/composables/useDungeonExplorer", () => ({
  useDungeonExplorer: () => ({
    run,
    loaded: ref({ floor: { rooms: [] } }),
    status: ref("ready"),
    visitedRoomIds: ref([]),
    party: ref([]),
    notice: ref(null),
    encounter: ref(null),
    chestLoot: ref(null),
    unconfirmedDrinks: ref([]),
    movementBlocked,
    start: vi.fn(),
    dispose: vi.fn(),
    loadHeroAppearance: vi.fn(),
    drinkPotion,
    move,
  }),
}));

beforeEach(() => {
  desktopQuery.matches = false;
  getHeroSheet.mockResolvedValue({
    id: "lyra",
    name: "Lyra",
    level: 7,
    dungeonLevel: 3,
    maximumHealth: 99,
    maximumMana: 24,
    attack: 20,
    speed: 10,
  });
  movementBlocked.value = false;
  run.value = {
    status: "active",
    currentFloor: 0,
    floorCount: 1,
    turn: 0,
    combatEnabled: true,
    heroes: [{ heroId: "aldric", currentHp: 3, currentMana: 3 }, lyra],
  };
  getInventory.mockResolvedValue({ heroId: "lyra", items: [], consumables: [potion] });
  for (const [name, value] of Object.entries({
    ref,
    computed,
    watch,
    onBeforeUnmount,
    onMounted,
    nextTick,
    definePageMeta: vi.fn(),
    useNuxtApp: () => ({}),
    useRuntimeConfig: () => ({}),
    useRouter: () => ({ options: { history: { state: {} } } }),
    useHead: vi.fn(),
    useRoute: () => ({ params: { runId: "run-1" }, query: {} }),
    matchMedia: () => desktopQuery,
  }))
    vi.stubGlobal(name, value);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  document.body.replaceChildren();
});

async function startDungeon(selected: string | null = "lyra") {
  const page = mount(DungeonPage, {
    attachTo: document.body,
    global: {
      components: { UiButton, UiIconButton, UiModal },
      stubs: {
        DungeonViewport: true,
        DungeonMinimap: true,
        DungeonControls: true,
        NuxtLink: true,
        AudioMuteToggle: true,
        SelectedHeroXp: true,
        EquippedHero: true,
      },
    },
  });
  page.getComponent(SelectedHeroXp).vm.$emit("selected", selected);
  await flushPromises();
  return { page, board: page.get('[role="application"]') };
}

const bag = () => document.querySelector('dialog[aria-label="Inventory"]');
const bagButton = (label: string) =>
  [...bag()!.querySelectorAll("button")].find(
    (button) => button.textContent.trim() === label,
  )!;

function selectBagItem(name: string) {
  const scroller = bag()!.querySelector('[aria-label="Inventory bags"]')!;
  const tile = scroller.querySelector<HTMLButtonElement>(`button[title="${name}"]`)!;
  vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
    new DOMRect(200, 80, 200, 200),
  );
  vi.spyOn(tile, "getBoundingClientRect").mockReturnValue(new DOMRect(210, 90, 50, 50));
  tile.click();
  return tile;
}

describe("The bag in the dungeon", () => {
  it("opens on the button with the bag and the gauges of the own hero", async () => {
    const { page } = await startDungeon();
    await page.get('[aria-keyshortcuts="I"]').trigger("click");
    await flushPromises();

    expect(getInventory).toHaveBeenCalledWith("lyra", expect.any(AbortSignal));
    expect(bag()!.querySelector("header")!.textContent).toContain("HP 57 / 99");
    expect(bag()!.querySelector("header")!.textContent).toContain("Level 7");
    expect(bag()!.textContent).toContain("Your next fight uses this equipment.");
    expect(bag()!.querySelector("a, nuxt-link-stub")).toBeNull();
    expect(page.get(".dungeon-page").attributes("inert")).toBeDefined();
    page.unmount();
  });

  it("shows level, HUD progress and gauges together below the hero on desktop", async () => {
    desktopQuery.matches = true;
    const { page, board } = await startDungeon();
    const hud = page.getComponent(SelectedHeroXp);
    const progress = {
      heroId: "lyra",
      level: 2,
      xpIntoLevel: 340,
      xpForNextLevel: 2200,
      lastCombatId: null,
      lastCombatXp: null,
    };
    hud.vm.$emit("progress", progress);
    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();

    const vitals = bag()!.querySelector(".hero-inventory-modal__vitals")!;
    const hero = bag()!.querySelector('[aria-label="Worn equipment"]')!;
    expect(hero.nextElementSibling!.contains(vitals)).toBe(true);
    expect(vitals.textContent).toContain("Level 7");
    expect(
      vitals.querySelector(".hero-xp__level .new-game-plus")?.textContent?.trim(),
    ).toBe("NG+2");
    expect(vitals.querySelector("button[aria-controls]")).toBeNull();
    expect(vitals.textContent).toContain("340 / 2200 XP");
    expect(vitals.querySelector("progress")!.getAttribute("value")).toBe("340");
    expect(vitals.querySelector("progress")!.getAttribute("max")).toBe("2200");
    expect(vitals.textContent).toContain("HP 57 / 99");
    expect(vitals.textContent).toContain("MP 24 / 24");
    expect(bag()!.textContent).not.toContain("Back to dungeon");
    expect(getHeroSheet).toHaveBeenCalledTimes(1);

    desktopQuery.matches = false;
    desktopQuery.dispatchEvent(new Event("change"));
    await flushPromises();
    expect(bag()!.querySelector("header")!.contains(vitals)).toBe(true);
    hud.vm.$emit("progress", { ...progress, xpIntoLevel: 420 });
    await nextTick();
    expect(vitals.textContent).toContain("420 / 2200 XP");
    expect(getHeroSheet).toHaveBeenCalledTimes(1);
    bag()!
      .querySelector<HTMLButtonElement>('header button[aria-label="Close dialog"]')!
      .click();
    await nextTick();
    expect(bag()).toBeNull();
    page.unmount();
  });

  it("opens on I, blocks the board, and gives the focus back on Escape", async () => {
    const { page, board } = await startDungeon();
    for (const ignored of [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { isComposing: true },
      { repeat: true },
    ])
      await board.trigger("keydown", { code: "KeyI", ...ignored });
    expect(bag()).toBeNull();

    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();
    expect(document.activeElement).toBe(bag());
    await board.trigger("keydown", { code: "ArrowRight" });
    await board.trigger("keydown", { code: "KeyB" });
    expect(move).not.toHaveBeenCalled();
    expect(document.querySelectorAll("dialog")).toHaveLength(1);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(bag()).toBeNull();
    expect(document.activeElement).toBe(board.element);
    page.unmount();
  });

  it("keeps the secondary tab up to date after a swap, with carried gauges", async () => {
    getHeroSheet.mockResolvedValue({
      id: "lyra",
      name: "Lyra",
      level: 7,
      maximumHealth: 99,
      maximumMana: 24,
      classCode: "mage",
      attack: 20,
      speed: 10,
      attributePower: { strength: 12, agility: 10, intelligence: 20, endurance: 10 },
    });
    const body = { id: "body", name: "BODY" };
    const armor = {
      ...potion,
      type: "ARMOR",
      id: "cloak",
      name: "Cloak",
      quantity: 1,
      effects: [],
      stats: [{ stat: "LIFE_STEAL", type: "FLAT", value: 6 }],
      compatibleSlots: [body],
      equippedSlots: [],
    };
    const inventory = {
      heroId: "lyra",
      items: [armor],
      consumables: [],
      activeWeaponBaseDamage: 0,
    };
    getInventory.mockResolvedValue(inventory);
    const { page, board } = await startDungeon();
    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();

    const tabs = bag()!.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[1]!.textContent).toBe("Secondary stats");
    tabs[1]!.click();
    await nextTick();
    const active = () => bag()!.querySelector(".hero-secondary-stats")!.textContent;
    expect(active()).toContain("Armor penetration1");
    expect(active()).not.toContain("Life steal");
    selectBagItem("Cloak");
    await nextTick();
    expect(
      bag()!.querySelector('[aria-label="After equipping"]')!.textContent,
    ).toContain("0% → 6%");
    getInventory.mockResolvedValue({
      ...inventory,
      items: [{ ...armor, isEquipped: true, equippedSlots: [body] }],
    });
    bagButton("Equip").click();
    await flushPromises();
    expect(tabs[1]!.getAttribute("aria-selected")).toBe("true");
    expect(active()).toContain("Life steal6%");
    expect(bag()!.textContent).toContain("HP 57 / 99");
    page.unmount();
  });

  it("updates the combat stats after equipping a ring through the slot picker", async () => {
    const first = { id: "jewelry-1", name: "JEWELRY_1" };
    const second = { id: "jewelry-2", name: "JEWELRY_2" };
    const ring = {
      ...potion,
      id: "ring",
      name: "Silver ring",
      type: "RING",
      quantity: 1,
      effects: [],
      stats: [{ stat: "ATTACK", type: "FLAT", value: 4 }],
      compatibleSlots: [first, second],
    };
    const sword = {
      ...ring,
      id: "sword",
      name: "Iron Sword",
      type: "SWORD",
      isEquipped: true,
      equippedSlots: [{ id: "hand", name: "RIGHT_HAND" }],
      compatibleSlots: [],
      stats: [
        { stat: "ATTACK", type: "FLAT", value: 2 },
        { stat: "DEFENSE", type: "FLAT", value: 5 },
        { stat: "SPEED", type: "FLAT", value: -2 },
      ],
    };
    const inventory = {
      heroId: "lyra",
      items: [sword, ring],
      consumables: [potion],
      activeWeaponBaseDamage: 8,
    };
    getInventory
      .mockResolvedValueOnce(inventory)
      .mockResolvedValueOnce(inventory)
      .mockResolvedValue({
        ...inventory,
        items: [sword, { ...ring, isEquipped: true, equippedSlots: [second] }],
      });
    const { page, board } = await startDungeon();
    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();
    const stats = bag()!.querySelector(".hero-combat-stats")!;
    expect(stats.previousElementSibling!.classList.contains("hero-gauges")).toBe(true);
    const values = () =>
      [...stats.querySelectorAll(".hero-stat-value > span:first-child")].map(
        (value) => value.textContent,
      );
    expect(values()).toEqual(["30", "5", "8"]);
    expect(
      stats.querySelector('[title="Weapon damage from Iron Sword"]')!.classList,
    ).toContain("hero-stat-value__bonus");
    expect(stats.querySelector(".hero-stat-value__penalty")!.textContent).toContain(
      "− 2",
    );
    const tile = selectBagItem("Silver ring");
    await nextTick();

    const details = bag()!.querySelector('[aria-label="Item details"]')!;
    const comparisons = details.querySelectorAll(
      '[aria-label="Currently equipped"] section',
    );
    expect([...comparisons].map((card) => card.getAttribute("aria-label"))).toEqual([
      "Jewelry 1",
      "Jewelry 2",
    ]);

    details.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await nextTick();
    expect(bag()).not.toBeNull();
    expect(bag()!.querySelector('[aria-label="Item details"]')).toBeNull();

    tile.click();
    await nextTick();
    bagButton("Equip").click();
    await nextTick();
    expect(equipItem).not.toHaveBeenCalled();
    bag()!
      .querySelector<HTMLButtonElement>('[data-equipment-slot="JEWELRY_2"]')!
      .click();
    await flushPromises();

    expect(equipItem).toHaveBeenCalledExactlyOnceWith("lyra", "ring", second.id);
    expect(values()).toEqual(["34", "5", "8"]);
    expect(getInventory).toHaveBeenCalledTimes(3); // HUD, bag, refreshed bag
    expect(bag()!.querySelector('[aria-label="Choose a jewelry slot"]')).toBeNull();
    expect(bag()!.querySelector("header")!.textContent).toContain("HP 57 / 99");
    page.unmount();
  });

  it.each([
    ["no hero is selected", null, {}],
    ["the hero is not in the run", "other", {}],
    ["the run has no fights", "lyra", { combatEnabled: false }],
  ])("has no button and no key when %s", async (_, selected, changes) => {
    run.value = { ...run.value, ...changes };
    const { page, board } = await startDungeon(selected);

    expect(page.find('[aria-keyshortcuts="I"]').exists()).toBe(false);
    await board.trigger("keydown", { code: "KeyI" });
    expect(bag()).toBeNull();
    expect(page.get(".dungeon-page").attributes("inert")).toBeUndefined();
    page.unmount();
  });

  it("closes on an encounter, even with a drink in flight, and stays closed", async () => {
    let answer!: (feedback: InventoryFeedback) => void;
    drinkPotion.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { page, board } = await startDungeon();
    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();
    selectBagItem("Health potion");
    await nextTick();
    bagButton("Drink").click();
    expect(drinkPotion).toHaveBeenCalledExactlyOnceWith("lyra", potion);

    movementBlocked.value = true;
    await flushPromises();
    expect(bag()).toBeNull();
    answer({ tone: FeedbackTone.DANGER, message: "A fight is in progress." });
    await flushPromises();
    expect(page.get('[aria-keyshortcuts="I"]').attributes("disabled")).toBeDefined();
    await board.trigger("keydown", { code: "KeyI" });
    expect(bag()).toBeNull();

    movementBlocked.value = false;
    await flushPromises();
    expect(bag()).toBeNull();
    page.unmount();
  });

  it("drinks, says what was gained, and the gauges follow the snapshot", async () => {
    drinkPotion.mockImplementation(async () => {
      run.value = { ...run.value, heroes: [{ ...lyra, currentHp: 82 }] };
      return { tone: FeedbackTone.SUCCESS, message: "Health potion: +25 HP." };
    });
    const { page, board } = await startDungeon();
    await board.trigger("keydown", { code: "KeyI" });
    await flushPromises();
    selectBagItem("Health potion");
    await nextTick();
    bagButton("Drink").click();
    await flushPromises();

    expect(bag()!.textContent).toContain("Health potion: +25 HP.");
    expect(bag()!.querySelector("header")!.textContent).toContain("HP 82 / 99");
    expect(getInventory).toHaveBeenCalledTimes(3); // HUD, bag, refreshed bag
    page.unmount();
  });
});
