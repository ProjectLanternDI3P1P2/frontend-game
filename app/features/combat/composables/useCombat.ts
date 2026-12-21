/**
 * State of one fight on screen.
 *
 * The service is the authority (ADR-FE-008): the player picks an action, the service
 * resolves it together with the monsters' turns and returns the events. The screen then
 * STAGES them beat by beat (see `combatChoreography.ts`): the attacker runs in and strikes,
 * the target recoils, the gauges go down, the attacker runs back. Then it settles on the
 * new state. A refused action (409) or a network error re-reads the fight.
 */
import { computed, onScopeDispose, ref, shallowRef } from "vue";
import {
  fetchFight,
  leaveCombat,
  onFightChanged,
  submitFightAction,
} from "../api/combatApi";
import { CombatHubError } from "../api/combatHub";
import { perform } from "../combatChoreography";
import type { CommandStep, Gauges, PendingAction } from "../combatRules";
import {
  activeHero,
  applyEvent,
  describeEvent,
  findCombatant,
  gaugesOf,
  groupIntoBeats,
  openingGauges,
  targetsFor,
} from "../combatRules";
import type {
  Ability,
  Combatant,
  CombatItem,
  FightActionRequest,
  FightEvent,
  FightResponse,
} from "../types";
import { TIMING, useBattleStage } from "./useBattleStage";

export type CombatScreenStatus = "loading" | "ready" | "error";

const LOG_SIZE = 5;

function toRequest(
  action: PendingAction,
  target?: Combatant,
): Omit<FightActionRequest, "commandId" | "actorId"> {
  const targetId = target?.combatantId;
  switch (action.type) {
    case "Attack":
      return { type: "Attack", targetId };
    case "Ability":
      return { type: "Ability", abilityId: action.ability.abilityId, targetId };
    case "Item":
      return { type: "Item", itemId: action.item.itemId, targetId };
  }
}

