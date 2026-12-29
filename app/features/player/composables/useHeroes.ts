/**
 * ADR-FE-008 — The player's heroes, shared by the header and every screen.
 *
 * Player is the source of truth. There is one list in the browser, so two views can never
 * show two different selections:
 * - `load` reads the list once per visited page: the header and the page share one request;
 * - `refresh` reads it again, after a command or on demand;
 * - a read overtaken by a newer one never replaces the list.
 */
import { shallowReadonly, shallowRef } from "vue";
import { usePlayerApi } from "../api/playerApi";
import type { HeroSummary } from "../types";

interface Read {
  path: string;
  done: Promise<void>;
}

// Shared by the whole tab. Only client-rendered screens use it (ADR-FE-004): on a server,
// a module variable would be shared between players.
const heroes = shallowRef<HeroSummary[]>([]);
let latest: Read | null = null;

export function useHeroes() {
  const route = useRoute();

  async function read(current: Read): Promise<void> {
    try {
      const list = await usePlayerApi().listHeroes();
      if (latest === current) {
        heroes.value = list;
        return;
      }
    } catch (cause) {
      if (latest === current) {
        // Not kept: the next `load` tries again.
        latest = null;
        throw cause;
      }
    }
    // Overtaken: the caller waits for the list that will be shown.
    await latest?.done;
  }

  function refresh(): Promise<void> {
    const current: Read = { path: route.path, done: Promise.resolve() };
    latest = current;
    current.done = read(current);
    return current.done;
  }

  function load(): Promise<void> {
    return latest && latest.path === route.path ? latest.done : refresh();
  }

  /** Every view shows an accepted selection at once, then the list is confirmed by Player. */
  function showSelection(selectedId: string | null): void {
    heroes.value = heroes.value.map((hero) => ({
      ...hero,
      isSelected: hero.id === selectedId,
    }));
    // The command succeeded: a failed confirmation is not a failed selection.
    refresh().catch(() => undefined);
  }

  async function select(heroId: string): Promise<void> {
    await usePlayerApi().selectHero("me", heroId);
    showSelection(heroId);
  }

  async function deselect(heroId: string): Promise<void> {
    await usePlayerApi().deselectHero("me", heroId);
    showSelection(null);
  }

  return { heroes: shallowReadonly(heroes), load, refresh, select, deselect };
}

/** The session ended: the next player of this tab must not see these heroes. */
export function clearHeroes(): void {
  latest = null;
  heroes.value = [];
}
