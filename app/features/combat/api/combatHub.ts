/**
 * Gameplay of a fight over the Combat service's SignalR Hub (`/hubs/combats`,
 * ADR-GLOB-010). Every call answers an explicit acknowledgement: accepted with the
 * fight snapshot (and the events of this command), or refused with the reason and
 * nothing changed. The snapshot is mapped here to the screen model (`FightResponse`),
 * so the rest of the feature never sees the wire format (ADR-FE-011).
 */
import {
  SignalRHubClient,
  SignalRHubError,
  signalRHubUrl,
} from "~/shared/api/signalRHubClient";
import type {
  HeroAppearance,
  HeroGender,
  HeroHairStyle,
} from "~/features/player/appearance";
import { FIGHT_EVENT_TYPES, ITEM_EFFECT_KINDS } from "../types";
import type {
  CombatCommandResultWire,
  CombatEventWire,
  CombatFighterWire,
  CombatItem,
  CombatItemWire,
  CombatSnapshotWire,
  Combatant,
  FightActionRequest,
  FightEvent,
  FightEventType,
  FightResponse,
  FightStatus,
  ItemEffectKind,
} from "../types";

/** A refusal of the Combat Hub, with its code: validation, notFound, refused, conflict, internal. */
export class CombatHubError extends SignalRHubError {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "CombatHubError";
  }
}

export class CombatHubClient {
  private readonly hub: SignalRHubClient;

  constructor(hubUrl: string, onCombatStateChanged?: (fight: FightResponse) => void) {
    this.hub = new SignalRHubClient(hubUrl, {
      CombatStateChanged: ([snapshot]) =>
        onCombatStateChanged?.(toFight(snapshot as CombatSnapshotWire, [])),
    });
  }

  /**
   * Joins the fight's group and returns its state with the whole log. Calling it again
   * resynchronizes; the server first passes the turns whose deadline is over.
   */
  async joinCombat(combatId: string): Promise<FightResponse> {
    const ack = await this.hub.invoke<CombatCommandResultWire>("JoinCombat", {
      combatId,
    });
    const snapshot = accept(ack);
    return toFight(snapshot, snapshot.log);
  }

  /** The active hero acts; the answer carries only the events of this action. */
  async submitAction(
    combatId: string,
    action: FightActionRequest,
  ): Promise<FightResponse> {
    const ack =
      action.type === "Pass"
        ? await this.hub.invoke<CombatCommandResultWire>("PassTurn", {
            commandId: action.commandId,
            combatId,
            actorId: action.actorId,
          })
        : await this.hub.invoke<CombatCommandResultWire>("SubmitAction", {
            commandId: action.commandId,
            combatId,
            actorId: action.actorId,
            type: action.type.toLowerCase(),
            targetId: action.targetId ?? null,
            abilityCode: action.abilityId ?? null,
            itemId: action.itemId ?? null,
          });
    return toFight(accept(ack), ack.events);
  }

  disconnect(): Promise<void> {
    return this.hub.disconnect();
  }
}

export function combatHubUrl(gatewayUrl: string): string {
  return signalRHubUrl(gatewayUrl, "/hubs/combats");
}

function accept(ack: CombatCommandResultWire): CombatSnapshotWire {
  if (!ack.accepted || !ack.snapshot) {
    throw new CombatHubError(
      ack.error?.message ?? "The combat command was rejected.",
      ack.error?.code ?? "internal",
    );
  }
  return ack.snapshot;
}

