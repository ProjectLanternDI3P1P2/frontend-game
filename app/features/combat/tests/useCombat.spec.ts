import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, type EffectScope } from "vue";
import { flushPromises } from "@vue/test-utils";
import * as api from "../api/combatApi";
import { useCombat } from "../composables/useCombat";
import type { Combatant, FightEvent, FightResponse } from "../types";

vi.mock("../api/combatApi", () => ({
  fetchFight: vi.fn(),
  submitFightAction: vi.fn(),
  onFightChanged: vi.fn(),
  leaveCombat: vi.fn(),
}));

const combatant = (id: string, side: Combatant["side"], hp = 50): Combatant => ({
  combatantId: id,
  side,
  externalId: id,
  name: id,
  level: 1,
  spriteKey: side === "Hero" ? "hero" : "cave-goblin",
  hp,
  maxHp: 50,
  mana: 10,
  maxMana: 10,
  attack: 10,
  defense: 5,
  speed: 5,
  criticalChance: null,
  dodgeChance: null,
  heroDodgeChance: null,
  isDefending: false,
  effects: [],
  isKnockedOut: hp === 0,
  abilities: [],
  items: [],
  visual: {
    kind: side === "Hero" ? "hero" : "monster",
    classCode: null,
    appearance: null,
    spriteKey: null,
    isBoss: false,
  },
});

const fight = (overrides: Partial<FightResponse> = {}): FightResponse => ({
  fightId: "f",
  dungeonRunId: "r",
  encounterId: "e",
  status: "Active",
  encounter: "Ordinary",
  floor: 1,
  round: 1,
  turn: 1,
  activeCombatantId: "aldric",
  upcomingTurns: [],
  heroes: [combatant("aldric", "Hero")],
  monsters: [combatant("goblin", "Monster")],
  events: [],
  deadlineUtc: null,
  timeMaxSeconds: 30,
  ...overrides,
});

