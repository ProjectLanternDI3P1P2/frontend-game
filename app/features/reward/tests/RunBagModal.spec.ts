import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import RunBagModal from "../components/RunBagModal.vue";
import type { HeroInventory } from "../types";

vi.mock("../api/inventoryApi", () => ({ useInventoryApi: vi.fn() }));
vi.mock("~/features/player/api/playerApi", () => ({
  usePlayerApi: () => ({ listHeroes: vi.fn().mockResolvedValue([]) }),
}));

const bag: HeroInventory = {
  heroId: "hero",
  items: [
    {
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
    },
  ],
  consumables: [
    {
      id: "potion",
      type: "POTION",
      name: "Health potion",
      rarity: "Common",
      state: "AVAILABLE",
      quantity: 2,
      isEquipped: false,
      isReserved: false,
    },
  ],
};

describe("RunBagModal", () => {
  it("equips from the dungeon without the page header, and closes", async () => {
    const equipItem = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useInventoryApi).mockReturnValue({
      getInventory: vi.fn().mockResolvedValue(bag),
      equipItem,
    } as unknown as InventoryApi);
    const wrapper = mount(RunBagModal, {
      props: { heroId: "hero" },
      global: {
        stubs: {
          NuxtLink: true,
          HeroSprite: true,
          UiModal: {
            template:
              '<section><slot/><footer><slot name="footer"/></footer></section>',
          },
        },
      },
    });
    await flushPromises();
    const button = (label: string) =>
      wrapper.findAll("button").find((candidate) => candidate.text() === label);

    // No page header in a run: the way back is the dungeon.
    expect(wrapper.text()).not.toContain("Back to hero");

    await wrapper.get('button[title="Iron Sword"]').trigger("click");
    await button("Equip")!.trigger("click");
    await flushPromises();
    expect(equipItem).toHaveBeenCalledWith("hero", "sword", "right");

    await button("Back to the dungeon")!.trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});
