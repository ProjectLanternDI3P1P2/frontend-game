/**
 * XP of one or several heroes, by hero id. An XP bar is never essential: a failed request
 * leaves the hero without progress, hence without a bar, and is not reported.
 */
import { onScopeDispose, ref, shallowRef } from "vue";
import { useHeroProgressApi } from "../api/heroProgressApi";
import type { HeroProgress } from "../types";

const RETRY_MS = 1_000;
const GIVE_UP_MS = 15_000;

export function useHeroProgress(
  api: Pick<
    ReturnType<typeof useHeroProgressApi>,
    "getProgress"
  > = useHeroProgressApi(),
) {
  const progress = shallowRef<Record<string, HeroProgress>>({});
  /** The XP of the fight being followed did not arrive in time. */
  const isLate = ref(false);
  let current: AbortController | undefined;

  /** The latest call wins: it cancels the one before. */
  function restart(): AbortController {
    current?.abort();
    isLate.value = false;
    current = new AbortController();
    return current;
  }

  async function read(heroIds: string[], signal: AbortSignal): Promise<void> {
    const heroes = heroIds.length ? await api.getProgress(heroIds, signal) : [];
    if (signal.aborted) return;
    progress.value = Object.fromEntries(heroes.map((hero) => [hero.heroId, hero]));
  }

  async function refresh(heroIds: string[]): Promise<void> {
    const { signal } = restart();
    try {
      await read(heroIds, signal);
    } catch {
      if (!signal.aborted) progress.value = {};
    }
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

  onScopeDispose(() => current?.abort());

  return { progress, isLate, refresh, followCombat };
}
