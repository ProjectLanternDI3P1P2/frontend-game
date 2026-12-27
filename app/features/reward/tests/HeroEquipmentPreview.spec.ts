import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import HeroEquipmentPreview from "../components/HeroEquipmentPreview.vue";
import { GatewayError } from "~/shared/utils/gateway";

vi.mock("../api/inventoryApi", () => ({ useInventoryApi: vi.fn() }));

describe("Hero equipment preview", () => {
  it("shows the equipped items in compact slots after retrying a failed read", async () => {
    const getInventory = vi
      .fn()
      .mockRejectedValueOnce(new GatewayError(503, { code: "DOWN", message: "Down" }))
      .mockResolvedValueOnce({
        activeWeaponBaseDamage: 12,
        items: [
          {
            id: "1",
            type: "SWORD",
            rarity: "Rare",
            name: "Iron Sword",
            quantity: 1,
            isEquipped: true,
            equippedSlots: [{ id: "hand", name: "RIGHT_HAND" }],
            stats: [{ stat: "ATTACK", value: 6, type: "FLAT" }],
          },
          { id: "2", name: "Spare Sword", isEquipped: false },
          {
            id: "3",
            type: "ARMOR",
            rarity: "Common",
            name: "Leather Armor",
            quantity: 1,
            isEquipped: true,
          },
        ],
      });
    vi.mocked(useInventoryApi).mockReturnValue({
      getInventory,
    } as unknown as InventoryApi);
    const wrapper = mount(HeroEquipmentPreview, {
      props: { heroId: "second" },
      global: { stubs: { UiButton: { template: "<button><slot/></button>" } } },
    });
    await flushPromises();
    expect(wrapper.text()).toContain("not reachable");
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(getInventory).toHaveBeenLastCalledWith("second", expect.any(AbortSignal));
    const slots = wrapper.get('[aria-label="Equipment slots"]');
    expect(
      slots
        .findAll("li")
        .map((slot) => slot.get(".hero-equipment-slots__label").text()),
    ).toEqual([
      "Right hand",
      "Left hand: empty",
      "Body: empty",
      "Jewelry 1: empty",
      "Jewelry 2: empty",
      "Slot unknown",
    ]);
    const icons = slots.findAll('[role="img"]');
    expect(icons.map((icon) => icon.attributes("aria-label"))).toEqual([
      "Iron Sword, Rare, equipped, Attack +6",
      "Leather Armor, Common, equipped",
    ]);
    expect(icons[0]?.attributes("title")).toContain("Attack +6");
    expect(slots.findAll("button")).toHaveLength(0);
    // The page dresses the hero with it.
    const [items, weaponBaseDamage] = wrapper.emitted("equipped")!.at(-1)!;
    const worn = items as { name: string }[];
    expect(worn.map(({ name }) => name)).toEqual(["Iron Sword", "Leather Armor"]);
    expect(weaponBaseDamage).toBe(12);
  });
});
