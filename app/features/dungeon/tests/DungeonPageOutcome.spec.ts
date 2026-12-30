import { flushPromises, mount } from "@vue/test-utils";
import * as vue from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DungeonRunOutcome from "../components/DungeonRunOutcome.vue";
import type { DungeonRunResponse } from "../types";
import fixture from "./fixtures/run-DGPEAP9GWJKZF.json";
import DungeonPage from "~/pages/dungeon/[runId].vue";
import { PLAY_PATH } from "~/features/player/lobbyClosure";

const run = vue.ref<DungeonRunResponse>({ ...fixture, status: "active" });
const replace = vi.fn().mockResolvedValue(undefined);
const startAmbience = vi.fn();
const stopAmbience = vi.fn();
const playerHub = vi.fn();
vi.mock("../composables/useRunRecap", () => ({
  useRunRecap: () => ({
    details: vue.ref(undefined),
    loading: vue.ref(false),
    unavailable: vue.ref([]),
    xpPending: vue.ref(false),
    refresh: vi.fn(),
  }),
}));
vi.mock("~/features/dungeon/audio/useDungeonAudio", () => ({
  useDungeonAudio: () => ({ startAmbience, stopAmbience }),
}));
vi.mock("~/features/player/api/playerHub", () => ({
  PlayerHubClient: vi.fn(function () {
    playerHub();
  }),
  playerHubUrl: () => "",
}));
vi.mock("~/features/player/composables/useHeroes", () => ({
  useHeroes: () => ({ heroes: vue.ref([]), load: vi.fn() }),
}));
vi.mock("~/features/reward/composables/useMarketplace", () => ({
  useMarketplace: () => ({ isOpen: vue.ref(false), close: vi.fn() }),
}));
vi.mock("~/features/dungeon/composables/useBoardViewport", () => ({
  useBoardViewport: () => ({}),
}));
vi.mock("~/features/dungeon/composables/useDungeonExplorer", () => ({
  useDungeonExplorer: () => ({
    run,
    loaded: vue.ref({ floor: { rooms: [] } }),
    status: vue.ref("ready"),
    visitedRoomIds: vue.ref([]),
    party: vue.ref([]),
    notice: vue.ref(null),
    encounter: vue.ref(null),
    chestLoot: vue.ref(null),
    movementBlocked: vue.ref(false),
    start: vi.fn(),
    dispose: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  replace.mockResolvedValue(undefined);
  run.value = { ...fixture, status: "active" };
  for (const name of [
    "ref",
    "computed",
    "watch",
    "onBeforeUnmount",
    "onMounted",
    "nextTick",
  ] as const)
    vi.stubGlobal(name, vue[name]);
  vi.stubGlobal("definePageMeta", vi.fn());
  vi.stubGlobal("useHead", vi.fn());
  vi.stubGlobal("useNuxtApp", () => ({}));
  vi.stubGlobal("useRuntimeConfig", () => ({ public: { apiGatewayUrl: "/" } }));
  vi.stubGlobal("useRoute", () => ({ params: { runId: fixture.id }, query: {} }));
  vi.stubGlobal("useRouter", () => ({ options: { history: { state: {} } }, replace }));
});
afterEach(() => vi.unstubAllGlobals());

async function openPage() {
  const page = mount(DungeonPage, {
    global: {
      stubs: Object.fromEntries(
        [
          "DungeonViewport",
          "DungeonMinimap",
          "DungeonControls",
          "DungeonHud",
          "HeroGauges",
          "SelectedHeroXp",
          "DungeonRunOutcome",
          "UiModal",
          "UiButton",
        ].map((name) => [name, true]),
      ),
    },
  });
  await flushPromises();
  return page;
}

it.each(["won", "lost", "abandoned"] as const)(
  "opens the recap on a live %s snapshot and blocks the board",
  async (status) => {
    const page = await openPage();
    expect(page.findComponent(DungeonRunOutcome).exists()).toBe(false);
    run.value = { ...run.value, status };
    await vue.nextTick();
    expect(page.getComponent(DungeonRunOutcome).props("run").status).toBe(status);
    expect(page.get(".dungeon-page").attributes("inert")).toBeDefined();
    expect(stopAmbience).toHaveBeenCalled();
    page.unmount();
  },
);

it.each(["won", "lost"] as const)(
  "restores the %s recap after a reload without restarting ambience",
  async (status) => {
    run.value.status = status;
    const page = await openPage();
    expect(page.findComponent(DungeonRunOutcome).exists()).toBe(true);
    expect(startAmbience).not.toHaveBeenCalled();
    page.unmount();
  },
);

it("Leave goes straight to camp without abandoning the already completed run", async () => {
  run.value.status = "won";
  const page = await openPage();
  page.getComponent(DungeonRunOutcome).vm.$emit("leave");
  await flushPromises();
  expect(replace).toHaveBeenCalledWith(PLAY_PATH);
  expect(playerHub).not.toHaveBeenCalled();
  page.unmount();
});

it("keeps the recap open and allows a retry if navigation fails", async () => {
  run.value.status = "lost";
  replace.mockRejectedValueOnce(new Error("Navigation failed"));
  const page = await openPage();
  const outcome = page.getComponent(DungeonRunOutcome);
  outcome.vm.$emit("leave");
  await flushPromises();
  expect(outcome.props("error")).toContain("Please try again");
  expect(outcome.props("leaving")).toBe(false);
  outcome.vm.$emit("leave");
  await flushPromises();
  expect(replace).toHaveBeenCalledTimes(2);
  page.unmount();
});
