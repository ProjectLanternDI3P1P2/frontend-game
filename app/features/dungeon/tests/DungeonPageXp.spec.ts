import { flushPromises, mount } from "@vue/test-utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HeroGauges from "~/features/dungeon/components/HeroGauges.vue";
import type { DungeonRunResponse } from "~/features/dungeon/types";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import DungeonPage from "~/pages/dungeon/[runId].vue";

const runStatus = ref("active");
vi.mock("~/features/reward/api/inventoryApi", () => ({
  useInventoryApi: () => ({
    getInventory: async (heroId: string) => ({ heroId, items: [] }),
  }),
}));
vi.mock("../composables/useRunRecap", () => ({
  useRunRecap: () => ({
    details: ref(undefined),
    ready: ref(true),
    loading: ref(false),
    unavailable: ref([]),
    xpPending: ref(false),
  }),
}));
const party = ref<
  Pick<DungeonRunResponse, "heroes" | "combatEnabled" | "dungeonLevel">
>({});
vi.mock("~/features/reward/api/marketplaceApi", () => ({
  useMarketplaceApi: () => ({ listActiveListings: vi.fn() }),
}));
vi.mock("~/features/dungeon/audio/useDungeonAudio", () => ({
  useDungeonAudio: () => ({ startAmbience: vi.fn(), stopAmbience: vi.fn() }),
}));
vi.mock("~/features/dungeon/composables/useBoardViewport", () => ({
  useBoardViewport: () => ({}),
}));
vi.mock("~/features/dungeon/composables/useDungeonExplorer", () => ({
  useDungeonExplorer: () => ({
    run: computed(() => ({
      status: runStatus.value,
      currentFloor: 0,
      floorCount: 1,
      turn: 0,
      ...party.value,
    })),
    loaded: ref({ floor: { rooms: [] } }),
    status: ref("ready"),
    visitedRoomIds: ref([]),
    party: ref([]),
    notice: ref(null),
    encounter: ref(null),
    chestLoot: ref(null),
    movementBlocked: ref(false),
    start: vi.fn(),
    dispose: vi.fn(),
  }),
}));

beforeEach(() => {
  runStatus.value = "active";
  party.value = {};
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
    useRouter: () => ({
      options: { history: { state: { lanternFinishedCombat: "fight" } } },
    }),
    useHead: vi.fn(),
    useRoute: () => ({ params: { runId: "run-1" }, query: {} }),
  }))
    vi.stubGlobal(name, value);
});
afterEach(() => vi.unstubAllGlobals());

async function openPage() {
  const page = mount(DungeonPage, {
    global: {
      stubs: {
        DungeonViewport: true,
        DungeonMinimap: true,
        DungeonControls: true,
        NuxtLink: true,
        AudioMuteToggle: true,
        UiButton: true,
        UiModal: true,
        SelectedHeroXp: true,
        HeroGauges: true,
        DungeonRunOutcome: true,
      },
    },
  });
  await flushPromises();
  return page;
}

it.each([
  ["active", "fight"],
  ["lost", null],
])("in a run %s, follows the XP of the fight left: %s", async (status, followed) => {
  runStatus.value = status;
  const page = await openPage();

  expect(page.getComponent(SelectedHeroXp).props("afterCombat")).toBe(followed);
  page.unmount();
});

it("shows the NG+ rank of the run by the floor", async () => {
  party.value = { dungeonLevel: 3 };
  const page = await openPage();

  expect(page.get(".dungeon-hud__title").text()).toContain("NG+2");
  page.unmount();
});

const lyra = { heroId: "lyra", currentHp: 57, currentMana: 12 };
const aldric = { heroId: "aldric", currentHp: 3, currentMana: null };

it("shows the gauges of the player's own hero, up to date with each snapshot", async () => {
  party.value = { combatEnabled: true, heroes: [aldric, lyra] };
  const page = await openPage();
  expect(page.findComponent(HeroGauges).exists()).toBe(false);

  page.getComponent(SelectedHeroXp).vm.$emit("selected", "lyra");
  await nextTick();
  expect(page.getComponent(HeroGauges).props("hero")).toEqual(lyra);
  const sheet = {
    id: "lyra",
    name: "Lyra",
    classCode: "warrior" as const,
    level: 9,
    createdAt: "2026-01-01",
    attributes: { strength: 10, endurance: 10, agility: 10, intelligence: 10 },
    maximumHealth: 99,
    abilities: [],
  };
  page.getComponent(HeroGauges).vm.$emit("sheet", sheet);
  await nextTick();
  expect(page.getComponent(SelectedHeroXp).props("heroId")).toBe("lyra");
  expect(page.getComponent(SelectedHeroXp).props("heroSheet")).toEqual(sheet);

  const healed = { ...lyra, currentHp: 82 };
  party.value = { combatEnabled: true, heroes: [aldric, healed] };
  await nextTick();
  expect(page.getComponent(HeroGauges).props("hero")).toEqual(healed);
  page.unmount();
});

it.each([
  ["no hero is selected", { combatEnabled: true, heroes: [lyra] }, null],
  ["the hero is not in the run", { combatEnabled: true, heroes: [aldric] }, "lyra"],
  ["the run names no hero", { combatEnabled: true }, "lyra"],
  ["the run has no fights", { combatEnabled: false, heroes: [lyra] }, "lyra"],
])("shows no gauge when %s", async (_, runParty, selected) => {
  party.value = runParty;
  const page = await openPage();
  page.getComponent(SelectedHeroXp).vm.$emit("selected", selected);
  await nextTick();

  expect(page.findComponent(HeroGauges).exists()).toBe(false);
  expect(page.find(".dungeon-page__hud").exists()).toBe(true);
  page.unmount();
});
