/**
 * ADR-FE-011 — Hand-written mirror of the Combat service contract. The gameplay goes
 * through the Combat Hub (`/hubs/combats`, ADR-GLOB-010): `api/combatHub.ts` maps its
 * snapshot (`CombatSnapshotWire`) to the screen model (`FightResponse`). When the
 * contract changes, this file changes in the same pull request as `api/combatHub.ts`.
 */
import type { EquipmentLook } from "~/features/player/equipmentLook";
import type { HeroAppearance } from "~/features/player/appearance";

export type FightStatus = "Active" | "Victory" | "Defeat";

export type MonsterClass = "Ordinary" | "SubBoss" | "Boss";

export type FightSide = "Hero" | "Monster";

export type FightActionType = "Attack" | "Ability" | "Item" | "Defend" | "Pass";

export type AbilityTarget = "SingleEnemy" | "AllEnemies" | "SingleAlly" | "Self";

/** In the order of the service's enum: the Hub sends the index, not the name. */
export const ITEM_EFFECT_KINDS = [
  "Unsupported",
  "RestoreHp",
  "RestoreMana",
  "RegenHp",
  "BuffAttack",
  "BuffDefense",
] as const;

export type ItemEffectKind = (typeof ITEM_EFFECT_KINDS)[number];

export interface ItemEffect {
  kind: ItemEffectKind;
  /** `value` is a percentage of the hero's maximum (or stat) rather than points. */
  percent: boolean;
  value: number;
  /** How long it lasts; 0 for an immediate effect. */
  turns: number;
}

/**
 * Every event the Combat service sends. The list is also the whitelist of the Hub client:
 * an event type the screen does not know is dropped, never staged.
 */
export const FIGHT_EVENT_TYPES = [
  "TurnStarted",
  "Attacked",
  "AbilityUsed",
  "ItemUsed",
  "Damaged",
  /** The target sidestepped the blow: no damage. */
  "Missed",
  "Healed",
  "ManaRestored",
  "PowerActivated",
  "Defended",
  /** The hero passed its turn. */
  "Passed",
  /** The hero did not act before the deadline: the server passed the turn. */
  "TurnTimedOut",
  "KnockedOut",
  "Victory",
  "Defeat",
] as const;

export type FightEventType = (typeof FIGHT_EVENT_TYPES)[number];

export interface Ability {
  abilityId: string;
  name: string;
  manaCost: number;
  target: AbilityTarget;
}

export interface CombatItem {
  itemId: string;
  name: string;
  category?: string;
  quantity: number;
  effects: ItemEffect[];
}

export type FighterEffectKind = "Buff" | "Debuff" | "StatusEffect";

/** A buff, debuff or status effect a fighter carries; same shape on the wire and on screen. */
export interface FighterEffect {
  id: string;
  name: string;
  kind: FighterEffectKind;
  /** Turns left, the current one included; null when it does not wear off by itself. */
  remainingTurns: number | null;
}

export interface Combatant {
  combatantId: string;
  side: FightSide;
  /** Hero id in Player, or monster definition id in Combat. */
  externalId: string;
  name: string;
  level: number;
  /** Which sprite to draw: "hero", "cave-goblin"... */
  spriteKey: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  attack: number;
  defense: number;
  speed: number;
  traits?: CombatTraits;
  /** Chance of a critical blow in percent, null if absent. */
  criticalChance: number | null;
  /** Chance that the active hero's blow misses this monster, in percent; null when there is none. */
  dodgeChance: number | null;
  /** Chance that this monster's blow misses the active hero, in percent; null when there is none. */
  heroDodgeChance: number | null;
  isDefending: boolean;
  effects: FighterEffect[];
  isKnockedOut: boolean;
  abilities: Ability[];
  items: CombatItem[];
  /** Codes to draw the fighter with: a hero carries the Player class and appearance. */
  visual: CombatVisual;
}

/** Codes only, never an image: the Player catalogue turns a hero's codes into its sprite. */
export interface CombatVisual {
  kind: "hero" | "monster";
  classCode: string | null;
  /** Absent when Player did not send it: `HeroSprite` then applies its default. */
  appearance: HeroAppearance | null;
  equipment?: EquipmentLook[] | null;
  spriteKey: string | null;
  isBoss: boolean;
}

