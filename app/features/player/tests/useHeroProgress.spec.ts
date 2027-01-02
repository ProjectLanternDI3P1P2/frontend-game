import { flushPromises } from "@vue/test-utils";
import { effectScope, type EffectScope } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHeroProgressApi } from "../api/heroProgressApi";
import { useHeroProgress } from "../composables/useHeroProgress";
import type { HeroProgress } from "../types";
import { GatewayError, type GatewayClient } from "~/shared/utils/gateway";

const xp = (heroId: string, lastCombatId: string | null = null): HeroProgress => ({
  heroId,
  level: 1,
  xpIntoLevel: 0,
  xpForNextLevel: 1000,
  lastCombatId,
  lastCombatXp: null,
});

it("asks for every hero in one request", async () => {
  const get = vi.fn();
  await createHeroProgressApi({ get } as unknown as GatewayClient).getProgress([
    "aldric",
    "lyra",
  ]);

  expect(get).toHaveBeenCalledExactlyOnceWith("leaderboard/heroes/progress", {
    query: { heroId: ["aldric", "lyra"] },
    signal: undefined,
    optional: true,
  });
});

describe("useHeroProgress", () => {
  const getProgress = vi.fn<(ids: string[]) => Promise<HeroProgress[]>>();
  let scope: EffectScope;
  let heroes: ReturnType<typeof useHeroProgress>;

  beforeEach(() => {
    vi.useFakeTimers();
    scope = effectScope();
    heroes = scope.run(() => useHeroProgress({ getProgress }))!;
  });
  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
    getProgress.mockReset();
  });

  it("retains each hero's last XP through a transient failure and a partial response", async () => {
    getProgress
      .mockResolvedValueOnce([xp("aldric"), xp("lyra")])
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce([xp("lyra", "new")])
      .mockResolvedValueOnce([xp("aldric", "new"), xp("lyra", "new")]);
    await heroes.refresh(["aldric", "lyra"]);
    await heroes.refresh(["aldric", "lyra"]);
    expect(heroes.progress.value).toEqual({ aldric: xp("aldric"), lyra: xp("lyra") });
    await vi.advanceTimersByTimeAsync(1000);
    expect(heroes.progress.value).toEqual({
      aldric: xp("aldric"),
      lyra: xp("lyra", "new"),
    });
    await vi.advanceTimersByTimeAsync(20000);
    expect(heroes.progress.value.aldric?.lastCombatId).toBe("new");
    expect(getProgress).toHaveBeenCalledTimes(4);
    expect(heroes.unavailable.value).toBe(false);
  });

  it("recovers automatically from an unavailable route or an empty first read", async () => {
    getProgress
      .mockRejectedValueOnce(
        new GatewayError(404, { code: "NO_ROUTE", message: "Not ready" }),
      )
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([xp("aldric")]);
    await heroes.refresh(["aldric"]);
    expect(heroes.progress.value).toEqual({});
    await vi.advanceTimersByTimeAsync(3000);
    expect(heroes.progress.value).toEqual({ aldric: xp("aldric") });
    expect(heroes.unavailable.value).toBe(false);
  });

  it("bounds retries and allows a manual refresh after an outage", async () => {
    getProgress.mockRejectedValue(new Error("down"));
    await heroes.refresh(["aldric"]);
    await vi.advanceTimersByTimeAsync(60000);
    expect(getProgress).toHaveBeenCalledTimes(5);
    expect(heroes.unavailable.value).toBe(true);
    getProgress.mockResolvedValue([xp("aldric")]);
    await heroes.refresh(["aldric"]);
    expect(heroes.unavailable.value).toBe(false);
    expect(heroes.progress.value.aldric).toEqual(xp("aldric"));
  });

  it("cancels scheduled retries on a new selection and on disposal", async () => {
    getProgress.mockRejectedValue(new Error("down"));
    await heroes.refresh(["aldric"]);
    await heroes.refresh(["lyra"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(getProgress.mock.calls.map(([ids]) => ids)).toEqual([
      ["aldric"],
      ["lyra"],
      ["lyra"],
    ]);
    scope.stop();
    await vi.advanceTimersByTimeAsync(20000);
    expect(getProgress).toHaveBeenCalledTimes(3);
  });

  it("asks nothing for an empty roster", async () => {
    await heroes.refresh([]);
    expect(getProgress).not.toHaveBeenCalled();
  });

  it("ignores an answer overtaken by a later request", async () => {
    let answer!: (list: HeroProgress[]) => void;
    getProgress.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    getProgress.mockResolvedValueOnce([xp("lyra")]);
    const overtaken = heroes.refresh(["aldric"]);
    await heroes.refresh(["lyra"]);
    answer([xp("aldric")]);
    await overtaken;

    expect(Object.keys(heroes.progress.value)).toEqual(["lyra"]);
  });

  it("follows a fight until every hero is credited, through a failed try", async () => {
    getProgress
      .mockResolvedValueOnce([xp("aldric", "fight"), xp("lyra", "older")])
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue([xp("aldric", "fight"), xp("lyra", "fight")]);
    void heroes.followCombat("fight", ["aldric", "lyra"]);

    await vi.advanceTimersByTimeAsync(1000);
    expect(heroes.progress.value.lyra?.lastCombatId).toBe("older");
    await vi.advanceTimersByTimeAsync(20_000);

    expect(getProgress).toHaveBeenCalledTimes(3);
    expect(heroes.progress.value.lyra?.lastCombatId).toBe("fight");
    expect(heroes.isLate.value).toBe(false);
  });

  it("gives up after 15 seconds", async () => {
    getProgress.mockResolvedValue([xp("aldric")]);
    void heroes.followCombat("fight", ["aldric"]);

    await vi.advanceTimersByTimeAsync(14_900);
    expect(heroes.isLate.value).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(heroes.isLate.value).toBe(true);

    const asked = getProgress.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(getProgress).toHaveBeenCalledTimes(asked);
  });

  it("stops asking when its page is left", async () => {
    getProgress.mockResolvedValue([xp("aldric")]);
    void heroes.followCombat("fight", ["aldric"]);
    await flushPromises();
    scope.stop();
    await vi.advanceTimersByTimeAsync(20_000);

    expect(getProgress).toHaveBeenCalledOnce();
    expect(heroes.isLate.value).toBe(false);
  });
});
