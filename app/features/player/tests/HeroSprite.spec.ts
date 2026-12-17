import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import HeroSprite from "../components/HeroSprite.vue";

describe("HeroSprite", () => {
  it("sizes the canvas to the figure window at the requested scale", () => {
    const wrapper = mount(HeroSprite, { props: { scale: 4 } });
    const canvas = wrapper.get("canvas");

    expect(canvas.attributes("width")).toBe("128");
    expect(canvas.attributes("height")).toBe("160");
  });

  it("draws one layer per sheet: the headwear replaces the hair", async () => {
    const wrapper = mount(HeroSprite, {
      props: {
        classCode: "warrior",
        appearance: { skinTone: 2, hairStyle: "bob1", hairColor: 4 },
      },
    });
    expect(wrapper.get("canvas").attributes("data-layers")).toBe("3");

    await wrapper.setProps({ classCode: "mage" });
    expect(wrapper.get("canvas").attributes("data-layers")).toBe("3");

    await wrapper.setProps({
      classCode: "warrior",
      appearance: { skinTone: 2, hairStyle: "bald", hairColor: null },
    });
    expect(wrapper.get("canvas").attributes("data-layers")).toBe("2");
  });

  it("is labelled only when a label is given", () => {
    expect(mount(HeroSprite).get("canvas").attributes("aria-hidden")).toBe("true");
    expect(
      mount(HeroSprite, { props: { label: "Merlin preview" } })
        .get("canvas")
        .attributes("aria-label"),
    ).toBe("Merlin preview");
  });
});

describe("HeroSprite gear", () => {
  const layersWith = (gear: object | null) =>
    mount(HeroSprite, { props: { classCode: "mage", gear, scale: 2 } }).get("canvas");

  it("adds what the hero holds and makes room for it", () => {
    const bare = layersWith(null);
    const armed = layersWith({
      outfit: { style: "fstr", variant: 1 },
      weapon: { style: "sw01", variant: 1 },
      shield: { style: "sh01", variant: 1 },
    });

    expect(Number(armed.attributes("data-layers"))).toBe(
      Number(bare.attributes("data-layers")) + 2,
    );
    expect(bare.attributes("width")).toBe("64");
    expect(armed.attributes("width")).toBe("96");
  });

  it("stays unarmed with nothing equipped", () => {
    expect(layersWith({}).attributes("width")).toBe("64");
  });
});
