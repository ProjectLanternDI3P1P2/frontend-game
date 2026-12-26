import { describe, expect, it } from "vitest";
import {
  endedSessionSummary,
  formatEndedAt,
  isEndedSession,
  PLAY_PATH,
  playPath,
} from "../lobbyClosure";

describe("ended session", () => {
  it.each(["Completed", "Defeated", "Abandoned", "Failed"] as const)(
    "recognises %s as ended",
    (state) => {
      expect(isEndedSession({ state })).toBe(true);
    },
  );

  it.each(["Lobby", "Pending", "Active", "Paused"] as const)(
    "does not treat the open state %s as ended",
    (state) => {
      expect(isEndedSession({ state })).toBe(false);
    },
  );

  it("does not treat a missing session as ended", () => {
    expect(isEndedSession(null)).toBe(false);
  });

  it("explains a closure caused by a deleted hero", () => {
    const summary = endedSessionSummary({
      state: "Abandoned",
      failureReason: "HeroDeleted",
    });

    expect(summary.title).toBe("This lobby is closed");
    expect(summary.message).toContain("heroes was deleted");
  });

  it("explains a lobby closed without a known reason", () => {
    const summary = endedSessionSummary({ state: "Abandoned", failureReason: null });

    expect(summary.message).toBe("This lobby has been closed before its run started.");
  });

  it("explains a game abandoned by a player", () => {
    const summary = endedSessionSummary({
      state: "Abandoned",
      failureReason: "PlayerAbandoned",
    });

    expect(summary.title).toBe("This game was abandoned");
    expect(summary.isVictory).toBe(false);
  });

  it("celebrates a victory without showing its reason as an error", () => {
    const summary = endedSessionSummary({
      state: "Completed",
      failureReason: "Victory",
    });

    expect(summary.isVictory).toBe(true);
    expect(summary.technicalReason).toBeNull();
  });

  it("tells a defeat apart from a technical failure", () => {
    const defeat = endedSessionSummary({ state: "Defeated", failureReason: "Defeat" });
    const failure = endedSessionSummary({ state: "Failed", failureReason: "RunLost" });

    expect(defeat.title).toBe("Your party was defeated");
    expect(defeat.technicalReason).toBeNull();
    expect(failure.eyebrow).toBe("Game interrupted");
    expect(failure.technicalReason).toBe("RunLost");
  });

  it("formats the end date in UTC, or nothing without one", () => {
    expect(formatEndedAt("2026-12-15T14:05:00Z")).toBe("15/12/2026, 14:05 UTC");
    expect(formatEndedAt(null)).toBeNull();
    expect(formatEndedAt("not a date")).toBeNull();
  });

  it("sends the player back to Join a game", () => {
    expect(PLAY_PATH).toBe("/players/play");
    expect(playPath("replay")).toBe("/players/play?mode=replay");
    expect(playPath("join")).toBe("/players/play?mode=join");
    expect(playPath("https://example.com")).toBe(PLAY_PATH);
  });
});
