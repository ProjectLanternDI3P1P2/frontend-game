import { ref } from "vue";
import { describe, expect, it, vi } from "vitest";
import { useQuickRun } from "../composables/useQuickRun";
import type { GameSessionSnapshot } from "../types";

const lobby = { sessionId: "s1", state: "Lobby", dungeonRunId: null };
const running = { sessionId: "s1", state: "Active", dungeonRunId: "r1" };

function setUp() {
  const hub = {
    createSoloLobby: vi.fn().mockResolvedValue(lobby as GameSessionSnapshot),
    startSession: vi.fn().mockResolvedValue(running as GameSessionSnapshot),
  };
  const navigate = vi.fn();
  return { hub, navigate, run: useQuickRun(ref("me"), { hub: () => hub, navigate }) };
}

describe("useQuickRun", () => {
  it("opens a lobby, starts it and enters the dungeon", async () => {
    const { hub, navigate, run } = setUp();
    await run.enter({ id: "h1", activeSession: null });

    expect(hub.createSoloLobby).toHaveBeenCalledWith(
      expect.objectContaining({ heroId: "h1" }),
    );
    expect(hub.startSession).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: "s1" }),
    );
    expect(navigate).toHaveBeenCalledWith("/dungeon/r1?playerId=me");
    expect(run.entering.value).toBe(false);
  });

  it("does not start or resume an existing lobby as a solo run", async () => {
    const { hub, navigate, run } = setUp();
    await run.enter({ id: "h1", activeSession: { id: "s1", state: "Lobby" } });

    expect(hub.createSoloLobby).not.toHaveBeenCalled();
    expect(hub.startSession).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("falls back on the lobby screen when the run cannot start", async () => {
    const { hub, navigate, run } = setUp();
    hub.startSession.mockRejectedValue(new Error("Dungeon is down."));
    await run.enter({ id: "h1", activeSession: null });

    expect(navigate).toHaveBeenCalledWith({
      path: "/players/me/play/lobbies/s1",
      state: { lanternSoloRetry: true },
    });
  });

  it("passes the replay code and opens a solo retry on a failed start", async () => {
    const { hub, navigate, run } = setUp();
    hub.startSession.mockRejectedValue(new Error("Dungeon is down."));
    await run.enter({ id: "h1", activeSession: null }, "0KX4-M2T9-QZ7PA");

    expect(hub.createSoloLobby).toHaveBeenCalledWith(
      expect.objectContaining({ dungeonSeed: "0KX4-M2T9-QZ7PA" }),
    );
    expect(navigate).toHaveBeenCalledWith({
      path: "/players/me/play/lobbies/s1",
      state: { lanternSoloRetry: true },
    });
  });

  it("stays on the page and says why when no lobby can be opened", async () => {
    const { hub, navigate, run } = setUp();
    hub.createSoloLobby.mockRejectedValue(new Error("Already in a game."));
    await run.enter({ id: "h1", activeSession: null });

    expect(navigate).not.toHaveBeenCalled();
    expect(run.error.value).toBe("Already in a game.");
    expect(run.entering.value).toBe(false);
  });
});
