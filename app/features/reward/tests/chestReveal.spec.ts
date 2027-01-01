import { describe, expect, it } from "vitest";
import { bestRarity, lootIcon, reelStrip, spinDuration } from "../chestReveal";
import { itemIcon } from "../itemLooks";
import { ItemRarity } from "~/shared/ui/ui.types";

const loot = (name: string, rarity = "Common", type?: string) => ({
  itemId: name,
  name,
  rarity,
  quantity: 1,
  type,
});

describe("chestReveal", () => {
  it("uses the inventory artwork for a named boss reward without guessing from its name", () => {
    const item = {
      ...loot("The Last Veil", "Legendary", "SHIELD"),
      visualKey: "ward-shield",
    };
    expect(lootIcon(item)).toEqual(itemIcon(item as typeof item & { type: string }));
    expect(lootIcon({ ...item, name: "Le Dernier Voile" })).toEqual(lootIcon(item));
  });

  it("draws a chest item from its type, else from its name, else as a bag", () => {
    expect(lootIcon(loot("Red Granite Chair", "Rare", "SHIELD"))).toEqual(
      itemIcon({ type: "SHIELD", name: "Red Granite Chair", rarity: "Rare" }),
    );
    expect(lootIcon(loot("Health Potion"))).toEqual(
      itemIcon({ type: "POTION", name: "Health Potion", rarity: "Common" }),
    );
    expect(lootIcon(loot("Gold ring", "Epic"))).toEqual(
      itemIcon({ type: "RING", name: "Gold ring", rarity: "Epic" }),
    );
    expect(lootIcon(loot("Red Granite Chair"))).toEqual(
      itemIcon({ type: "", name: "Red Granite Chair", rarity: "Common" }),
    );
  });

  it("names the rarest find and spins it longer", () => {
    expect(
      bestRarity([loot("a", "Common"), loot("b", "Epic"), loot("c", "Rare")]),
    ).toBe(ItemRarity.LEGENDARY);
    expect(bestRarity([])).toBe(ItemRarity.COMMON);
    expect(spinDuration("Legendary")).toBeGreaterThan(spinDuration("Common"));
  });

  it("ends the reel on the item itself", () => {
    const target = { column: 9, row: 9 };
    const strip = reelStrip(target, 5, () => 0);
    expect(strip).toHaveLength(6);
    expect(strip.at(-1)).toBe(target);
  });
});
