import type { RewardRecipient } from "./types";

/** Who plays the receiving hero, as far as the connected player can tell. */
export type RecipientOwner = "you" | "teammate" | "unknown";

export interface RecipientView {
  heroId: string;
  heroName: string;
  owner: RecipientOwner;
}

/**
 * No service exposes player names to the game front, so the receiving player
 * is identified by comparing player IDs with the connected player's ID, which
 * Reward returns once Player has confirmed the participation: "you" or
 * "teammate". Without either ID the recipient keeps a neutral label. Names
 * come from the session heroes.
 */
export function describeRecipient(
  recipient: RewardRecipient,
  heroNames: ReadonlyMap<string, string>,
  viewerPlayerId: string | null,
): RecipientView {
  let owner: RecipientOwner = "teammate";
  if (viewerPlayerId === null || recipient.playerId === null) owner = "unknown";
  else if (recipient.playerId === viewerPlayerId) owner = "you";
  return {
    heroId: recipient.heroId,
    heroName: heroNames.get(recipient.heroId) ?? "Unknown hero",
    owner,
  };
}

/** Rarity casing is not guaranteed by the API. */
export function normalizeRarity(rarity: string): string {
  const name = rarity.trim().toLowerCase();
  if (name === "magic") return "uncommon";
  if (name === "mythic") return "legendary";
  return name;
}
