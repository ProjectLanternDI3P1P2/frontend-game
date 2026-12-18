/**
 * Pure helpers of the combat screen. The service resolves every outcome (ADR-FE-008): the
 * client only chooses an action, then replays the events it gets back.
 */
import type {
  Ability,
  Combatant,
  CombatItem,
  FightEvent,
  FightResponse,
  FightStatus,
  ItemEffect,
  ItemEffectKind,
} from "./types";

/** What the player is choosing in the command panel. */
export type CommandStep =
  | { kind: "root" }
  | { kind: "fight" }
  | { kind: "items" }
  | { kind: "target"; action: PendingAction };

/** An action waiting for its target. */
export type PendingAction =
  | { type: "Attack" }
  | { type: "Ability"; ability: Ability }
  | { type: "Item"; item: CombatItem };

/** HP and mana as shown on screen, which lag behind the service while events replay. */
export interface Gauges {
  hp: number;
  mana: number;
}

export function allCombatants(fight: FightResponse): Combatant[] {
  return [...fight.heroes, ...fight.monsters];
}

/**
 * Who plays in the next round, first to last: the fighters still standing, ordered as the
 * Combat service orders a round (fastest first, a hero before a monster of the same speed,
 * then their place in the fight).
 */
// shortcut: mirrors CombatInstance's round order; send it in the snapshot if that rule changes.
export function nextRoundOrder(fight: FightResponse): string[] {
  const isMonster = (combatant: Combatant) => Number(combatant.side !== "Hero");
  return allCombatants(fight)
    .map((combatant, index) => ({ combatant, index }))
    .filter(({ combatant }) => !combatant.isKnockedOut)
    .sort(
      (a, b) =>
        b.combatant.speed - a.combatant.speed ||
        isMonster(a.combatant) - isMonster(b.combatant) ||
        a.index - b.index,
    )
    .map(({ combatant }) => combatant.combatantId);
}

export function findCombatant(
  fight: FightResponse,
  id: string | null,
): Combatant | undefined {
  return id ? allCombatants(fight).find((c) => c.combatantId === id) : undefined;
}

/** The hero whose turn it is, if a hero must act. */
export function activeHero(fight: FightResponse): Combatant | undefined {
  if (fight.status !== "Active") return undefined;
  return fight.heroes.find((hero) => hero.combatantId === fight.activeCombatantId);
}

/**
 * Who can be picked for an action: monsters for an attack, heroes for a heal or a potion.
 * Null when the action needs no target (area, self).
 */
export function targetsFor(
  fight: FightResponse,
  action: PendingAction,
): Combatant[] | null {
  const standing = (list: Combatant[]) => list.filter((c) => !c.isKnockedOut);
  switch (action.type) {
    case "Attack":
      return standing(fight.monsters);
    case "Item":
      return standing(fight.heroes);
    case "Ability":
      switch (action.ability.target) {
        case "SingleEnemy":
          return standing(fight.monsters);
        case "SingleAlly":
          return standing(fight.heroes);
        default:
          return null;
      }
  }
}

/**
 * The odds of a fighter in words, e.g. "Critical 15%, dodge 8%, you dodge 6%"; empty when
 * none is known.
 */
