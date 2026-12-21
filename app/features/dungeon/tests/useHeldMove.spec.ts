import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { HELD_STEP_MS, HOLD_DELAY_MS, useHeldMove } from "../composables/useHeldMove";
import type { Direction } from "../types";

describe("useHeldMove", () => {
  const steps: Direction[] = [];
  let accepts = true;
  let walk: ReturnType<typeof useHeldMove>;
  let unmount: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    steps.length = 0;
    accepts = true;
    const host = defineComponent({
      setup() {
        walk = useHeldMove((direction) => {
          if (accepts) steps.push(direction);
          return accepts;
        });
        return () => h("div");
      },
    });
    const view = mount(host);
    unmount = () => view.unmount();
  });
  afterEach(() => {
    unmount();
    vi.useRealTimers();
  });

  it("takes one step for a tap, at once", () => {
    walk.press("east");
    expect(steps).toEqual(["east"]);
    walk.release("east");
    vi.advanceTimersByTime(1000);
    expect(steps).toEqual(["east"]);
  });

  it("keeps walking while the key is held, and ignores the keyboard's own repeat", () => {
    walk.press("east");
    walk.press("east");
    vi.advanceTimersByTime(HOLD_DELAY_MS + HELD_STEP_MS);
    expect(steps).toHaveLength(3);
  });

  it("turns at once, then goes back to the direction still held", () => {
    walk.press("east");
    walk.press("north");
    walk.release("north");
    vi.advanceTimersByTime(HELD_STEP_MS);
    expect(steps).toEqual(["east", "north", "east"]);
  });

  it("does not lose a tap made while no step can be taken", () => {
    accepts = false;
    walk.press("south");
    walk.release("south");
    accepts = true;
    vi.advanceTimersByTime(HELD_STEP_MS);
    expect(steps).toEqual(["south"]);
    vi.advanceTimersByTime(1000);
    expect(steps).toHaveLength(1);
  });

  it("stops when asked to", () => {
    walk.press("west");
    walk.stop();
    vi.advanceTimersByTime(1000);
    expect(steps).toEqual(["west"]);
  });
});
