import { flushPromises, mount } from "@vue/test-utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SelectedHeroXp from "~/features/player/components/SelectedHeroXp.vue";
import DungeonPage from "~/pages/dungeon/[runId].vue";

const runStatus = ref("active");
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
    })),
    loaded: ref({ floor: { rooms: [] } }),
    status: ref("ready"),
    visitedRoomIds: ref([]),
    encounter: ref(null),
    chestLoot: ref(null),
    movementBlocked: ref(false),
    start: vi.fn(),
    dispose: vi.fn(),
  }),
}));

beforeEach(() => {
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
    useRouter: () => ({}),
    useHead: vi.fn(),
    useRoute: () => ({ params: { runId: "run-1" }, query: { fromCombat: "fight" } }),
  }))
    vi.stubGlobal(name, value);
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["active", "fight"],
  ["lost", null],
])("in a run %s, follows the XP of the fight left: %s", async (status, followed) => {
  runStatus.value = status;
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
      },
    },
  });
  await flushPromises();

  expect(page.getComponent(SelectedHeroXp).props("afterCombat")).toBe(followed);
  page.unmount();
});
