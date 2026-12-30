import { onScopeDispose, shallowRef, watch } from "vue";
import {
  useRunCombatApi,
  type RunCombatSummary,
} from "~/features/combat/api/runCombatApi";
import { useHeroProgressApi } from "~/features/player/api/heroProgressApi";
import { useSessionRecapApi } from "~/features/player/api/sessionRecapApi";
import type { GameSessionSnapshot, HeroProgress } from "~/features/player/types";
import { useRewardsApi } from "~/features/rewards/api/rewardsApi";
import type { RunRewardSummary } from "~/features/rewards/types";
import type { DungeonRunResponse } from "../types";

export interface RunRecapDetails {
  combat: RunCombatSummary | null;
  rewards: RunRewardSummary | null;
  session: GameSessionSnapshot | null;
  progress: Record<string, HeroProgress>;
}
const empty = (): RunRecapDetails => ({
  combat: null,
  rewards: null,
  session: null,
  progress: {},
});

/** Publish a single complete report after session closure, XP settlement and final loot. */
export function useRunRecap(getRun: () => DungeonRunResponse | null) {
  const combatApi = useRunCombatApi();
  const rewardsApi = useRewardsApi();
  const sessionApi = useSessionRecapApi();
  const progressApi = useHeroProgressApi();
  const details = shallowRef<RunRecapDetails>(empty());
  const ready = shallowRef(false);
  const loading = shallowRef(false);
  const unavailable = shallowRef<string[]>([]);
  const xpPending = shallowRef(false);
  let request: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function stop() {
    request?.abort();
    clearTimeout(retry);
  }

  function prepare(run: DungeonRunResponse | null) {
    stop();
    details.value = empty();
    ready.value = false;
    unavailable.value = [];
    xpPending.value = false;
    loading.value = run !== null;
    if (!run) return;

    const heroIds = run.heroIds?.length
      ? run.heroIds
      : (run.heroes?.map((h) => h.heroId) ?? []);
    // The historical exploration sandbox has no Player session or rewards to settle.
    if (!heroIds.length || run.combatEnabled === false) {
      ready.value = true;
      loading.value = false;
      return;
    }

    const controller = new AbortController();
    request = controller;
    const { signal } = controller;
    let candidate = empty();
    let attempts = 0;
    const expectedState = {
      won: "Completed",
      lost: "Defeated",
      abandoned: "Abandoned",
    }[run.status as "won" | "lost" | "abandoned"];
    const partyComplete = () =>
      candidate.session?.state === expectedState &&
      Boolean(candidate.session.endedAt) &&
      heroIds.every((id) =>
        candidate.session!.members.some(
          (member) => member.id === id && Boolean(member.name),
        ),
      );
    const progressComplete = () =>
      heroIds.every((id) => {
        const p = candidate.progress[id];
        return (
          p &&
          p.level > 0 &&
          p.xpForNextLevel > 0 &&
          p.xpIntoLevel >= 0 &&
          typeof p.runXp === "number" &&
          p.runXp >= 0 &&
          Array.isArray(p.runCombatIds)
        );
      });
    const creditsPending = () =>
      candidate.combat?.heroes.some((hero) => {
        const p = candidate.progress[hero.heroId];
        const settled = p?.runSettledCombatIds ?? p?.runCombatIds ?? [];
        return hero.wonCombatIds.some((id) => !settled.includes(id));
      }) ?? true;

    async function read<T>(
      label: string,
      fetch: () => Promise<T>,
      accept: (result: T) => boolean,
      apply: (result: T) => void,
    ) {
      try {
        const result = await fetch();
        if (signal.aborted) return false;
        if (!accept(result))
          throw new Error("The result does not belong to this expedition.");
        apply(result);
        unavailable.value = unavailable.value.filter((section) => section !== label);
        return true;
      } catch {
        if (!signal.aborted)
          unavailable.value = [...new Set([...unavailable.value, label])];
        return false;
      }
    }

    async function collect() {
      if (signal.aborted) return;
      const reads: Promise<unknown>[] = [];
      if (!candidate.combat?.isComplete)
        reads.push(
          read(
            "Combat statistics",
            () => combatApi.getSummary(run!.id, signal),
            (c) => c.runId === run!.id,
            (combat) => {
              candidate = { ...candidate, combat };
            },
          ),
        );
      if (!partyComplete())
        reads.push(
          read(
            "Party",
            () => sessionApi.getSession(run!.gameSessionId, signal),
            (s) => s.dungeonRunId === run!.id && s.sessionId === run!.gameSessionId,
            (session) => {
              candidate = { ...candidate, session };
            },
          ),
        );
      // Retry the whole party's progress together: credits for one combat are atomic.
      if (!progressComplete() || creditsPending())
        reads.push(
          read(
            "Hero XP",
            () => progressApi.getRunProgress(run!.id, heroIds, signal),
            () => true,
            (progress) => {
              candidate = {
                ...candidate,
                progress: Object.fromEntries(progress.map((p) => [p.heroId, p])),
              };
            },
          ),
        );
      await Promise.all(reads);
      if (signal.aborted) return;
      xpPending.value = creditsPending();
      if (
        candidate.combat?.isComplete &&
        partyComplete() &&
        progressComplete() &&
        !xpPending.value
      ) {
        // Rewards commits loot before publishing the XP credit. Read the loot only
        // after every expected credit has settled, never reuse an earlier partial list.
        const lootReady = await read(
          "Loot",
          () => rewardsApi.getRunRewards(run!.id, signal),
          (r) => r.dungeonRunId === run!.id,
          (rewards) => {
            candidate = { ...candidate, rewards };
          },
        );
        if (signal.aborted) return;
        if (lootReady) {
          details.value = candidate;
          ready.value = true;
          loading.value = false;
          return;
        }
      }
      // A slow service never turns into a partial recap. Retry until confirmed or
      // until the player leaves; cap request frequency rather than completeness.
      const delay = Math.min(1000 * 2 ** Math.min(attempts++, 4), 10_000);
      retry = setTimeout(() => void collect(), delay);
    }
    void collect();
  }

  watch(
    () => {
      const run = getRun();
      return run?.status === "active" ? null : run?.id;
    },
    () => {
      const run = getRun();
      prepare(run?.status === "active" ? null : run);
    },
    { immediate: true },
  );
  onScopeDispose(stop);
  return { details, ready, loading, unavailable, xpPending };
}
