import type { EquipmentSet, InventoryItem } from "./types";

/** Input is a loadout, including a preview of items not equipped yet. */
export function equippedSets(items: readonly InventoryItem[]) {
  const sets = new Map<string, { set: EquipmentSet; codes: Set<string> }>();
  for (const { catalogueCode: code, equipmentSet: set } of items) {
    if (!set || !code || !set.pieces.some((piece) => piece.code === code)) continue;
    const state = sets.get(set.code) ?? { set, codes: new Set<string>() };
    state.codes.add(code);
    sets.set(set.code, state);
  }
  return sets;
}

export function statSources(items: readonly InventoryItem[]) {
  const bonuses = Array.from(equippedSets(items).values())
    .filter(({ codes }) => codes.size >= 2)
    .map(({ set }) => ({ name: set.name, stats: set.bonuses }));
  return [...items, ...bonuses];
}

export function previewEquipment(
  current: readonly InventoryItem[],
  item: InventoryItem,
  replaced: readonly InventoryItem[],
  slots: InventoryItem["equippedSlots"],
) {
  const displaced = new Set(replaced.map((old) => old.id));
  return [
    ...current.filter((old) => !displaced.has(old.id)),
    { ...item, equippedSlots: slots, isEquipped: true },
  ];
}

export function compareSets(
  current: readonly InventoryItem[],
  next: readonly InventoryItem[],
) {
  const before = equippedSets(current);
  const after = equippedSets(next);
  return Array.from(new Map([...before, ...after]).values()).flatMap(({ set }) => {
    const from = before.get(set.code)?.codes.size ?? 0;
    const to = after.get(set.code)?.codes.size ?? 0;
    if (from === to) return [];
    const crosses = (tier: number) =>
      Math.min(from, to) < tier && Math.max(from, to) >= tier;
    return [{ set, from, to, stats: crosses(2), power: crosses(3) }];
  });
}
