import { flushPromises, mount } from "@vue/test-utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DungeonPage from "~/pages/dungeon/[runId].vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiIconButton from "~/shared/ui/UiIconButton.vue";
import UiModal from "~/shared/ui/UiModal.vue";

const move = vi.fn();
vi.mock("~/features/reward/api/inventoryApi", () => ({
  useInventoryApi: () => ({
    getInventory: async (heroId: string) => ({ heroId, items: [] }),
  }),
}));
vi.mock("~/features/dungeon/composables/useRunRecap", () => ({
  useRunRecap: () => ({
    details: ref(undefined),
    ready: ref(true),
    loading: ref(false),
    unavailable: ref([]),
    xpPending: ref(false),
  }),
}));
const openChest = vi.fn();
const toggleMuted = vi.fn();
const movementBlocked = ref(false);
const listActiveListings = vi.fn().mockResolvedValue([]);

vi.mock("../api/marketplaceApi", () => ({
  useMarketplaceApi: () => ({ listActiveListings }),
}));
vi.mock("~/features/dungeon/audio/useDungeonAudio", () => ({
  useDungeonAudio: () => ({
    toggleMuted,
    startAmbience: vi.fn(),
    stopAmbience: vi.fn(),
  }),
}));
vi.mock("~/features/dungeon/composables/useBoardViewport", () => ({
  useBoardViewport: () => ({}),
}));
vi.mock("~/features/dungeon/composables/useDungeonExplorer", () => ({
  useDungeonExplorer: () => ({
    run: ref({ status: "active", currentFloor: 0, floorCount: 1, turn: 0 }),
    loaded: ref({ floor: { rooms: [] } }),
    status: ref("ready"),
    visitedRoomIds: ref([]),
    party: ref([]),
    notice: ref(null),
    encounter: ref(null),
    chestLoot: ref(null),
    movementBlocked,
    start: vi.fn(),
    dispose: vi.fn(),
    openChest,
    move,
  }),
}));

beforeEach(() => {
  movementBlocked.value = false;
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
  }))
    vi.stubGlobal(name, value);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function startDungeon() {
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
      },
    },
  });
  await flushPromises();
  return { page, board: page.get('[role="application"]') };
}

describe("Marketplace in the dungeon", () => {
  it("keeps mute on M, blocks board actions while browsing and restores focus on Escape", async () => {
    const { page, board } = await startDungeon();
    await board.trigger("keydown", { code: "KeyM" });
    expect(toggleMuted).toHaveBeenCalledOnce();
    await board.trigger("keydown", { code: "KeyB", ctrlKey: true });
    await board.trigger("keydown", { code: "KeyB", repeat: true });
    expect(listActiveListings).not.toHaveBeenCalled();
    await board.trigger("keydown", { code: "KeyB" });
    await flushPromises();
    expect(document.querySelector('dialog[aria-label="Marketplace"]')).toBeTruthy();
    expect(listActiveListings).toHaveBeenCalledOnce();
    await board.trigger("keydown", { code: "ArrowRight" });
    await board.trigger("keydown", { code: "KeyE" });
    expect(move).not.toHaveBeenCalled();
    expect(openChest).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(board.element);
    await board.trigger("keydown", { code: "ArrowRight" });
    expect(move).toHaveBeenCalledWith("east");
    page.unmount();
  });

  it("closes on a party encounter and stays unavailable during other interactions", async () => {
    const { page, board } = await startDungeon();
    const button = page.get('[aria-keyshortcuts="B"]');
    await button.trigger("click");
    const signal = listActiveListings.mock.calls[0]![0] as AbortSignal;
    movementBlocked.value = true;
    await flushPromises();
    expect(signal.aborted).toBe(true);
    expect(button.attributes("disabled")).toBeDefined();
    await board.trigger("keydown", { code: "KeyB" });
    expect(listActiveListings).toHaveBeenCalledOnce();
    expect(document.querySelector("dialog")).toBeNull();
    page.unmount();
  });
});
