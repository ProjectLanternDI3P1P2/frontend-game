import { describe, expect, it } from "vitest";
import { isOpenSessionState, isTerminalSessionState } from "../sessionState";
import type { GameSessionState } from "../types";

const OPEN: GameSessionState[] = ["Lobby", "Pending", "Active", "Paused"];
const TERMINAL: GameSessionState[] = ["Completed", "Defeated", "Abandoned", "Failed"];

describe("session state", () => {
  it.each(TERMINAL)("%s is terminal and not open", (state) => {
    expect(isTerminalSessionState(state)).toBe(true);
    expect(isOpenSessionState(state)).toBe(false);
  });

  it.each(OPEN)("%s is open and not terminal", (state) => {
    expect(isTerminalSessionState(state)).toBe(false);
    expect(isOpenSessionState(state)).toBe(true);
  });

  it("keeps an unknown state open rather than ending the session", () => {
    expect(isOpenSessionState("Unknown" as GameSessionState)).toBe(true);
  });
});
