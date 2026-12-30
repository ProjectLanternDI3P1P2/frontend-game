import { flushPromises, mount } from "@vue/test-utils";
import { ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DungeonRunOutcome from "../components/DungeonRunOutcome.vue";
import type { DungeonRunResponse } from "../types";
import fixture from "./fixtures/run-DGPEAP9GWJKZF.json";

const reduced = ref(false);
vi.mock("~/features/combat/composables/useMotionPreference", () => ({
  useMotionPreference: () => ({ reduced }),
}));

function show(overrides: Partial<DungeonRunResponse> = {}) {
  return mount(DungeonRunOutcome, {
    attachTo: document.body,
    props: {
      run: {
        ...fixture,
        status: "won",
        currentFloor: 3,
        floorBossDefeated: true,
        turn: 428,
        openedChestElementIds: ["chest"],
        heroes: [
          { heroId: "hero-1", currentHp: 42, currentMana: 12 },
          { heroId: "hero-2", currentHp: 0, currentMana: 0, ghost: true },
        ],
        ...overrides,
      },
      roomsVisited: 5,
      roomsTotal: 8,
    },
  });
}

describe("end of expedition", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    reduced.value = false;
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("celebrates victory, then reveals the final snapshot and focuses Leave", async () => {
    const view = show();
    await flushPromises();
    expect(view.get("dialog").attributes("open")).toBeDefined();
    expect(view.get("h1").text()).toBe("Victory");
    expect(view.find('[data-cy="run-recap"]').exists()).toBe(false);

    await vi.advanceTimersByTimeAsync(2600);
    expect(view.get('[data-cy="run-recap"]').text()).toContain("4 / 4");
    expect(view.get("dl").text()).toContain("428");
    expect(view.get("dl").text()).toContain("1 / 2");
    expect(view.text()).toContain("5 / 8 rooms explored");
    expect(view.text()).toContain("1 chest opened");
    expect(view.text()).toContain(fixture.seed);
    expect(document.activeElement).toBe(
      view.get('[data-cy="leave-run-recap"]').element,
    );
    view.unmount();
  });

  it("shows defeat and the reached floor without marking the remaining bosses cleared", async () => {
    const view = show({ status: "lost", currentFloor: 1, floorBossDefeated: false });
    expect(view.get("h1").text()).toBe("Defeat");
    expect(view.text()).toContain("Your party fell on floor 2");
    await view.get('[data-cy="skip-run-outcome"]').trigger("click");
    expect(view.get("dl").text()).toContain("1 / 4");
    expect(view.findAll(".run-outcome__floor--cleared")).toHaveLength(1);
    expect(view.findAll(".run-outcome__floor--last")).toHaveLength(1);
    view.unmount();
  });

  it("lets the player skip immediately and leave through the recap", async () => {
    const view = show();
    await view.get('[data-cy="skip-run-outcome"]').trigger("click");
    await view.get('[data-cy="leave-run-recap"]').trigger("click");
    expect(view.emitted("leave")).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    view.unmount();
  });

  it("Escape skips the animation and keeps the recap open", async () => {
    const view = show();
    await view.get("dialog").trigger("cancel");
    expect(view.find('[data-cy="run-recap"]').exists()).toBe(true);
    await view.get("dialog").trigger("cancel");
    expect(view.get("dialog").attributes("open")).toBeDefined();
    view.unmount();
  });

  it("opens the recap immediately for reduced motion and for abandonment", () => {
    reduced.value = true;
    const view = show();
    expect(view.find('[data-cy="run-recap"]').exists()).toBe(true);
    expect(view.classes()).toContain("run-outcome--reduced");
    view.unmount();
    reduced.value = false;
    const abandoned = show({ status: "abandoned" });
    expect(abandoned.get("h1").text()).toBe("Run abandoned");
    expect(abandoned.find('[data-cy="run-recap"]').exists()).toBe(true);
    abandoned.unmount();
  });

  it("keeps Leave available when returning to camp fails, and blocks repeat clicks while leaving", async () => {
    reduced.value = true;
    const view = show();
    await view.setProps({ leaving: true });
    expect(
      view.get('[data-cy="leave-run-recap"]').attributes("disabled"),
    ).toBeDefined();
    await view.setProps({
      leaving: false,
      error: "Unable to return to camp. Please try again.",
    });
    expect(view.get('[role="alert"]').text()).toContain("Please try again");
    expect(
      view.get('[data-cy="leave-run-recap"]').attributes("disabled"),
    ).toBeUndefined();
    view.unmount();
  });

  it("does not invent a party for an untracked run and does not replay on a presence update", async () => {
    const view = show({ heroes: [] });
    await vi.advanceTimersByTimeAsync(2600);
    await view.setProps({ run: { ...view.props("run"), party: [] } });
    expect(view.find('[data-cy="run-recap"]').exists()).toBe(true);
    expect(view.get("dl").text()).not.toContain("Heroes standing");
    view.unmount();
  });

  it("cleans up an interrupted animation", () => {
    const view = show();
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
