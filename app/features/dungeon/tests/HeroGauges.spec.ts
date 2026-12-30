import { flushPromises, mount } from "@vue/test-utils";
import { computed, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HeroGauges from "../components/HeroGauges.vue";

const getHeroSheet = vi.fn();
vi.mock("~/features/player/api/playerApi", () => ({
  usePlayerApi: () => ({ getHeroSheet }),
}));

const state = (currentHp: number | null, currentMana: number | null = null) => ({
  heroId: "lyra",
  currentHp,
  currentMana,
});

async function show(hero = state(null)) {
  const wrapper = mount(HeroGauges, { props: { hero } });
  await flushPromises();
  return wrapper;
}

type Shown = Awaited<ReturnType<typeof show>>;
const texts = (wrapper: Shown) => wrapper.findAll("span").map((text) => text.text());
const bars = (wrapper: Shown) =>
  wrapper.findAll("progress").map(({ element }) => [element.value, element.max]);

describe("HeroGauges", () => {
  beforeEach(() => {
    vi.stubGlobal("computed", computed);
    vi.stubGlobal("ref", ref);
    getHeroSheet.mockResolvedValue({ id: "lyra", maximumHealth: 99, maximumMana: 60 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("shows a hero without recorded values as full", async () => {
    const wrapper = await show();

    expect(getHeroSheet).toHaveBeenCalledWith("me", "lyra");
    expect(texts(wrapper)).toEqual(["HP 99 / 99", "MP 60 / 60"]);
    expect(bars(wrapper)).toEqual([
      [99, 99],
      [60, 60],
    ]);
  });

  it("shows what a hurt hero has left, then follows the run", async () => {
    const wrapper = await show(state(57, 12));
    expect(texts(wrapper)).toEqual(["HP 57 / 99", "MP 12 / 60"]);

    await wrapper.setProps({ hero: state(82, 0) });

    expect(texts(wrapper)).toEqual(["HP 82 / 99", "MP 0 / 60"]);
    expect(bars(wrapper)).toEqual([
      [82, 99],
      [0, 60],
    ]);
    expect(getHeroSheet).toHaveBeenCalledTimes(1);
  });

  it.each([
    [99, "success"],
    [40, "accent"],
    [10, "danger"],
    [0, "danger"],
  ])("colours %i HP as the fight does: %s", async (hp, tone) => {
    const [health, mana] = (await show(state(hp))).findAll(".ui-progress");

    expect(health!.classes()).toContain(`ui-progress--${tone}`);
    expect(mana!.classes()).toContain("ui-progress--arcane");
  });

  it("never shows more than the maximum", async () => {
    expect(texts(await show(state(120, 75)))).toEqual(["HP 99 / 99", "MP 60 / 60"]);
  });

  it.each([0, undefined])(
    "has no mana gauge for a maximum of %s",
    async (maximumMana) => {
      getHeroSheet.mockResolvedValue({ id: "lyra", maximumHealth: 99, maximumMana });

      expect(texts(await show(state(57, 0)))).toEqual(["HP 57 / 99"]);
    },
  );

  it("shows nothing without the hero sheet", async () => {
    getHeroSheet.mockRejectedValue(new Error("down"));

    expect((await show(state(57, 12))).find(".hero-gauges").exists()).toBe(false);
  });

  it("uses framed bars and leaves the numbers as the accessible text", async () => {
    for (const bar of (await show()).findAll(".ui-progress")) {
      expect(bar.attributes("aria-hidden")).toBe("true");
      expect(bar.classes()).toContain("ui-progress--framed");
    }
  });
});
