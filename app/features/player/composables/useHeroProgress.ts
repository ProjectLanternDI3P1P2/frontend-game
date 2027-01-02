/** XP comes from Leaderboard, independently of the hero's level in Player. */
import {
  computed,
  inject,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type InjectionKey,
} from "vue";
import { GatewayError, isTransientFailure } from "~/shared/utils/gateway";
import { useHeroProgressApi } from "../api/heroProgressApi";
import type { HeroProgress } from "../types";

const RETRY_MS = 1_000;
const GIVE_UP_MS = 15_000;

// Scoped to the camp page. The sheet and inventory remount when switching tabs.
export const campProgressKey: InjectionKey<Map<string, HeroProgress>> =
  Symbol("campProgress");

export function useCampHeroProgress(heroId: () => string) {
  const recent = inject(campProgressKey, undefined);
  const { progress, unavailable, refresh } = useHeroProgress();
  const reload = () => refresh([heroId()]);
  watch(heroId, reload, { immediate: true });
  watch(progress, (values) => {
    const xp = values[heroId()];
    if (xp) recent?.set(xp.heroId, xp);
  });
  const xp = computed(() => progress.value[heroId()] ?? recent?.get(heroId()));
  const xpStatus = computed(() => {
    if (unavailable.value) return "unavailable";
    if (!xp.value) return "loading";
  });
  return { xp, xpStatus, reload };
}

export function useHeroProgress(
  api: Pick<
    ReturnType<typeof useHeroProgressApi>,
    "getProgress"
  > = useHeroProgressApi(),
) {
  const progress = shallowRef<Record<string, HeroProgress>>({});
  const unavailable = ref(false);
  /** The XP of the fight being followed did not arrive in time. */
  const isLate = ref(false);
  let current: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function stop() {
    current?.abort();
    clearTimeout(retry);
  }

  /** The latest call wins: it cancels the one before. */
  function restart(): AbortController {
    stop();
    isLate.value = false;
    unavailable.value = false;
    current = new AbortController();
    return current;
  }

  async function read(heroIds: string[], signal: AbortSignal): Promise<boolean> {
    const heroes = heroIds.length ? await api.getProgress(heroIds, signal) : [];
    if (signal.aborted) return false;
    const received = Object.fromEntries(heroes.map((hero) => [hero.heroId, hero]));
    const next: Record<string, HeroProgress> = {};
    for (const id of heroIds) {
      const xp = received[id] ?? progress.value[id];
      if (xp) next[id] = xp;
    }
    progress.value = next;
    return heroIds.every((id) => received[id] !== undefined);
  }

  /** Gateway retries are short. Allow time for service startup and session renewal. */
  async function refresh(heroIds: string[]): Promise<void> {
    const { signal } = restart();
    const delays = [1000, 2000, 4000, 8000];
    async function attempt(index: number) {
      try {
        if (await read(heroIds, signal)) return;
      } catch (error) {
        if (signal.aborted) return;
        if (
          error instanceof GatewayError &&
          !isTransientFailure(error) &&
          ![401, 404, 429].includes(error.status)
        ) {
          unavailable.value = true;
          return;
        }
      }
      if (signal.aborted) return;
      const delay = delays[index];
      if (delay === undefined) unavailable.value = true;
      else retry = setTimeout(() => void attempt(index + 1), delay);
    }
    await attempt(0);
  }

  /**
   * The XP of a won fight is credited a few seconds after it: asks again until every hero
   * has it, then gives up. A failed try keeps what is shown and is simply followed by the next.
   */
  async function followCombat(combatId: string, heroIds: string[]): Promise<void> {
    const controller = restart();
    const { signal } = controller;
    const giveUp = setTimeout(() => {
      if (signal.aborted) return;
      isLate.value = true;
      controller.abort();
    }, GIVE_UP_MS);
    while (!signal.aborted) {
      await read(heroIds, signal).catch(() => undefined);
      if (heroIds.every((id) => progress.value[id]?.lastCombatId === combatId)) break;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
    clearTimeout(giveUp);
  }

  onScopeDispose(stop);

  return { progress, unavailable, isLate, refresh, followCombat };
}
