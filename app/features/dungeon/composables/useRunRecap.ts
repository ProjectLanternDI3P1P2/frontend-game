import { computed, onScopeDispose, shallowRef, watch } from "vue";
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

/** Optional reports load independently. A failed service never blocks Back to camp. */
export function useRunRecap(getRun: () => DungeonRunResponse | null) {
  const combatApi = useRunCombatApi();
  const rewardsApi = useRewardsApi();
  const sessionApi = useSessionRecapApi();
  const progressApi = useHeroProgressApi();
  const details = shallowRef<RunRecapDetails>(empty());
  const loading = shallowRef(false);
  const unavailable = shallowRef<string[]>([]);
  let request: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const xpPending = computed(
    () =>
      details.value.combat?.heroes.some((hero) =>
        hero.wonCombatIds.some(
          (id) => !details.value.progress[hero.heroId]?.runCombatIds?.includes(id),
        ),
      ) ?? false,
  );

  function stop() {
    request?.abort();
    clearTimeout(retry);
  }

  async function refresh() {
    stop();
    const run = getRun();
    if (!run) {
      details.value = empty();
      loading.value = false;
      return;
    }
    const controller = new AbortController();
    request = controller;
    const { signal } = controller;
    const heroIds = run.heroIds?.length
      ? run.heroIds
      : (run.heroes?.map((h) => h.heroId) ?? []);
    loading.value = true;
    unavailable.value = [];

    async function read<T>(
      label: string,
      fetch: () => Promise<T>,
      apply: (result: T) => void,
    ) {
      try {
        const result = await fetch();
        if (!signal.aborted) apply(result);
      } catch {
        if (!signal.aborted)
          unavailable.value = [...new Set([...unavailable.value, label])];
      }
    }
    async function readProgress() {
      if (!heroIds.length) return;
      await read(
        "Hero XP",
        () => progressApi.getRunProgress(run!.id, heroIds, signal),
        (progress) => {
          details.value = {
            ...details.value,
            progress: Object.fromEntries(progress.map((p) => [p.heroId, p])),
          };
          unavailable.value = unavailable.value.filter(
            (section) => section !== "Hero XP",
          );
        },
      );
    }

    const parts = [
      read(
        "Combat statistics",
        () => combatApi.getSummary(run.id, signal),
        (combat) => {
          if (combat.runId === run.id) details.value = { ...details.value, combat };
        },
      ),
      read(
        "Loot",
        () => rewardsApi.getRunRewards(run.id, signal),
        (rewards) => {
          if (rewards.dungeonRunId === run.id)
            details.value = { ...details.value, rewards };
        },
      ),
      read(
        "Party",
        () => sessionApi.getSession(run.gameSessionId, signal),
        (session) => {
          if (session.dungeonRunId === run.id)
            details.value = { ...details.value, session };
        },
      ),
      readProgress(),
    ];
    await Promise.all(parts);
    if (signal.aborted) return;
    loading.value = false;
    // Reward/Leaderboard credit asynchronously. Keep confirmed values visible while
    // waiting for the combat IDs, rather than substituting the last fight's XP total.
    const deadline = Date.now() + 15_000;
    async function followCredits() {
      if (signal.aborted || Date.now() >= deadline || !xpPending.value) return;
      await readProgress();
      if (!signal.aborted && xpPending.value)
        retry = setTimeout(() => void followCredits(), 1000);
    }
    if (xpPending.value) retry = setTimeout(() => void followCredits(), 1000);
  }

  watch(
    () => getRun()?.id,
    () => {
      details.value = empty();
      void refresh();
    },
    { immediate: true },
  );
  onScopeDispose(stop);
  return { details, loading, unavailable, xpPending, refresh };
}
