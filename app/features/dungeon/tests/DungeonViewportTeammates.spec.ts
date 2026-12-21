import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import DungeonViewport from "../components/DungeonViewport.vue";
import { decodeFloor } from "../dungeonMap";
import { heroAppearanceFromPlayer, heroSprite } from "../tiles/hero";
import { spriteStyle } from "../tiles/sprites";
import type { DungeonMapResponse, Direction } from "../types";
import mapFixture from "./fixtures/map-DGPEAP9GWJKZF-f0.json";

const floor = decodeFloor(mapFixture as DungeonMapResponse);
const at = (x: number, y: number) => [{ heroId: "mate", x, y }];

/** The frame row and column of the teammate, as the viewport styles it. */
function frameOf(pose: "idle" | "move", facing: Direction): string {
  const style = spriteStyle(heroSprite(pose, facing), { x: 0, y: 0 });
  return style.match(/--y:[^;]+/)![0] + ";" + style.match(/--x:[^;]+/)![0];
}

describe("DungeonViewport teammates", () => {
  it("turns a teammate the way it steps and walks it, then stands it on guard", async () => {
    vi.useFakeTimers();
    const view = mount(DungeonViewport, {
      props: {
        loaded: { floor, tiles: [] },
        floorBossDefeated: false,
        mobs: [],
        dyingMobs: [],
        openedChestElementIds: [],
        openableChestElementId: null,
        hero: { x: 1, y: 1 },
        teammates: at(5, 5),
        facing: "south",
        appearance: heroAppearanceFromPlayer(null),
        revealed: new Uint8Array(floor.width * floor.height),
        revealVersion: 0,
        bump: null,
        viewport: { columns: 9, rows: 9, tile: 32 },
      },
    });
    const drawn = () => {
      const style = view.find(".dungeon-hero").attributes("style")!;
      return (
        style.match(/--y:\s*[^;]+/)![0].replace(" ", "") +
        ";" +
        style.match(/--x:\s*[^;]+/)![0].replace(" ", "")
      );
    };

    expect(drawn()).toBe(frameOf("idle", "south"));
    await view.setProps({ teammates: at(5, 4) });
    expect(drawn()).toBe(frameOf("move", "north"));
    await view.setProps({ teammates: at(4, 4) });
    expect(drawn()).toBe(frameOf("move", "west"));
    await vi.advanceTimersByTimeAsync(300);
    expect(drawn()).toBe(frameOf("idle", "west"));

    // Once knocked out, the player sees their own hero as a ghost too.
    expect(view.findAll(".dungeon-token--ghost")).toHaveLength(0);
    await view.setProps({ ghost: true });
    expect(view.findAll(".dungeon-token--ghost")).toHaveLength(1);

    view.unmount();
    vi.useRealTimers();
  });
});
