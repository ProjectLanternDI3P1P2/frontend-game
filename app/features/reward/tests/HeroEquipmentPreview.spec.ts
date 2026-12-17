import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import HeroEquipmentPreview from "../components/HeroEquipmentPreview.vue";
import { GatewayError } from "~/shared/utils/gateway";

vi.mock("../api/inventoryApi", () => ({ useInventoryApi: vi.fn() }));

describe("Hero equipment preview", () => {
  it("displays the equipped item, slot and stat after retrying a failed read", async () => {
    const getInventory = vi
      .fn()
      .mockRejectedValueOnce(new GatewayError(503, { code: "DOWN", message: "Down" }))
      .mockResolvedValueOnce({
        items: [
          {
            id: "1",
            type: "SWORD",
            rarity: "Rare",
            name: "Iron Sword",
            isEquipped: true,
            equippedSlots: [{ id: "hand", name: "RIGHT_HAND" }],
            stats: [{ stat: "ATTACK", value: 6, type: "FLAT" }],
          },
          { id: "2", name: "Spare Sword", isEquipped: false },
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
    expect(wrapper.text()).toContain("Iron Sword");
    expect(wrapper.text()).toContain("Right hand");
    expect(wrapper.text()).toContain("Attack +6");
    expect(wrapper.text()).not.toContain("Spare Sword");
    // The page dresses the hero with it.
    const worn = wrapper.emitted("equipped")!.at(-1)![0] as { name: string }[];
    expect(worn.map(({ name }) => name)).toEqual(["Iron Sword"]);
  });
});
