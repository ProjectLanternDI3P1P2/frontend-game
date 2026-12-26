/**
 * A session can end (terminal state): PlayerHub then pushes a `SessionStateChanged` snapshot to
 * every member. A lobby closed before its run starts (`Abandoned`, for instance because a hero
 * was deleted) and a finished run (`Completed`, `Defeated`, `Failed`) are explained by the lobby
 * page, which then sends the player back to Play.
 */
import { isTerminalSessionState } from "./sessionState";
import type { GameSessionSnapshot } from "./types";

/** Seconds before an ended session redirects to Play. */
export const CLOSED_LOBBY_REDIRECT_SECONDS = 5;

export function isEndedSession(
  snapshot: Pick<GameSessionSnapshot, "state"> | null,
): boolean {
  return snapshot !== null && isTerminalSessionState(snapshot.state);
}

export interface EndedSessionSummary {
  eyebrow: string;
  title: string;
  message: string;
  /** True for a victory: the panel uses the success colour instead of the danger one. */
  isVictory: boolean;
  /** The raw `failureReason` of a technical failure, which has no friendlier wording. */
  technicalReason: string | null;
}

const ABANDONED_BY_PLAYER = "PlayerAbandoned";
const HERO_DELETED = "HeroDeleted";

/** Wording of a terminal session; `failureReason` is a reason of any ending, not only an error. */
export function endedSessionSummary(
  snapshot: Pick<GameSessionSnapshot, "state" | "failureReason">,
): EndedSessionSummary {
  switch (snapshot.state) {
    case "Completed":
      return {
        eyebrow: "Victory",
        title: "Dungeon cleared",
        message: "Your party defeated the dungeon.",
        isVictory: true,
        technicalReason: null,
      };
    case "Defeated":
      return {
        eyebrow: "Defeat",
        title: "Your party was defeated",
        message: "Your heroes fell in the dungeon. This game is over.",
        isVictory: false,
        technicalReason: null,
      };
    case "Failed":
      return {
        eyebrow: "Game interrupted",
        title: "This game ended abnormally",
        message: "A technical problem stopped this game. Your heroes are free again.",
        isVictory: false,
        technicalReason: snapshot.failureReason,
      };
    default:
      return {
        eyebrow:
          snapshot.failureReason === ABANDONED_BY_PLAYER ? "Game over" : "Lobby closed",
        title:
          snapshot.failureReason === ABANDONED_BY_PLAYER
            ? "This game was abandoned"
            : "This lobby is closed",
        message: closedLobbyMessage(snapshot),
        isVictory: false,
        technicalReason: null,
      };
  }
}

function closedLobbyMessage(
  snapshot: Pick<GameSessionSnapshot, "failureReason">,
): string {
  if (snapshot.failureReason === HERO_DELETED) {
    return "One of its heroes was deleted, so this lobby has been closed for every member.";
  }
  return snapshot.failureReason === ABANDONED_BY_PLAYER
    ? "This game was abandoned by a player."
    : "This lobby has been closed before its run started.";
}

/** "15/12/2026, 14:05 UTC", or null when the session has no end date. */
export function formatEndedAt(endedAt: string | null): string | null {
  if (!endedAt) return null;
  const date = new Date(endedAt);
  if (Number.isNaN(date.getTime())) return null;
  return `${new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

export const PLAY_PATH = "/players/play";

/** Return to the preparation form that opened a lobby or hero creation. */
export function playPath(mode: unknown): string {
  return mode === "join" || mode === "replay" ? `${PLAY_PATH}?mode=${mode}` : PLAY_PATH;
}

/** Limit contextual returns to the current frontend's preparation page. */
export function playReturnPath(target: unknown, mode?: unknown): string {
  return typeof target === "string" &&
    (target === PLAY_PATH || target.startsWith(`${PLAY_PATH}?`))
    ? target
    : playPath(mode);
}
