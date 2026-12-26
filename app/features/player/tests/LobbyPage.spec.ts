import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import LobbyPage from "~/pages/players/[playerId]/play/lobbies/[sessionId]/index.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import { PlayerCommandRejectedError, PlayerHubClient } from "../api/playerHub";
import type { GameSessionSnapshot } from "../types";

vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({ listHeroes: async () => [{ id: "hero" }] }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Lobby page", () => {
  it("keeps a start refusal visible after refreshing the lobby and allows a retry", async () => {
    const replace = vi.fn();
    const report = vi.fn();
    const globals = {
      computed,
      onBeforeUnmount,
      onMounted,
      ref,
      watch,
      definePageMeta: vi.fn(),
      useRoute: () => ({ params: { playerId: "player", sessionId: "session" } }),
      useRouter: () => ({ replace, options: { history: { state: {} } } }),
      useNuxtApp: () => ({ $telemetry: { report } }),
      useRuntimeConfig: () => ({ public: { apiGatewayUrl: "/" } }),
    };
    for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);

    const lobby = {
      sessionId: "session",
      state: "Lobby",
      members: [{ id: "hero", name: "Rune", classCode: "mage", level: 1 }],
    } as GameSessionSnapshot;
    const snapshot = vi
      .spyOn(PlayerHubClient.prototype, "getSessionSnapshot")
      .mockResolvedValue(lobby);
    vi.spyOn(PlayerHubClient.prototype, "startSession")
      .mockRejectedValueOnce(new PlayerCommandRejectedError("Please retry."))
      .mockResolvedValueOnce({ ...lobby, state: "Active", dungeonRunId: "run" });

    const page = mount(LobbyPage, {
      global: {
        components: { UiButton },
        stubs: {
          NuxtLink: true,
          HeroPortraitPlaceholder: true,
          HeroSelectionModal: true,
        },
      },
    });
    await flushPromises();
    const start = '[data-cy="start-game"]';
    await page.get(start).trigger("click");
    await flushPromises();

    expect(snapshot).toHaveBeenCalledTimes(2);
    expect(page.get('[role="alert"]').text()).toContain("Please retry.");
    expect(replace).not.toHaveBeenCalled();
    expect(page.get(start).attributes("disabled")).toBeUndefined();

    await page.get(start).trigger("click");
    await flushPromises();
    expect(page.find('[role="alert"]').exists()).toBe(false);
    expect(replace).toHaveBeenCalledWith("/dungeon/run?playerId=player");
    // ADR-FE-019: each attempt of the critical journey is counted once, by outcome.
    expect(report.mock.calls.map(([event]) => event.rating)).toEqual([
      "failed",
      "started",
    ]);
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ type: "custom-timing", name: "journey.run-start" }),
    );
    page.unmount();
  });
});
