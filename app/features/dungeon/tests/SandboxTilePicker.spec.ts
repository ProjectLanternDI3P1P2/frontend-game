import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import SandboxTilePicker from "../components/SandboxTilePicker.vue";
import { decodeFloor } from "../dungeonMap";
import type { DungeonMapResponse } from "../types";
import fixture from "./fixtures/map-DGPEAP9GWJKZF-f0.json";

function mountPicker() {
  return mount(SandboxTilePicker, {
    props: {
      camera: { x: 10, y: 20 },
      hero: { x: 11, y: 21 },
      viewport: { columns: 3, rows: 3, tile: 32 },
      floor: decodeFloor(fixture as DungeonMapResponse),
    },
  });
}

describe("SandboxTilePicker", () => {
  it("maps pointer coordinates to a world tile and ignores empty margins", async () => {
    const picker = mountPicker();
    await picker.trigger("click", { detail: 1, clientX: 70, clientY: 41 });
    expect(picker.emitted("tile")).toEqual([[{ x: 12, y: 21 }]]);

    await picker.setProps({ camera: { x: -1, y: -1 } });
    await picker.trigger("click", { detail: 1, clientX: 5, clientY: 4 });
    expect(picker.emitted("tile")).toHaveLength(1);
  });

  it("keeps arrow keys on the picker and activates the selected visible tile", async () => {
    const picker = mountPicker();
    const board = document.createElement("div");
    const moveHero = vi.fn();
    board.addEventListener("keydown", moveHero);
    board.append(picker.element);
    const right = new KeyboardEvent("keydown", {
      code: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    picker.element.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(true);
    expect(moveHero).not.toHaveBeenCalled();
    await picker.trigger("keydown", { code: "ArrowRight" });
    expect(picker.attributes("aria-label")).toContain("12, 21");
    expect(picker.emitted("tile")).toBeUndefined();
    await picker.trigger("click", { detail: 0 });
    expect(picker.emitted("tile")).toEqual([[{ x: 12, y: 21 }]]);
  });
});
