import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import InventoryItemDetail from "../components/InventoryItemDetail.vue";
import type { InventoryItem } from "../types";

const sword: InventoryItem = {
  id: "sword",
  type: "SWORD",
  name: "Iron Sword",
  rarity: "Rare",
  state: "AVAILABLE",
  quantity: 1,
  isEquipped: false,
  isReserved: false,
  equippedSlots: [],
  compatibleSlots: [{ id: "right", name: "RIGHT_HAND" }],
};

const stubs = {
  UiButton: {
    props: ["disabled", "busy"],
    emits: ["click"],
    template:
      '<button :disabled="disabled || busy" @click="$emit(\'click\')"><slot/></button>',
  },
  UiBadge: { template: "<span><slot/></span>" },
  UiSelect: { props: ["modelValue", "options"], template: "<select />" },
};

function mountRow(item: InventoryItem, props: Record<string, unknown> = {}) {
  return mount(InventoryItemDetail, {
    props: {
      item,
      isConsumable: false,
      allItems: [item],
      busy: false,
      locked: false,
      ...props,
    },
    global: { stubs },
  });
}

const button = (wrapper: ReturnType<typeof mountRow>, label: string) =>
  wrapper.findAll("button").find((candidate) => candidate.text() === label);

describe("InventoryItemDetail", () => {
  it("shows the item identity, rarity and state", () => {
    const wrapper = mountRow(sword);
    expect(wrapper.text()).toContain("Iron Sword");
    expect(wrapper.text()).toContain("Rare");
    expect(wrapper.text()).toContain("In bag");
    expect(wrapper.classes()).toContain("inventory-item--rare");
  });

  it("emits equip with the proposed slot", async () => {
    const wrapper = mountRow(sword);
    await button(wrapper, "Equip")!.trigger("click");
    expect(wrapper.emitted("equip")).toEqual([["right"]]);
  });

  it("asks for confirmation before removing", async () => {
    const wrapper = mountRow(sword);
    await button(wrapper, "Remove")!.trigger("click");
    expect(wrapper.emitted("remove")).toBeUndefined();
    await button(wrapper, "Confirm removal")!.trigger("click");
    expect(wrapper.emitted("remove")).toHaveLength(1);
  });

  it("shows the occupied slot and only unequip for an equipped item", () => {
    const wrapper = mountRow({
      ...sword,
      isEquipped: true,
      equippedSlots: [{ id: "right", name: "RIGHT_HAND" }],
    });
    expect(wrapper.text()).toContain("Right hand");
    expect(button(wrapper, "Unequip")).toBeDefined();
    expect(button(wrapper, "Equip")).toBeUndefined();
  });

  it("offers no action on a reserved item", () => {
    const wrapper = mountRow({ ...sword, isReserved: true });
    expect(wrapper.findAll("button")).toHaveLength(0);
    expect(wrapper.text()).toContain("Locked by a trade or a sale");
  });

  it("disables its actions while another item is being updated", () => {
    const wrapper = mountRow(sword, { locked: true });
    expect(button(wrapper, "Equip")!.attributes("disabled")).toBeDefined();
  });
});
