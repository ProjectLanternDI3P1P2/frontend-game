import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import HeroAppearancePicker from "../components/HeroAppearancePicker.vue";
import type { HeroAppearance } from "../appearance";

function mountPicker(modelValue: HeroAppearance) {
  return mount(HeroAppearancePicker, {
    props: { modelValue },
    global: { stubs: { HeroSprite: true } },
  });
}

function lastEmitted(wrapper: ReturnType<typeof mountPicker>) {
  const events = wrapper.emitted("update:modelValue") ?? [];
  return events.at(-1)?.[0];
}

describe("HeroAppearancePicker", () => {
  it("changes the gender and keeps the rest of the look", async () => {
    const wrapper = mountPicker({
      gender: "female",
      skinTone: 3,
      hairStyle: "dap1",
      hairColor: 8,
    });
    expect(wrapper.get('input[value="female"]').element).toHaveProperty(
      "checked",
      true,
    );

    await wrapper.get('input[name="gender"][value="male"]').trigger("change");

    expect(lastEmitted(wrapper)).toEqual({
      gender: "male",
      skinTone: 3,
      hairStyle: "dap1",
      hairColor: 8,
    });
  });

  it("changes the skin tone", async () => {
    const wrapper = mountPicker({
      gender: "female",
      skinTone: 1,
      hairStyle: "bob1",
      hairColor: 1,
    });

    await wrapper.get('[aria-label="Skin tone Umber"]').trigger("change");

    expect(lastEmitted(wrapper)).toEqual({
      gender: "female",
      skinTone: 10,
      hairStyle: "bob1",
      hairColor: 1,
    });
  });

  it("clears the hair color for a bald hero and restores it afterwards", async () => {
    const wrapper = mountPicker({
      gender: "female",
      skinTone: 3,
      hairStyle: "bob1",
      hairColor: 8,
    });
    const styles = wrapper.findAll('input[name="hair-style"]');

    await styles[0]!.trigger("change");
    expect(lastEmitted(wrapper)).toEqual({
      gender: "female",
      skinTone: 3,
      hairStyle: "bald",
      hairColor: null,
    });

    await wrapper.setProps({
      modelValue: { gender: "female", skinTone: 3, hairStyle: "bald", hairColor: null },
    });
    expect(wrapper.text()).toContain("A bald hero has no hair color.");

    await wrapper.findAll('input[name="hair-style"]')[2]!.trigger("change");
    expect(lastEmitted(wrapper)).toEqual({
      gender: "female",
      skinTone: 3,
      hairStyle: "dap1",
      hairColor: 8,
    });
  });

  it("marks the current choices as checked", () => {
    const wrapper = mountPicker({
      gender: "female",
      skinTone: 5,
      hairStyle: "dap1",
      hairColor: 9,
    });

    expect(wrapper.get('[aria-label="Skin tone Copper"]').element).toHaveProperty(
      "checked",
      true,
    );
    expect(wrapper.get('[aria-label="Hair color Azure"]').element).toHaveProperty(
      "checked",
      true,
    );
  });
});
