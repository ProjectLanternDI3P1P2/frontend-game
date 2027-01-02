/**
 * Player API contracts consumed by US-PLAYER-07 through US-PLAYER-11.
 *
 * They mirror the JSON returned by Player.Presentation. They are intentionally
 * kept close to the Player capability rather than placed in a global API package.
 */

import type { EquipmentLook } from "./equipmentLook";
import type { HeroAppearance, HeroClassCode } from "./heroLook";
import type { InventoryItem } from "~/features/reward/types";

export type { HeroAppearance } from "./appearance";

export type { HeroClassCode } from "./heroLook";

export const HERO_ROSTER_CAPACITY = 10;

export interface HeroClassOption {
  code: HeroClassCode;
  label: string;
  description: string;
  baseHealth: number;
  /**
   * HP and mana of a new hero of this class: null for an unknown class, absent on older
   * Player versions.
   */
  startingHealth?: number | null;
  startingMana?: number | null;
}

export interface HeroSummary {
  id: string;
  name: string;
  classCode: HeroClassCode;
  level: number;
  /** NG+ rank + 1; absent on older Player versions. */
  dungeonLevel?: number;
  maximumHealth: number;
  /** Derived by the backend from `activeSession`: true exactly when it is set. */
  isEngagedInActiveSession: boolean;
  isSelected: boolean;
  createdAt?: string;
  appearance?: HeroAppearance;
  /** Open session holding the hero, if any: a lobby can be closed, a running dungeon cannot. */
  activeSession?: HeroActiveSession | null;
}

/** XP of a hero, as computed by Leaderboard: `GET leaderboard/heroes/progress`. */
export interface HeroProgress {
  heroId: string;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  /** The last fight credited and its XP; both null for a hero without XP. */
  lastCombatId: string | null;
  lastCombatXp: number | null;
  /** Present only when progress was requested for a specific run. */
  runXp?: number;
  runCombatIds?: string[];
  /** Includes confirmed exclusions, so a leaver does not wait for XP they cannot earn. */
  runSettledCombatIds?: string[];
}

/** The open session a hero is engaged in (see `isOpenSessionState`). */
export interface HeroActiveSession {
  id: string;
  state: GameSessionState;
}

/** US-PLAYER-10 — steps of the hero deletion dialog (Figma "Heroes / Deletion"). */
export enum HeroDeletionStep {
  /** Name confirmation; covers the "Confirmation", "Name typed" and "In progress" mockups. */
  CONFIRM = "confirm",
  /** The hero is playing a running dungeon: deletion is refused until the run ends. */
  BLOCKED = "blocked",
}

/** US-PLAYER-10 — `DELETE /players/:playerId/heroes/:heroId` (idempotent). */
export interface DeleteHeroResponse {
  heroId: string;
  deleted: true;
  deletedAt: string;
  /** True when the hero had already been deleted by an earlier request. */
  alreadyDeleted: boolean;
  /** Lobbies closed before the deletion; their members were notified. */
  closedSessionIds: string[];
}

export interface CreateHeroRequest {
  name: string;
  classCode: HeroClassCode;
  idempotencyKey: string;
  /** Optional: the backend applies the default appearance when omitted. */
  appearance?: HeroAppearance;
}

export interface CreateHeroResponse {
  id: string;
  name: string;
  classCode: HeroClassCode;
  level: number;
  maximumHealth: number;
  createdAt: string;
  unlockedSkillCodes: string[];
  alreadyExists: boolean;
  appearance?: HeroAppearance;
}

export interface HeroAttributes {
  strength: number;
  endurance: number;
  agility: number;
  intelligence: number;
}

export interface HeroAbility {
  code: string;
  label: string;
  targetingType: string;
}

export interface HeroSheet {
  id: string;
  name: string;
  classCode: HeroClassCode;
  level: number;
  /** NG+ rank + 1; absent on older Player versions. */
  dungeonLevel?: number;
  createdAt: string;
  attributes: HeroAttributes;
  pointBudget?: number;
  allocated?: HeroAttributes;
  attributePower?: HeroAttributes;
  maximumHealth: number;
  /** Grow with the level, like the health; absent on older Player versions. */
  maximumMana?: number;
  attack?: number;
  speed?: number;
  abilities: HeroAbility[];
  appearance?: HeroAppearance;
}

export interface LobbyHeroSheet {
  hero: HeroSheet;
  activeWeaponBaseDamage?: number | null;
  equipment:
    | Pick<
        InventoryItem,
        | "id"
        | "type"
        | "name"
        | "rarity"
        | "equippedSlots"
        | "stats"
        | "visualKey"
        | "scaling"
        | "power"
        | "catalogueCode"
        | "equipmentSet"
      >[]
    | null;
}

/**
 * Lifecycle of a game session, as returned by Player (`None` is never sent, so it is not typed).
 * - Open (the heroes stay engaged): `Lobby`, `Pending` (run being created), `Active`, `Paused`.
 *   Player does not produce `Pending` and `Paused` yet.
 * - Terminal (no transition leaves them): `Completed` (dungeon won), `Defeated` (heroes
 *   beaten), `Abandoned` (for instance a lobby closed because a hero was deleted, US-PLAYER-10)
 *   and `Failed` (technical failure).
 */
export type GameSessionState =
  | "Lobby"
  | "Pending"
  | "Active"
  | "Paused"
  | "Completed"
  | "Defeated"
  | "Abandoned"
  | "Failed";

export interface SessionHero {
  id: string;
  name: string;
  classCode: HeroClassCode;
  level: number;
  appearance?: HeroAppearance | null;
  equipment?: EquipmentLook[] | null;
  dungeonLevel?: number;
  playerId?: string;
  isOwner?: boolean;
  isReady?: boolean;
}

/** Authoritative snapshot sent by PlayerHub after a gameplay command. */
export interface GameSessionSnapshot {
  sessionId: string;
  creatorPlayerId: string;
  ownerPlayerId?: string;
  inviteCode?: string | null;
  maxMembers?: number;
  state: GameSessionState;
  mode: string;
  members: SessionHero[];
  dungeonRunId: string | null;
  dungeonSeed: string | null;
  /**
   * Why the session ended, whatever the terminal state (`Victory`, `Defeat`, `PlayerAbandoned`,
   * a technical reason for `Failed`); null while it is open. Not always an error.
   */
  failureReason: string | null;
  /** ISO dates: `createdAt` is always set; the others are null until the matching event. */
  createdAt: string;
  startedAt: string | null;
  lastActiveAt: string | null;
  /** Set for a terminal state only. */
  endedAt: string | null;
  alreadyExists: boolean;
}