export function describeOdds({
  criticalChance,
  dodgeChance,
  heroDodgeChance,
}: Pick<Combatant, "criticalChance" | "dodgeChance" | "heroDodgeChance">): string {
  const words = [
    criticalChance !== null && `critical ${criticalChance}%`,
    dodgeChance !== null && `dodge ${dodgeChance}%`,
    heroDodgeChance !== null && `you dodge ${heroDodgeChance}%`,
  ]
    .filter(Boolean)
    .join(", ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function canAfford(hero: Combatant, ability: Ability): boolean {
  return hero.mana >= ability.manaCost;
}

/**
 * Why the hero cannot use an item now, to show on it; null when it can be used. Guidance
 * only, from the gauges on screen: the service still decides.
 */
export function itemBlockReason(
  item: CombatItem,
  hero: Combatant,
  gauges: Gauges,
): string | null {
  const only = (kind: ItemEffectKind) => item.effects.every((e) => e.kind === kind);
  if (item.quantity <= 0) return "None left";
  // The service refuses an item as soon as one of its effects is unsupported.
  if (item.effects.length === 0 || item.effects.some((e) => e.kind === "Unsupported"))
    return "No usable effect";
  if (only("RestoreHp") && gauges.hp >= hero.maxHp) return "HP already full";
  if (only("RestoreMana") && gauges.mana >= hero.maxMana) return "Mana already full";
  return null;
}

/** What an item gives to this hero, e.g. "+25 HP"; empty when the screen knows no effect of it. */
export function describeItem(item: CombatItem, hero: Combatant): string {
  return item.effects
    .flatMap((effect) => describeItemEffect(effect, hero) ?? [])
    .join(", ");
}

function describeItemEffect(effect: ItemEffect, hero: Combatant): string | null {
  const duration = `for ${effect.turns} turn${effect.turns === 1 ? "" : "s"}`;
  const buff = effect.percent ? `${effect.value}%` : effectAmount(effect, 0);
  switch (effect.kind) {
    case "RestoreHp":
      return `+${effectAmount(effect, hero.maxHp)} HP`;
    case "RestoreMana":
      return `+${effectAmount(effect, hero.maxMana)} MP`;
    case "RegenHp":
      return `+${effectAmount(effect, hero.maxHp)} HP ${duration}`;
    case "BuffAttack":
      return `+${buff} attack ${duration}`;
    case "BuffDefense":
      return `+${buff} defense ${duration}`;
    case "Unsupported":
      return null;
  }
}

/** Same rounding as the service's `ItemEffect.Amount`: a half goes to the even number. */
function effectAmount(effect: ItemEffect, basis: number): number {
  const exact = effect.percent ? (basis * effect.value) / 100 : effect.value;
  const rounded = Math.round(exact);
  const isOddHalf = rounded - exact === 0.5 && rounded % 2 !== 0;
  return Math.max(0, isOddHalf ? rounded - 1 : rounded);
}

export function gaugesOf(fight: FightResponse): Record<string, Gauges> {
  return Object.fromEntries(
    allCombatants(fight).map((c) => [c.combatantId, { hp: c.hp, mana: c.mana }]),
  );
}

/**
 * The gauges before the monsters' opening blows, when faster monsters played before any
 * hero could act; null when there is no opening to stage (hero first, or fight under way).
 */
export function openingGauges(fight: FightResponse): Record<string, Gauges> | null {
  const heroes = new Set(fight.heroes.map((hero) => hero.combatantId));
  const heroPlayed = fight.events.some(
    (e) => e.type !== "TurnStarted" && e.actorId !== null && heroes.has(e.actorId),
  );
  if (heroPlayed || !fight.events.some((e) => e.type === "Attacked")) return null;

  const gauges = gaugesOf(fight);
  for (const event of fight.events) {
    const target = event.targetId ? gauges[event.targetId] : undefined;
    if (event.type === "Damaged" && target) target.hp += event.amount;
  }
  return gauges;
}

/** Moves the displayed gauges by one event. Returns a new record. */
export function applyEvent(
  gauges: Record<string, Gauges>,
  event: FightEvent,
): Record<string, Gauges> {
  const next = { ...gauges };
  const change = (id: string | null, hp: number, mana: number) => {
    if (!id || !next[id]) return;
    next[id] = {
      hp: Math.max(0, next[id].hp + hp),
      mana: Math.max(0, next[id].mana + mana),
    };
  };
  switch (event.type) {
    case "Damaged":
      change(event.targetId, -event.amount, 0);
      break;
    case "Healed":
      change(event.targetId, event.amount, 0);
      break;
    case "ManaRestored":
      change(event.targetId, 0, event.amount);
      break;
    case "AbilityUsed":
      change(event.actorId, 0, -event.amount);
      break;
  }
  return next;
}

/** A sentence for the battle log and the screen reader; null for silent events. */
export function describeEvent(
  event: FightEvent,
  nameOf: (id: string | null) => string,
): string | null {
  const actor = nameOf(event.actorId);
  const target = nameOf(event.targetId);
  switch (event.type) {
    case "TurnStarted":
      return null;
    case "Passed":
      return `${actor} waits.`;
    case "TurnTimedOut":
      return `${actor} hesitated too long: the turn passes.`;
    case "Attacked":
      return `${actor} attacks ${target}.`;
    case "AbilityUsed":
      return event.targetId && event.targetId !== event.actorId
        ? `${actor} casts ${event.label} on ${target}.`
        : `${actor} casts ${event.label}.`;
    case "ItemUsed":
      return event.targetId === event.actorId
        ? `${actor} drinks a ${event.label}.`
        : `${actor} gives a ${event.label} to ${target}.`;
    case "Damaged":
      return event.isCritical
        ? `Critical hit! ${target} loses ${event.amount} HP.`
        : `${target} loses ${event.amount} HP.`;
    case "Missed":
      return `${target} dodges!`;
    case "Healed":
      return `${target} recovers ${event.amount} HP.`;
    case "ManaRestored":
      return `${target} recovers ${event.amount} mana.`;
    case "Defended":
      return `${actor} stands on guard.`;
    case "KnockedOut":
      return `${target} is knocked out!`;
    case "Victory":
      return "Victory!";
    case "Defeat":
      return "The party has fallen…";
  }
}

export function outcomeTitle(status: FightStatus): string {
  switch (status) {
    case "Victory":
      return "Victory!";
    case "Defeat":
      return "Defeat…";
    default:
      return "";
  }
}

// --- Staging -------------------------------------------------------------------------------

/**
 * One beat of the replay: an action (or a turn start, or the end of the fight) and the
 * consequences that follow it — hits, heals, knock-outs. The screen plays a beat as one
 * choreography: the attacker runs in, strikes, the targets react, the attacker goes back.
 */
export interface Beat {
  head: FightEvent;
  effects: FightEvent[];
}

const CONSEQUENCES: ReadonlySet<FightEvent["type"]> = new Set([
  "Damaged",
  "Missed",
  "Healed",
  "ManaRestored",
  "KnockedOut",
]);

export function groupIntoBeats(events: readonly FightEvent[]): Beat[] {
  const beats: Beat[] = [];
  for (const event of events) {
    const current = beats.at(-1);
    if (CONSEQUENCES.has(event.type) && current) current.effects.push(event);
    else beats.push({ head: event, effects: [] });
  }
  return beats;
}

/** How an ability looks on screen. */
export type AbilityStyle = "melee" | "fireball" | "frost" | "heal" | "shield";

/**
 * Known abilities by code (the Player skill code, stable whatever the label shown); the
 * others by what they target.
 */
const ABILITY_STYLES: Readonly<Record<string, AbilityStyle>> = {
  "warrior-strike": "melee",
  "mage-bolt": "fireball",
};

export function abilityStyle(
  code: string | null | undefined,
  target: Ability["target"] | undefined,
): AbilityStyle {
  const known = code ? ABILITY_STYLES[code] : undefined;
  if (known) return known;
  switch (target) {
    case "AllEnemies":
      return "frost";
    case "SingleAlly":
      return "heal";
    case "Self":
      return "shield";
    default:
      return "melee";
  }
}

/**
 * The page to go back to once the fight is over, from the `returnTo` of the URL: only a
 * path of this site. Anything that a browser could read as another site (`//x.com`,
 * `/\x.com`, `https://x.com`, a control character stripped by the URL parser) or an absent
 * value gives the fallback.
 */
export function safeReturnPath(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}

/** The way back to the run, flagged with the fight just left so that the run can tell. */
export function continuePath(returnTo: string, fightId: string): string {
  const separator = returnTo.includes("?") ? "&" : "?";
  return `${returnTo}${separator}fromCombat=${encodeURIComponent(fightId)}`;
}

/** A hit worth shaking the screen: a fifth of the target's health or more. */
export function isHeavyHit(amount: number, maxHp: number): boolean {
  return maxHp > 0 && amount * 5 >= maxHp;
}

/** How worrying a health bar is: above half, above a fifth, or close to the knock-out. */
export type HpTone = "high" | "medium" | "low";

export function hpTone(hp: number, maxHp: number): HpTone {
  if (hp * 2 > maxHp) return "high";
  return hp * 5 > maxHp ? "medium" : "low";
}

/** Colour of each party slot in the panel, as in the art team's mock-up. */
export const PARTY_TONES = ["red", "yellow", "grey", "blue"] as const;
export type PartyTone = (typeof PARTY_TONES)[number];

export function partyTone(index: number): PartyTone {
  return PARTY_TONES[index % PARTY_TONES.length]!;
}
