/**
 * Which `GameSessionState` values end a session and which keep its heroes engaged. The two
 * lists are exhaustive: the `Record` types fail the type-check when a state is added to
 * `GameSessionState` without being classified.
 */
import type { GameSessionState } from "./types";

const TERMINAL_BY_STATE: Record<GameSessionState, boolean> = {
  Lobby: false,
  Pending: false,
  Active: false,
  Paused: false,
  Completed: true,
  Defeated: true,
  Abandoned: true,
  Failed: true,
};

export function isTerminalSessionState(state: GameSessionState): boolean {
  return TERMINAL_BY_STATE[state] ?? false;
}

/** An open session still holds its heroes: they cannot join another one. */
export function isOpenSessionState(state: GameSessionState): boolean {
  return !isTerminalSessionState(state);
}
