import { flushPromises } from "@vue/test-utils";
import { effectScope, ref, type EffectScope } from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRunRecap } from "../composables/useRunRecap";
import type { DungeonRunResponse } from "../types";
import fixture from "./fixtures/run-DGPEAP9GWJKZF.json";

const getSummary = vi.fn();
const getRunRewards = vi.fn();
const getSession = vi.fn();
const getRunProgress = vi.fn();
vi.mock("~/features/combat/api/runCombatApi", () => ({
  useRunCombatApi: () => ({ getSummary }),
}));
vi.mock("~/features/rewards/api/rewardsApi", () => ({
  useRewardsApi: () => ({ getRunRewards }),
}));
vi.mock("~/features/player/api/sessionRecapApi", () => ({
  useSessionRecapApi: () => ({ getSession }),
}));
vi.mock("~/features/player/api/heroProgressApi", () => ({
  useHeroProgressApi: () => ({ getRunProgress }),
}));

const run = ref<DungeonRunResponse | null>(null);
let scope: EffectScope;
let report: ReturnType<typeof useRunRecap>;
const progress = (credited: boolean) => [
  {
    heroId: "hero",
    level: 2,
    xpIntoLevel: credited ? 240 : 122,
    xpForNextLevel: 2200,
    lastCombatId: "won",
    lastCombatXp: 118,
    runXp: credited ? 238 : 120,
    runCombatIds: credited ? ["won", "previous"] : ["previous"],
  },
];
const session = () => ({
  sessionId: fixture.gameSessionId,
  dungeonRunId: run.value!.id,
  state: "Completed",
  endedAt: "2026-01-01T01:00:00Z",
  members: [{ id: "hero", name: "Aster" }],
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  run.value = null;
  getSummary.mockImplementation(async (runId: string) => ({
    runId,
    isComplete: true,
    heroes: [{ heroId: "hero", wonCombatIds: ["won"] }],
  }));
  getSession.mockImplementation(async () => session());
  getRunRewards.mockImplementation(async (id: string) => ({
    dungeonRunId: id,
    distributions: [],
  }));
  getRunProgress.mockResolvedValue(progress(true));
  scope = effectScope();
  report = scope.run(() => useRunRecap(() => run.value))!;
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
const finish = () => {
  run.value = { ...fixture, status: "won", heroIds: ["hero"] };
};

it("does not load an active run and publishes the full report only once every source is confirmed", async () => {
  run.value = { ...fixture, status: "active", heroIds: ["hero"] };
  await flushPromises();
  expect(getSummary).not.toHaveBeenCalled();
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(true);
  expect(report.details.value.combat?.runId).toBe(fixture.id);
  expect(report.details.value.progress.hero?.runXp).toBe(238);
  expect(getRunProgress).toHaveBeenCalledWith(
    fixture.id,
    ["hero"],
    expect.any(AbortSignal),
  );
  expect(report.loading.value).toBe(false);
  expect(report.unavailable.value).toEqual([]);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(getRunRewards).toHaveBeenCalledOnce();
});

it("keeps all details private while a service is slow", async () => {
  let resolve!: (value: unknown) => void;
  getSession.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(false);
  expect(report.details.value.combat).toBeNull();
  expect(report.details.value.progress).toEqual({});
  expect(getRunRewards).not.toHaveBeenCalled();
  resolve(session());
  await flushPromises();
  expect(report.ready.value).toBe(true);
});

it("automatically retries a failed loot read without ever showing a partial report", async () => {
  getRunRewards.mockRejectedValueOnce(new Error("unavailable"));
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(false);
  expect(report.loading.value).toBe(true);
  expect(report.details.value.combat).toBeNull();
  expect(report.unavailable.value).toEqual(["Loot"]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(report.ready.value).toBe(true);
  expect(report.unavailable.value).toEqual([]);
  expect(getSummary).toHaveBeenCalledOnce();
});

it("waits for all expected XP credits before reading final loot", async () => {
  getRunProgress
    .mockResolvedValueOnce(progress(false))
    .mockResolvedValue(progress(true));
  finish();
  await flushPromises();
  expect(report.xpPending.value).toBe(true);
  expect(report.ready.value).toBe(false);
  expect(report.details.value.progress).toEqual({});
  expect(getRunRewards).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(report.xpPending.value).toBe(false);
  expect(report.ready.value).toBe(true);
  expect(report.details.value.progress.hero?.runXp).toBe(238);
  expect(getRunRewards).toHaveBeenCalledOnce();
});

it("continues waiting beyond the old 15-second deadline and stops polling after readiness", async () => {
  getRunProgress.mockResolvedValue(progress(false));
  finish();
  await flushPromises();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(report.ready.value).toBe(false);
  expect(report.details.value.combat).toBeNull();
  getRunProgress.mockResolvedValue(progress(true));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(report.ready.value).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("accepts a settled zero-XP exclusion without waiting for a credit that cannot arrive", async () => {
  getRunProgress.mockResolvedValue([
    {
      ...progress(false)[0]!,
      runXp: 0,
      runCombatIds: [],
      runSettledCombatIds: ["won"],
    },
  ]);
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(true);
  expect(report.details.value.progress.hero?.runXp).toBe(0);
});

it("waits for the Player session to be terminal and include the whole original roster", async () => {
  getSession.mockImplementationOnce(async () => ({
    ...session(),
    state: "Active",
    endedAt: null,
  }));
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(false);
  expect(getRunRewards).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(report.ready.value).toBe(true);
});

it("waits for completed combat statistics and discovers any final XP credits", async () => {
  getSummary.mockImplementationOnce(async (runId: string) => ({
    runId,
    isComplete: false,
    heroes: [],
  }));
  getRunProgress
    .mockResolvedValueOnce(progress(false))
    .mockResolvedValue(progress(true));
  finish();
  await flushPromises();
  expect(report.ready.value).toBe(false);
  await vi.advanceTimersByTimeAsync(3000);
  expect(report.ready.value).toBe(true);
});

it("ignores late responses after the run changes and aborts all work on leaving", async () => {
  let resolve!: (value: unknown) => void;
  getSummary.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  finish();
  await flushPromises();
  const oldSignal = getSummary.mock.calls[0]![1] as AbortSignal;
  run.value = { ...run.value!, id: "second-run" };
  await flushPromises();
  resolve({ runId: fixture.id, isComplete: true, heroes: [] });
  await flushPromises();
  expect(oldSignal.aborted).toBe(true);
  expect(report.details.value.combat?.runId).toBe("second-run");
  scope.stop();
  expect(vi.getTimerCount()).toBe(0);
});

it("does not wait for service-owned data in an untracked exploration sandbox", async () => {
  run.value = { ...fixture, status: "won", combatEnabled: false, heroes: [] };
  await flushPromises();
  expect(report.ready.value).toBe(true);
  expect(getSummary).not.toHaveBeenCalled();
  expect(getRunRewards).not.toHaveBeenCalled();
});
