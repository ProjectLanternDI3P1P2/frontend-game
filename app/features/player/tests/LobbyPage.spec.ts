import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import LobbyPage from "~/pages/players/[playerId]/play/lobbies/[sessionId]/index.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import { PlayerCommandRejectedError, PlayerHubClient } from "../api/playerHub";
import HeroSelectionModal from "../components/HeroSelectionModal.vue";
import LobbyInventoryModal from "../components/LobbyInventoryModal.vue";
import LobbyMemberCard from "../components/LobbyMemberCard.vue";
import { clearHeroes } from "../composables/useHeroes";
import type { GameSessionSnapshot, HeroSummary } from "../types";

const { listHeroes, selectHero } = vi.hoisted(() => ({
  listHeroes: vi.fn(),
  selectHero: vi.fn(),
}));
vi.mock("../api/playerApi", () => ({
  usePlayerApi: () => ({ listHeroes, selectHero }),
}));

beforeEach(() => {
  clearHeroes();
  listHeroes.mockReset().mockResolvedValue([{ id: "hero" }]);
  selectHero.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderLobby() {
  const replace = vi.fn();
  const report = vi.fn();
  const globals = {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
    definePageMeta: vi.fn(),
    useHead: vi.fn(),
    useRoute: () => ({ params: { playerId: "player", sessionId: "session" } }),
    useRouter: () => ({ replace, options: { history: { state: {} } } }),
    useNuxtApp: () => ({ $telemetry: { report } }),
    useRuntimeConfig: () => ({ public: { apiGatewayUrl: "/" } }),
  };
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);

  const page = mount(LobbyPage, {
    global: {
      components: { UiButton },
      stubs: {
        NuxtLink: true,
        EquippedHero: true,
        HeroSelectionModal: true,
        LobbyInventoryModal: true,
        UiModal: {
          props: ["title"],
          template:
            '<section role="dialog" :aria-label="title"><slot /><footer><slot name="footer" /></footer></section>',
        },
      },
    },
  });
  return { page, replace, report };
}

describe("Lobby page", () => {
  it("keeps a start refusal visible after refreshing the lobby and allows a retry", async () => {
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

    const { page, replace, report } = renderLobby();
    await flushPromises();
    expect(page.get(".lobby-member--owner .lobby-member__you").text()).toBe("You");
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

  it("gives a guest the main ready action and updates their card after each toggle", async () => {
    const owner = {
      id: "owner-hero",
      name: "Aldric",
      classCode: "warrior",
      isOwner: true,
      level: 9,
    } as const;
    const guest = {
      id: "hero",
      name: "Totemige",
      classCode: "mage",
      isReady: false,
      level: 1,
    } as const;
    const lobby = {
      sessionId: "session",
      state: "Lobby",
      ownerPlayerId: "owner",
      members: [owner, guest],
    } as GameSessionSnapshot;
    vi.spyOn(PlayerHubClient.prototype, "getSessionSnapshot").mockResolvedValue(lobby);
    const setReady = vi
      .spyOn(PlayerHubClient.prototype, "setReady")
      .mockImplementation(async ({ ready }) => ({
        ...lobby,
        members: [owner, { ...guest, isReady: ready }],
      }));

    const { page } = renderLobby();
    await flushPromises();
    const toggle = page.get('[data-cy="lobby-ready"]');
    const status = () =>
      page.get(".lobby-member:last-child .lobby-member__status").text();
    expect(page.find('[data-cy="start-game"]').exists()).toBe(false);
    expect(page.get(".lobby-member--owner .lobby-member__status").text()).toBe("Owner");
    expect(page.find(".lobby-member--owner .lobby-member__you").exists()).toBe(false);
    expect(page.get(".lobby-member:last-child .lobby-member__you").text()).toBe("You");
    expect(page.findAll(".lobby-member .hero-portrait--thumbnail")).toHaveLength(2);
    expect(toggle.classes()).toContain("ui-button--lg");
    expect(toggle.text()).toBe("I am ready");
    expect(status()).toBe("Not ready");

    await toggle.trigger("click");
    await flushPromises();
    expect(setReady).toHaveBeenLastCalledWith(expect.objectContaining({ ready: true }));
    expect(toggle.text()).toBe("I am not ready");
    expect(status()).toBe("Ready");
    expect(page.get(".lobby-member--ready strong").text()).toBe("Totemige");

    await toggle.trigger("click");
    await flushPromises();
    expect(setReady).toHaveBeenLastCalledWith(
      expect.objectContaining({ ready: false }),
    );
    expect(status()).toBe("Not ready");
    page.unmount();
  });

  it("releases the previous hero in the picker while preserving engagements in other sessions", async () => {
    const activeSession = { id: "session", state: "Lobby" } as const;
    const current: HeroSummary = {
      id: "hero",
      name: "Rune",
      classCode: "mage",
      level: 1,
      maximumHealth: 20,
      isSelected: true,
      isEngagedInActiveSession: true,
      activeSession,
    };
    const replacement: HeroSummary = {
      ...current,
      id: "replacement",
      name: "Aldric",
      isSelected: false,
      isEngagedInActiveSession: false,
      activeSession: null,
    };
    const elsewhere = {
      ...current,
      id: "elsewhere",
      isSelected: false,
      activeSession: { ...activeSession, id: "other-session" },
    };
    listHeroes.mockResolvedValue([current, replacement, elsewhere]);
    const lobby: GameSessionSnapshot = {
      sessionId: activeSession.id,
      state: activeSession.state,
      creatorPlayerId: "player",
      ownerPlayerId: "player",
      mode: "Party",
      members: [{ ...current, isOwner: true }],
      dungeonRunId: null,
      dungeonSeed: null,
      failureReason: null,
      createdAt: "2026-12-28T15:00:00Z",
      startedAt: null,
      lastActiveAt: null,
      endedAt: null,
      alreadyExists: false,
    };
    const changed = { ...lobby, members: [{ ...replacement, isOwner: true }] };
    vi.spyOn(PlayerHubClient.prototype, "getSessionSnapshot")
      .mockResolvedValue(changed)
      .mockResolvedValueOnce(lobby);
    const changeSessionHero = vi
      .spyOn(PlayerHubClient.prototype, "changeSessionHero")
      .mockResolvedValueOnce(changed)
      .mockResolvedValueOnce(lobby);

    const { page } = renderLobby();
    await flushPromises();
    const picker = page.getComponent(HeroSelectionModal);
    picker.vm.$emit("select", replacement);
    await flushPromises();

    const [released, inLobby, other] = picker.props("heroes");
    expect(released).toMatchObject({
      activeSession: null,
      isEngagedInActiveSession: false,
    });
    expect(inLobby).toMatchObject({ activeSession, isEngagedInActiveSession: true });
    expect(other).toEqual(elsewhere);
    expect(picker.props("selectedHeroId")).toBe(replacement.id);
    expect(selectHero).toHaveBeenLastCalledWith("me", replacement.id);

    picker.vm.$emit("select", released!);
    await flushPromises();
    expect(changeSessionHero).toHaveBeenLastCalledWith(
      expect.objectContaining({ heroId: current.id }),
    );
    expect(picker.props("selectedHeroId")).toBe(current.id);
    page.unmount();
  });

  it("opens the current player's inventory and applies the equipment read to their card", async () => {
    const mine = { id: "hero", name: "Rune", classCode: "mage", level: 1 } as const;
    const owner = { ...mine, id: "owner", name: "Aldric", isOwner: true };
    listHeroes.mockResolvedValue([mine]);
    vi.spyOn(PlayerHubClient.prototype, "getSessionSnapshot").mockResolvedValue({
      sessionId: "session",
      state: "Lobby",
      ownerPlayerId: "owner-player",
      members: [owner, mine],
    } as GameSessionSnapshot);
    const refresh = vi
      .spyOn(PlayerHubClient.prototype, "refreshLobbyEquipment")
      .mockResolvedValue(undefined);

    const { page } = renderLobby();
    await flushPromises();
    const [ownerCard, myCard] = page.findAllComponents(LobbyMemberCard);
    const inventoryAction = (card: typeof myCard) =>
      card?.findAll("button").find((button) => button.text() === "Inventory");
    expect(inventoryAction(ownerCard)).toBeUndefined();
    await inventoryAction(myCard)!.trigger("click");

    const modal = page.getComponent(LobbyInventoryModal);
    expect(modal.props("hero").id).toBe(mine.id);
    expect(page.get(".lobby-page").attributes("inert")).toBeDefined();
    modal.vm.$emit("equipmentRead", [
      {
        id: "blade",
        type: "SWORD",
        name: "Moonblade",
        rarity: "Rare",
        quantity: 1,
        state: "EQUIPPED",
        isEquipped: true,
        isReserved: false,
      },
    ]);
    await flushPromises();
    expect(myCard?.props("equipment")).toEqual([
      { type: "SWORD", name: "Moonblade", rarity: "Rare" },
    ]);
    expect(ownerCard?.props("equipment")).toBeUndefined();
    expect(refresh).not.toHaveBeenCalled();

    modal.vm.$emit("equipmentChanged");
    expect(refresh).toHaveBeenCalledExactlyOnceWith("session");

    modal.vm.$emit("close");
    await flushPromises();
    expect(page.findComponent(LobbyInventoryModal).exists()).toBe(false);
    expect(page.get(".lobby-page").attributes("inert")).toBeUndefined();
    page.unmount();
  });

  it.each([
    { owner: false, last: false, message: "stay open", confirmation: "Leave lobby" },
    {
      owner: true,
      last: false,
      message: "become the owner",
      confirmation: "Leave lobby",
    },
    {
      owner: true,
      last: true,
      message: "close the lobby",
      confirmation: "Close lobby",
    },
  ])(
    "confirms departure for owner=$owner and last=$last",
    async ({ owner, last, message, confirmation }) => {
      const mine = {
        id: "hero",
        name: "Rune",
        classCode: "mage",
        level: 1,
        isOwner: owner,
      } as const;
      const other = { ...mine, id: "other", name: "Aldric", isOwner: !owner };
      const lobby = {
        sessionId: "session",
        state: "Lobby",
        ownerPlayerId: owner ? "player" : "other-player",
        members: last ? [mine] : [mine, other],
      } as GameSessionSnapshot;
      vi.spyOn(PlayerHubClient.prototype, "getSessionSnapshot").mockResolvedValue(
        lobby,
      );
      const leave = vi
        .spyOn(PlayerHubClient.prototype, "leaveLobby")
        .mockRejectedValueOnce(new PlayerCommandRejectedError("Please retry."))
        .mockResolvedValueOnce({
          ...lobby,
          state: last ? "Abandoned" : "Lobby",
          members: last ? [] : [{ ...other, isOwner: true }],
        });

      const { page, replace } = renderLobby();
      await flushPromises();
      const back = page.get(".lobby-page__back");
      await back.trigger("click");
      const dialog = page.get('[role="dialog"]');
      expect(dialog.text()).toContain(message);
      expect(leave).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();

      await dialog.get("button:first-child").trigger("click");
      expect(page.find('[role="dialog"]').exists()).toBe(false);
      expect(leave).not.toHaveBeenCalled();
      await back.trigger("click");

      const confirm = page.get('[role="dialog"] button:last-child');
      expect(confirm.text()).toBe(confirmation);
      await confirm.trigger("click");
      await flushPromises();
      expect(page.get('[role="alert"]').text()).toBe("Please retry.");
      expect(replace).not.toHaveBeenCalled();

      await confirm.trigger("click");
      await flushPromises();
      expect(leave).toHaveBeenCalledTimes(2);
      expect(leave.mock.calls[0]).toEqual(leave.mock.calls[1]);
      expect(leave).toHaveBeenLastCalledWith({
        commandId: expect.any(String),
        sessionId: "session",
      });
      expect(replace).toHaveBeenCalledExactlyOnceWith("/players/play");
      page.unmount();
    },
  );
});