/** Wire snapshot -> screen model. `events`: the whole log on join, the action's on a command. */
export function toFight(
  snapshot: CombatSnapshotWire,
  events: CombatEventWire[],
): FightResponse {
  const fighters = snapshot.fighters.map(toCombatant);
  return {
    fightId: snapshot.id,
    dungeonRunId: snapshot.runId,
    encounterId: snapshot.encounterId,
    status: statusOf(snapshot),
    encounter: snapshot.trigger === "boss" ? "Boss" : "Ordinary",
    floor: snapshot.floor,
    round: snapshot.turn?.round ?? 0,
    turn: snapshot.turn?.number ?? 0,
    activeCombatantId: snapshot.turn?.actorId ?? null,
    upcomingTurns: snapshot.upcomingTurns,
    heroes: fighters.filter((fighter) => fighter.side === "Hero"),
    monsters: fighters.filter((fighter) => fighter.side === "Monster"),
    events: events.flatMap((event) => toEvent(event) ?? []),
    deadlineUtc: snapshot.turn?.deadlineUtc ?? null,
    timeMaxSeconds: snapshot.turn?.timeMaxSeconds ?? 0,
  };
}

function statusOf(snapshot: CombatSnapshotWire): FightStatus {
  if (snapshot.status === "active") return "Active";
  return snapshot.result === "victory" ? "Victory" : "Defeat";
}

function toCombatant(fighter: CombatFighterWire): Combatant {
  const isHero = fighter.side === "hero";
  const appearance: HeroAppearance | null = fighter.visual.appearance
    ? {
        // Codes from Player; HeroSprite resolves an unknown one to its default.
        gender: fighter.visual.appearance.gender as HeroGender,
        skinTone: fighter.visual.appearance.skinTone,
        hairStyle: fighter.visual.appearance.hairStyle as HeroHairStyle,
        hairColor: fighter.visual.appearance.hairColor,
      }
    : null;
  return {
    combatantId: fighter.id,
    side: isHero ? "Hero" : "Monster",
    externalId: fighter.externalId,
    name: fighter.name,
    level: fighter.level,
    spriteKey: isHero ? "hero" : (fighter.visual.spriteKey ?? "unknown"),
    hp: fighter.currentHp,
    maxHp: fighter.maxHp,
    mana: fighter.currentMana,
    maxMana: fighter.maxMana,
    attack: fighter.attack,
    defense: fighter.defense,
    speed: fighter.speed,
    isDefending: fighter.isDefending,
    effects: fighter.effects ?? [],
    isKnockedOut: fighter.state === "outOfCombat",
    abilities: fighter.abilities.map((ability) => ({
      abilityId: ability.code,
      name: ability.name,
      manaCost: ability.manaCost,
      target: ability.targetType,
    })),
    items: (fighter.items ?? []).map(toItem),
    visual: {
      kind: fighter.visual.kind,
      classCode: fighter.visual.classCode,
      appearance,
      spriteKey: fighter.visual.spriteKey,
      isBoss: fighter.visual.isBoss,
    },
  };
}

function toItem(item: CombatItemWire): CombatItem {
  return {
    itemId: item.itemId,
    name: item.name,
    category: item.category,
    quantity: item.quantity,
    effects: (item.effects ?? []).map((effect) => ({
      kind: toItemEffectKind(effect.kind),
      percent: effect.percent,
      value: effect.value,
      turns: effect.turns,
    })),
  };
}

function toItemEffectKind(kind: number | string): ItemEffectKind {
  return (
    ITEM_EFFECT_KINDS.find((name, index) => kind === index || kind === name) ??
    "Unsupported"
  );
}

const KNOWN_EVENT_TYPES: ReadonlySet<string> = new Set(FIGHT_EVENT_TYPES);

/**
 * The service names its events in camelCase. A type the screen does not know (the back
 * added one) is dropped rather than cast: a staged event of an unknown type would reach
 * `describeEvent` and the choreography with nothing to play.
 */
function toEvent(event: CombatEventWire): FightEvent | null {
  const type = event.type.charAt(0).toUpperCase() + event.type.slice(1);
  if (!KNOWN_EVENT_TYPES.has(type)) return null;
  return {
    sequence: event.sequence,
    turn: event.turn,
    type: type as FightEventType,
    actorId: event.actorId,
    targetId: event.targetId,
    amount: event.amount,
    label: event.label,
    isCritical: event.isCritical,
  };
}