describe("useCombat", () => {
  let scope: EffectScope;
  let pushed: ((state: FightResponse) => void) | null;

  beforeEach(() => {
    pushed = null;
    vi.mocked(api.onFightChanged).mockImplementation((listener) => {
      pushed = listener;
    });
    scope = effectScope();
  });

  afterEach(() => {
    scope.stop();
    vi.clearAllMocks();
  });

  it("gives no command to a spectator, even with one hero left standing", async () => {
    vi.mocked(api.fetchFight).mockResolvedValue(fight());
    const combat = useCombat("fight-1", () => false);
    await combat.start();
    expect(combat.fight.value?.activeCombatantId).toBe("aldric");
    expect(combat.hero.value).toBeUndefined();
    combat.dispose();
  });

  it("only lets the owner play and clears targeting when a teammate takes over", async () => {
    const heroes = [combatant("aldric", "Hero"), combatant("lyra", "Hero")];
    vi.mocked(api.fetchFight).mockResolvedValue(fight({ heroes }));
    const combat = scope.run(() => useCombat("f", (id) => id === "lyra"))!;
    await combat.start();
    expect(combat.hero.value).toBeUndefined();
    await combat.pass();
    expect(api.submitFightAction).not.toHaveBeenCalled();
    pushed!(fight({ heroes, turn: 2, activeCombatantId: "lyra" }));
    expect(combat.hero.value?.externalId).toBe("lyra");
    combat.openFight();
    pushed!(fight({ heroes, turn: 3 }));
    expect(combat.step.value.kind).toBe("root");
    expect(combat.hero.value).toBeUndefined();
  });

  it("applies the state pushed during a replay once the replay is over", async () => {
    vi.mocked(api.fetchFight).mockResolvedValue(fight());
    const combat = scope.run(() => useCombat("f"))!;
    await combat.start();

    // The answer of our action arrives at turn 2; a later push (turn 3, the monsters
    // played again after another client's action) lands while the action is in flight.
    let answer!: (state: FightResponse) => void;
    vi.mocked(api.submitFightAction).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const action = combat.defend();
    await flushPromises();
    pushed!(fight({ turn: 3, round: 2 }));
    answer(fight({ turn: 2 }));
    await action;

    expect(combat.fight.value?.turn).toBe(3);
  });

  it("ignores a push that is not newer than the answer", async () => {
    vi.mocked(api.fetchFight).mockResolvedValue(fight());
    const combat = scope.run(() => useCombat("f"))!;
    await combat.start();

    let answer!: (state: FightResponse) => void;
    vi.mocked(api.submitFightAction).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const action = combat.defend();
    await flushPromises();
    pushed!(fight({ turn: 2 }));
    answer(fight({ turn: 2, round: 5 }));
    await action;

    expect(combat.fight.value?.round).toBe(5);
  });

  it("stages the blows of faster monsters before the first command", async () => {
    vi.useFakeTimers();
    try {
      const event = (type: FightEvent["type"], actorId: string, amount = 0) => ({
        sequence: 1,
        turn: 1,
        type,
        actorId,
        targetId: type === "TurnStarted" ? null : "aldric",
        amount,
        label: null,
        isCritical: false,
      });
      const events = [
        event("TurnStarted", "goblin"),
        event("Attacked", "goblin"),
        event("Damaged", "goblin", 12),
        event("TurnStarted", "aldric"),
      ];
      vi.mocked(api.fetchFight).mockResolvedValue(
        fight({ turn: 2, heroes: [combatant("aldric", "Hero", 38)], events }),
      );
      const combat = scope.run(() => useCombat("f"))!;
      const started = combat.start();
      await vi.advanceTimersByTimeAsync(0);

      expect(combat.status.value).toBe("ready");
      expect(combat.gauges.value.aldric?.hp).toBe(50);
      expect(combat.hero.value).toBeUndefined();

      await vi.advanceTimersByTimeAsync(5000);
      await started;

      expect(combat.gauges.value.aldric?.hp).toBe(38);
      expect(combat.log.value).toContain("goblin attacks aldric.");
      expect(combat.hero.value?.combatantId).toBe("aldric");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the dodge chances of the hero who struck until the replay is over", async () => {
    vi.useFakeTimers();
    try {
      const monsters = (dodgeChance: number) => [
        {
          ...combatant("goblin", "Monster"),
          dodgeChance,
          heroDodgeChance: dodgeChance - 2,
        },
      ];
      const event = { sequence: 1, turn: 1, amount: 0, label: null, isCritical: false };
      vi.mocked(api.fetchFight).mockResolvedValue(fight({ monsters: monsters(8) }));
      vi.mocked(api.submitFightAction).mockResolvedValue(
        fight({
          turn: 2,
          monsters: monsters(20),
          events: [
            { ...event, type: "Attacked", actorId: "aldric", targetId: "goblin" },
          ],
        }),
      );
      const combat = scope.run(() => useCombat("f"))!;
      await combat.start();
      const shown = () => {
        const goblin = combat.fight.value?.monsters[0];
        return [goblin?.dodgeChance, goblin?.heroDodgeChance];
      };

      const action = combat.defend();
      await vi.advanceTimersByTimeAsync(0);
      expect(combat.fight.value?.turn).toBe(2);
      expect(shown()).toEqual([8, 6]);

      await vi.advanceTimersByTimeAsync(5000);
      await action;
      expect(shown()).toEqual([20, 18]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not replay the log of a fight past its first round", async () => {
    const base = { sequence: 1, turn: 1, label: null, isCritical: false, amount: 0 };
    vi.mocked(api.fetchFight).mockResolvedValue(
      fight({
        round: 2,
        heroes: [combatant("aldric", "Hero", 38)],
        events: [
          { ...base, type: "Defended", actorId: "aldric", targetId: "aldric" },
          { ...base, type: "Attacked", actorId: "goblin", targetId: "aldric" },
          {
            ...base,
            type: "Damaged",
            actorId: "goblin",
            targetId: "aldric",
            amount: 12,
          },
        ],
      }),
    );
    const combat = scope.run(() => useCombat("f"))!;
    await combat.start();

    expect(combat.gauges.value.aldric?.hp).toBe(38);
    expect(combat.busy.value).toBe(false);
    expect(combat.log.value).toEqual([]);
  });

  it("stages the first round for a player who arrives after it started", async () => {
    vi.useFakeTimers();
    try {
      const base = { turn: 1, label: null, isCritical: false };
      vi.mocked(api.fetchFight).mockResolvedValue(
        fight({
          activeCombatantId: "lyra",
          heroes: [combatant("aldric", "Hero"), combatant("lyra", "Hero")],
          monsters: [combatant("goblin", "Monster", 30)],
          events: [
            {
              ...base,
              sequence: 1,
              type: "Attacked",
              actorId: "aldric",
              targetId: "goblin",
              amount: 0,
            },
            {
              ...base,
              sequence: 2,
              type: "Damaged",
              actorId: "aldric",
              targetId: "goblin",
              amount: 20,
            },
          ],
        }),
      );
      const combat = scope.run(() => useCombat("f", () => false))!;
      const started = combat.start();
      await vi.advanceTimersByTimeAsync(0);
      expect(combat.gauges.value.goblin?.hp).toBe(50);

      await vi.advanceTimersByTimeAsync(5000);
      await started;
      expect(combat.gauges.value.goblin?.hp).toBe(30);
      expect(combat.log.value).toContain("aldric attacks goblin.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stages the blows a teammate's action pushed, once each", async () => {
    vi.useFakeTimers();
    try {
      const heroes = [combatant("aldric", "Hero"), combatant("lyra", "Hero")];
      vi.mocked(api.fetchFight).mockResolvedValue(fight({ heroes, round: 2 }));
      const combat = scope.run(() => useCombat("f", (id) => id === "aldric"))!;
      await combat.start();
      const blow = {
        turn: 2,
        label: null,
        isCritical: false,
        actorId: "lyra",
        targetId: "goblin",
      };
      const events: FightEvent[] = [
        { ...blow, sequence: 7, type: "Attacked", amount: 0 },
        { ...blow, sequence: 8, type: "Damaged", amount: 15 },
      ];
      const after = fight({
        heroes,
        round: 2,
        turn: 2,
        monsters: [combatant("goblin", "Monster", 35)],
        events,
      });

      pushed!(after);
      await vi.advanceTimersByTimeAsync(0);
      expect(combat.busy.value).toBe(true);
      expect(combat.gauges.value.goblin?.hp).toBe(50);
      await vi.advanceTimersByTimeAsync(5000);
      expect(combat.gauges.value.goblin?.hp).toBe(35);
      expect(combat.log.value).toContain("lyra attacks goblin.");
      const lines = combat.log.value.length;

      pushed!(after);
      await vi.advanceTimersByTimeAsync(5000);
      expect(combat.log.value).toHaveLength(lines);
      expect(combat.busy.value).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a push received while idle at once", async () => {
    vi.mocked(api.fetchFight).mockResolvedValue(fight());
    const combat = scope.run(() => useCombat("f"))!;
    await combat.start();

    pushed!(fight({ turn: 4, status: "Victory", activeCombatantId: null }));

    expect(combat.fight.value?.status).toBe("Victory");
  });
});