/** One resolved fact; the client replays them in `sequence` order. */
export interface FightEvent {
  sequence: number;
  turn: number;
  type: FightEventType;
  actorId: string | null;
  targetId: string | null;
  /** HP or mana changed (mana spent for `AbilityUsed`), 0 otherwise. */
  amount: number;
  /** Ability or item name. */
  label: string | null;
  /** A critical hit (damage x 1.5). */
  isCritical: boolean;
}

/**
 * Every fight endpoint returns this. `events` is the whole log for GET and POST /combats,
 * and only the events of the action for POST /combats/{id}/actions.
 */
export interface FightResponse {
  fightId: string;
  dungeonRunId: string;
  status: FightStatus;
  encounter: MonsterClass;
  floor: number;
  round: number;
  turn: number;
  activeCombatantId: string | null;
  /** Rest of the current round, active combatant first. */
  upcomingTurns: string[];
  heroes: Combatant[];
  monsters: Combatant[];
  events: FightEvent[];
  encounterId: string;
  /** Server deadline of the hero's turn (UTC ISO): the server clock decides. */
  deadlineUtc: string | null;
  timeMaxSeconds: number;
}

/** A hero's action, sent to `SubmitAction` / `PassTurn` on the Combat Hub. */
export interface FightActionRequest {
  /** Idempotency key of this attempt: a double click is applied once. */
  commandId: string;
  actorId: string;
  type: FightActionType;
  targetId?: string;
  /** Code of the ability, e.g. "warrior-strike". */
  abilityId?: string;
  itemId?: string;
}

// ---- Wire format of the Combat Hub (camelCase JSON of CombatSnapshotDto) ----------------

export interface CombatSnapshotWire {
  id: string;
  runId: string;
  encounterId: string;
  trigger: "collision" | "boss";
  status: "active" | "finished";
  result: "victory" | "defeat" | null;
  floor: number;
  /** The round being played, or the last one once over. Absent from an older Combat. */
  round?: number;
  turn: {
    number: number;
    round: number;
    actorId: string;
    deadlineUtc: string | null;
    timeMaxSeconds: number;
  } | null;
  upcomingTurns: string[];
  fighters: CombatFighterWire[];
  log: CombatEventWire[];
}

export interface BattlePower {
  code: string;
  name: string;
  description: string;
  charges: number;
  threshold: number;
  readyRound: number;
  spent: boolean;
  stacks: number;
  maxStacks: number;
  remainingTurns: number;
}

export interface CombatTraits {
  gear?: { barrier: number; powers: BattlePower[] } | null;
  blockChance: number;
  blockPower: number;
  critDamage: number;
  magicPower: number;
  spellCaster: boolean;
  initiative: number;
  healingReceived: number;
  effectDuration: number;
}
export interface CombatFighterWire {
  id: string;
  side: "hero" | "monster";
  externalId: string;
  name: string;
  level: number;
  currentHp: number;
  maxHp: number;
  currentMana: number;
  maxMana: number;
  attack: number;
  defense: number;
  speed: number;
  state: "active" | "outOfCombat";
  isDefending: boolean;
  items?: CombatItemWire[];
  /** Absent from a Combat service older than this field. */
  effects?: FighterEffect[];
  /** All absent from a Combat service older than these fields. */
  traits?: CombatTraits;
  criticalChance?: number;
  dodgeChance?: number | null;
  heroDodgeChance?: number | null;
  abilities: {
    code: string;
    name: string;
    manaCost: number;
    targetType: AbilityTarget;
    power: number;
  }[];
  visual: {
    kind: "hero" | "monster";
    classCode: string | null;
    equipment?: EquipmentLook[] | null;
    appearance: {
      /** Absent in a combat started before this choice. */
      gender?: string | null;
      skinTone: number;
      hairStyle: string;
      hairColor: number | null;
    } | null;
    spriteKey: string | null;
    isBoss: boolean;
  };
}

export interface CombatItemWire extends Omit<CombatItem, "effects"> {
  /** Absent from a Combat service older than this field; `kind` indexes `ITEM_EFFECT_KINDS`. */
  effects?: (Omit<ItemEffect, "kind"> & { kind: number })[];
}

export interface CombatEventWire {
  sequence: number;
  turn: number;
  type: string;
  actorId: string | null;
  targetId: string | null;
  amount: number;
  label: string | null;
  isCritical: boolean;
}

export interface CombatCommandResultWire {
  commandId: string | null;
  accepted: boolean;
  error: { code: string; message: string } | null;
  snapshot: CombatSnapshotWire | null;
  events: CombatEventWire[];
}