export function useCombat(fightId: string, ownsHero?: (id: string) => boolean) {
  const fight = shallowRef<FightResponse | null>(null);
  const gauges = ref<Record<string, Gauges>>({});
  const status = ref<CombatScreenStatus>("loading");
  const errorMessage = ref<string | null>(null);
  const step = ref<CommandStep>({ kind: "root" });
  const log = ref<string[]>([]);
  const announcement = ref("");
  /** True while a request is in flight or events are replaying: the panel is locked. */
  const busy = ref(false);
  /** The turn shown while replaying: the monster playing, not yet the next hero. */
  const shownTurnId = ref<string | null>(null);
  const stage = useBattleStage();

  const hero = computed(() => {
    const current = fight.value;
    if (!current || busy.value) return undefined;
    const actor = activeHero(current);
    if (actor && ownsHero && !ownsHero(actor.externalId)) return undefined;
    return actor;
  });
  const targets = computed(() =>
    hero.value && fight.value && step.value.kind === "target"
      ? (targetsFor(fight.value, step.value.action) ?? [])
      : [],
  );
  const isOver = computed(
    () => fight.value !== null && fight.value.status !== "Active",
  );

  /** Seconds left to the hero's turn, from the server deadline (the server clock decides). */
  const secondsLeft = ref<number | null>(null);
  let ticker: ReturnType<typeof setInterval> | null = null;
  /** The last state pushed while the screen was busy, staged once it is free. */
  let latestPush: FightResponse | null = null;
  /** The last event staged or shown: a push or a join stages only the ones after it. */
  let shownSequence = 0;
  let resyncOnDeadline = false;

  function tick(): void {
    const deadline = fight.value?.deadlineUtc;
    if (!deadline || isOver.value) {
      secondsLeft.value = null;
      return;
    }
    const left = Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000));
    secondsLeft.value = left;
    // At zero the server passes the turn on the next join: ask for it once.
    if (left === 0 && !busy.value && !resyncOnDeadline) {
      resyncOnDeadline = true;
      void whileBusy(resynchronise);
    }
  }

  async function start(): Promise<void> {
    status.value = "loading";
    errorMessage.value = null;
    try {
      onFightChanged((pushed) => {
        // Another client or the server changed the fight: its blows are staged too. While
        // the screen is busy, the latest push waits for it to be free.
        if (busy.value || status.value !== "ready") latestPush = pushed;
        // A state that only moved on shows at once; blows lock the panel while they play.
        else if (hasFreshBlows(pushed)) void whileBusy(() => catchUp(pushed));
        else void catchUp(pushed);
      });
      const state = await fetchFight(fightId);
      const opening = openingGauges(state);
      if (!opening) show(state);
      status.value = "ready";
      ticker ??= setInterval(tick, 250);
      if (opening) await playOpening(state, opening);
      else await whileBusy(drainPushes);
    } catch (error) {
      status.value = "error";
      errorMessage.value = describe(error);
    }
  }

  /** Faster monsters struck before the first hero's turn: show it, not only its outcome. */
  async function playOpening(
    state: FightResponse,
    before: Record<string, Gauges>,
  ): Promise<void> {
    busy.value = true;
    try {
      gauges.value = before;
      fight.value = { ...state, activeCombatantId: null };
      await stage.wait(TIMING.opening);
      await replay(state);
      await drainPushes();
    } finally {
      busy.value = false;
    }
  }

  /** Runs a staging with the panel locked; pushes received meanwhile are staged after it. */
  async function whileBusy(task: () => Promise<void>): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    try {
      await task();
      await drainPushes();
    } finally {
      busy.value = false;
    }
  }

  function dispose(): void {
    if (ticker) clearInterval(ticker);
    ticker = null;
    void leaveCombat();
  }

  onScopeDispose(dispose);

  function show(state: FightResponse): void {
    if (fight.value?.activeCombatantId !== state.activeCombatantId)
      step.value = { kind: "root" };
    fight.value = state;
    shownSequence = Math.max(shownSequence, ...state.events.map((e) => e.sequence));
    resyncOnDeadline = false;
    gauges.value = gaugesOf(state);
    shownTurnId.value = state.activeCombatantId;
    stage.reset(
      [...state.heroes, ...state.monsters]
        .filter((c) => c.isKnockedOut)
        .map((c) => c.combatantId),
    );
  }

  // --- Command panel -------------------------------------------------------------------

  function openFight(): void {
    step.value = { kind: "fight" };
  }

  function openItems(): void {
    step.value = { kind: "items" };
  }

  function back(): void {
    if (step.value.kind !== "target") {
      step.value = { kind: "root" };
    } else {
      step.value =
        step.value.action.type === "Item" ? { kind: "items" } : { kind: "fight" };
    }
  }

  function attack(): void {
    chooseTarget({ type: "Attack" });
  }

  function useAbility(ability: Ability): void {
    chooseTarget({ type: "Ability", ability });
  }

  function useItem(item: CombatItem): void {
    const actor = hero.value;
    if (actor)
      void act({ type: "Item", itemId: item.itemId, targetId: actor.combatantId });
  }

  function defend(): Promise<void> {
    return act({ type: "Defend" });
  }

  function pass(): Promise<void> {
    return act({ type: "Pass" });
  }

  /** Asks for a target, or acts at once when the action has none to pick. */
  function chooseTarget(action: PendingAction): void {
    if (!fight.value) return;
    const candidates = targetsFor(fight.value, action);
    if (candidates === null) {
      void act(toRequest(action));
    } else if (candidates.length === 1) {
      void act(toRequest(action, candidates[0]));
    } else {
      step.value = { kind: "target", action };
    }
  }

  function pickTarget(target: Combatant): Promise<void> | undefined {
    if (step.value.kind !== "target") return;
    if (!targets.value.some((c) => c.combatantId === target.combatantId)) return;
    return act(toRequest(step.value.action, target));
  }

  // --- Resolution ------------------------------------------------------------------------

  async function act(
    action: Omit<FightActionRequest, "commandId" | "actorId">,
  ): Promise<void> {
    const actor = hero.value;
    if (!actor || busy.value) return;

    busy.value = true;
    errorMessage.value = null;
    step.value = { kind: "root" };
    try {
      const updated = await submitFightAction(fightId, {
        ...action,
        commandId: crypto.randomUUID(),
        actorId: actor.combatantId,
      });
      await replay(updated);
      await drainPushes();
    } catch (error) {
      errorMessage.value = describe(error);
      await resynchronise();
    } finally {
      busy.value = false;
    }
  }

  function hasFreshBlows(state: FightResponse): boolean {
    return state.events.some(
      (e) => e.sequence > shownSequence && e.type !== "TurnStarted",
    );
  }

  /** Stages the pushed states one after the other, until none is waiting. */
  async function drainPushes(): Promise<void> {
    while (latestPush) {
      const pushed = latestPush;
      latestPush = null;
      await catchUp(pushed);
    }
  }

  /**
   * Stages the blows of a state the screen has not shown yet: those of a teammate, of the
   * monsters after a passed turn. A state that only moved on is shown as it is; one that is
   * not newer than the screen changes nothing, unless `always` (a resynchronisation).
   */
  async function catchUp(state: FightResponse, always = false): Promise<void> {
    if (hasFreshBlows(state)) {
      const fresh = state.events.filter((e) => e.sequence > shownSequence);
      await replay({ ...state, events: fresh });
      return;
    }
    const current = fight.value;
    const movedOn =
      !current ||
      state.turn > current.turn ||
      (state.status !== "Active" && current.status === "Active");
    if (always || movedOn) show(state);
  }

  /** Stages the events of the last action beat by beat, then settles on the new state. */
  async function replay(updated: FightResponse): Promise<void> {
    const nameOf = (id: string | null) => findCombatant(updated, id)?.name ?? "";
    const before = fight.value;
    // Names and sprites of the new state; gauges still those before the action, and so are the
    // dodge chances: the new ones are against the next hero, who is not playing yet.
    fight.value = {
      ...updated,
      activeCombatantId: shownTurnId.value,
      monsters: updated.monsters.map((monster) => {
        const shown = before?.monsters.find(
          (m) => m.combatantId === monster.combatantId,
        );
        return {
          ...monster,
          dodgeChance: shown?.dodgeChance ?? null,
          heroDodgeChance: shown?.heroDodgeChance ?? null,
        };
      }),
    };

    const context = {
      fight: updated,
      stage,
      apply: (event: FightEvent) => {
        gauges.value = applyEvent(gauges.value, event);
        const line = describeEvent(event, nameOf);
        if (line) say(line);
      },
      turn: (id: string | null) => (shownTurnId.value = id),
    };
    for (const beat of groupIntoBeats(updated.events)) {
      await perform(beat, context);
    }
    show(updated);
  }

  function say(line: string): void {
    log.value = [...log.value, line].slice(-LOG_SIZE);
    // Re-announce identical messages: screen readers ignore unchanged text.
    announcement.value = "";
    queueMicrotask(() => (announcement.value = line));
  }

  /** The service refused or the outcome is unknown: its state wins (ADR-FE-008). */
  async function resynchronise(): Promise<void> {
    latestPush = null;
    try {
      await catchUp(await fetchFight(fightId), true);
    } catch (error) {
      errorMessage.value = describe(error);
    }
  }

  return {
    fight,
    gauges,
    status,
    errorMessage,
    step,
    log,
    announcement,
    busy,
    stage,
    shownTurnId,
    hero,
    targets,
    isOver,
    secondsLeft,
    start,
    dispose,
    pass,
    openFight,
    openItems,
    back,
    attack,
    useAbility,
    useItem,
    defend,
    pickTarget,
  };
}

function describe(error: unknown): string {
  if (error instanceof CombatHubError) return error.message;
  return error instanceof Error ? error.message : "Unexpected error.";
}
