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
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  run.value = null;
  getSummary.mockImplementation(async (runId: string) => ({
    runId,
    heroes: [{ heroId: "hero", wonCombatIds: ["won"] }],
  }));
  getSession.mockResolvedValue({ dungeonRunId: fixture.id, members: [] });
  getRunRewards.mockResolvedValue({ dungeonRunId: fixture.id, distributions: [] });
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

it("reads nothing for an active game and loads each confirmed data source for a completed run", async () => {
  expect(getSummary).not.toHaveBeenCalled();
  finish();
  await flushPromises();
  expect(report.details.value.combat?.runId).toBe(fixture.id);
  expect(report.details.value.progress.hero?.runXp).toBe(238);
  expect(getRunProgress).toHaveBeenCalledWith(
    fixture.id,
    ["hero"],
    expect.any(AbortSignal),
  );
  expect(report.loading.value).toBe(false);
  expect(report.unavailable.value).toEqual([]);
});

it("keeps independent statistics and XP visible when the loot service fails", async () => {
  getRunRewards.mockRejectedValue(new Error("unavailable"));
  finish();
  await flushPromises();
  expect(report.details.value.combat).not.toBeNull();
  expect(report.details.value.progress.hero?.level).toBe(2);
  expect(report.unavailable.value).toEqual(["Loot"]);
  getRunRewards.mockResolvedValue({ dungeonRunId: fixture.id, distributions: [] });
  await report.refresh();
  expect(report.unavailable.value).toEqual([]);
});

it("waits for the run's expected combat credits without treating the last fight's XP as the run total", async () => {
  getRunProgress
    .mockResolvedValueOnce(progress(false))
    .mockResolvedValue(progress(true));
  finish();
  await flushPromises();
  expect(report.xpPending.value).toBe(true);
  expect(report.details.value.progress.hero?.runXp).toBe(120);
  await vi.advanceTimersByTimeAsync(1000);
  expect(report.xpPending.value).toBe(false);
  expect(report.details.value.progress.hero?.runXp).toBe(238);
});

it("limits automatic XP retries and cancels them when the report closes", async () => {
  getRunProgress.mockResolvedValue(progress(false));
  finish();
  await flushPromises();
  await vi.advanceTimersByTimeAsync(20_000);
  const calls = getRunProgress.mock.calls.length;
  expect(calls).toBeLessThanOrEqual(16);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(getRunProgress).toHaveBeenCalledTimes(calls);
  scope.stop();
  expect(vi.getTimerCount()).toBe(0);
});

it("ignores a late response from a previous run", async () => {
  let resolve!: (value: unknown) => void;
  getSummary.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  finish();
  await flushPromises();
  run.value = { ...run.value!, id: "second-run" };
  await flushPromises();
  resolve({ runId: fixture.id, heroes: [] });
  await flushPromises();
  expect(report.details.value.combat?.runId).toBe("second-run");
});
