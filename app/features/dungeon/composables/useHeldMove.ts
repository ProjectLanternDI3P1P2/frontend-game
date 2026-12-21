/**
 * Walking with a held key or button. The repeat of the keyboard is not used: it starts late
 * and stops when another key goes down. Here the first step leaves at once, a held direction
 * keeps stepping, and a step refused for now (too many moves await the server, a mob is
 * falling) is tried again instead of being lost.
 */
import { onBeforeUnmount } from "vue";
import type { Direction } from "../types";

/** Time between two steps of a held direction. */
export const HELD_STEP_MS = 65;

/** A shorter press is one step, so that a tap never moves two tiles. */
export const HOLD_DELAY_MS = 170;

/** @param step Tries one step; false when it cannot be taken yet and must be tried again. */
export function useHeldMove(step: (direction: Direction) => boolean) {
  /** Directions held down, the last pressed wins. */
  let held: Direction[] = [];
  /** A press whose step has not been taken yet: it counts even once released. */
  let pending: Direction | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function walk(nextDelay: number): void {
    clearTimeout(timer);
    const direction = pending ?? held.at(-1);
    if (!direction) return;
    const taken = step(direction);
    if (taken) pending = null;
    timer = setTimeout(() => walk(HELD_STEP_MS), taken ? nextDelay : HELD_STEP_MS);
  }

  function press(direction: Direction): void {
    if (held.includes(direction)) return;
    // Turning while walking: no pause at the corner.
    const isWalking = held.length > 0;
    held.push(direction);
    pending = direction;
    walk(isWalking ? HELD_STEP_MS : HOLD_DELAY_MS);
  }

  function release(direction: Direction): void {
    held = held.filter((other) => other !== direction);
  }

  function stop(): void {
    clearTimeout(timer);
    held = [];
    pending = null;
  }

  onBeforeUnmount(stop);

  return { press, release, stop };
}
