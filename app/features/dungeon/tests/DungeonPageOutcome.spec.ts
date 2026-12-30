import { flushPromises, mount } from "@vue/test-utils";
import * as vue from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DungeonRunOutcome from "../components/DungeonRunOutcome.vue";
import type { DungeonRunResponse } from "../types";
import fixture from "./fixtures/run-DGPEAP9GWJKZF.json";
import DungeonPage from "~/pages/dungeon/[runId].vue";
import { PLAY_PATH } from "~/features/player/lobbyClosure";
import type { RunRecapDetails } from "../composables/useRunRecap";

const pages: { unmount: () => void }[] = [];
const run = vue.ref<DungeonRunResponse>({ ...fixture, status: "active" });
const replace = vi.fn().mockResolvedValue(undefined);
const startAmbience = vi.fn();
const stopAmbience = vi.fn();
const playerHub = vi.fn();
const recap = {
  details: vue.shallowRef<RunRecapDetails>({
    combat: null,
    rewards: null,
    session: null,
    progress: {},
  }),
  ready: vue.ref(true),
  loading: vue.ref(false),
  unavailable: vue.ref<string[]>([]),
  xpPending: vue.ref(false),
};
vi.mock("../composables/useRunRecap", () => ({
  useRunRecap: () => recap,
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
  recap.details.value = { combat: null, rewards: null, session: null, progress: {} };
  recap.ready.value = true;
  recap.loading.value = false;
  recap.unavailable.value = [];
  recap.xpPending.value = false;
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
afterEach(() => {
  for (const page of pages.splice(0)) page.unmount();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

async function openPage(realOutcome = false) {
  const page = mount(DungeonPage, {
    attachTo: document.body,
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
        ]
          .filter(
            (name) => !realOutcome || !["DungeonRunOutcome", "UiButton"].includes(name),
          )
          .map((name) => [name, true]),
      ),
    },
  });
  pages.push(page);
  await flushPromises();
  return page;
}

it("renders loaded combat statistics, loot and hero XP through the real dungeon result screen", async () => {
  run.value = {
    ...fixture,
    status: "won",
    heroes: [{ heroId: "lyra", currentHp: 42, currentMana: 12 }],
  };
  recap.ready.value = false;
  recap.loading.value = true;
  const page = await openPage(true);
  const outcome = page.getComponent(DungeonRunOutcome);
  expect(outcome.props("ready")).toBe(false);
  await outcome.get('[data-cy="skip-run-outcome"]').trigger("click");
  expect(outcome.find('[data-cy="run-recap"]').exists()).toBe(false);
  recap.details.value = {
    session: null,
    combat: {
      runId: fixture.id,
      isComplete: true,
      lastCombatEndedAt: null,
      totals: {
        combats: 2,
        victories: 2,
        defeats: 0,
        rounds: 6,
        damageDealt: 120,
        damageTaken: 24,
        healingDone: 12,
        manaRestored: 10,
        enemiesDefeated: 2,
        bossesDefeated: 1,
        subBossesDefeated: 0,
        criticalHits: 2,
        attacks: 4,
        abilitiesUsed: 2,
        itemsUsed: 1,
      },
      heroes: [
        {
          heroId: "lyra",
          name: "Lyra",
          classCode: null,
          level: 4,
          damageDealt: 120,
          healingDone: 12,
          wonCombatIds: [],
        },
      ],
    },
    progress: {
      lyra: {
        heroId: "lyra",
        level: 4,
        xpIntoLevel: 2680,
        xpForNextLevel: 5200,
        lastCombatId: "fight",
        lastCombatXp: 118,
        runXp: 238,
        runCombatIds: [],
      },
    },
    rewards: {
      dungeonRunId: fixture.id,
      viewerPlayerId: null,
      distributions: [
        {
          sourceType: "BOSS",
          causeId: "boss",
          rewards: [
            {
              itemId: "ring",
              name: "Arcane ring",
              rarity: "MAGIC",
              kind: "UNIQUE",
              quantity: 1,
              recipients: [
                { heroId: "lyra", playerId: null, itemInstanceId: "ring-instance" },
              ],
            },
          ],
        },
      ],
    },
  };
  recap.ready.value = true;
  recap.loading.value = false;
  await vue.nextTick();
  expect(outcome.text()).toContain("120");
  expect(outcome.text()).toContain("Arcane ring");
  expect(outcome.text()).toContain("Lyra");
  expect(outcome.text()).toContain("Lv 4");
  expect(outcome.text()).toContain("2680 / 5200 XP");
  expect(outcome.text()).toContain("+238 XP");
  expect(outcome.text()).not.toContain("unavailable");
  expect(outcome.text()).not.toContain("Refresh details");
});

it("keeps the result waiting when services fail or XP settlement is pending", async () => {
  run.value.status = "lost";
  recap.ready.value = false;
  recap.unavailable.value = ["Combat statistics", "Loot"];
  recap.xpPending.value = true;
  const page = await openPage(true);
  const outcome = page.getComponent(DungeonRunOutcome);
  await outcome.get('[data-cy="skip-run-outcome"]').trigger("click");
  expect(outcome.props("ready")).toBe(false);
  expect(outcome.find('[data-cy="run-recap"]').exists()).toBe(false);
  expect(outcome.get('[role="status"]').text()).toContain("Preparing your recap");
  expect(outcome.get('[data-cy="leave-run-recap"]').text()).toBe("Back to camp");
});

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
  },
);

it.each(["won", "lost"] as const)(
  "restores the %s recap after a reload without restarting ambience",
  async (status) => {
    run.value.status = status;
    const page = await openPage();
    expect(page.findComponent(DungeonRunOutcome).exists()).toBe(true);
    expect(startAmbience).not.toHaveBeenCalled();
  },
);

it("Leave goes straight to camp without abandoning the already completed run", async () => {
  run.value.status = "won";
  const page = await openPage();
  page.getComponent(DungeonRunOutcome).vm.$emit("leave");
  await flushPromises();
  expect(replace).toHaveBeenCalledWith(PLAY_PATH);
  expect(playerHub).not.toHaveBeenCalled();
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
});
