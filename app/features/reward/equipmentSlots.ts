import { slotLabel } from "./inventoryRules";
import type { IconCell } from "./itemLooks";
import type { InventoryItem } from "./types";

export interface EquipmentSlot {
  key: string;
  label: string;
  ghost?: IconCell;
  item?: InventoryItem;
}

/** The slots Reward knows, with the drawing an empty one shows. */
const EQUIPMENT_SLOTS = [
  { name: "RIGHT_HAND", ghost: { column: 0, row: 0 } },
  { name: "LEFT_HAND", ghost: { column: 0, row: 5 } },
  { name: "BODY", ghost: { column: 4, row: 9 } },
  { name: "JEWELRY_1", ghost: { column: 0, row: 10 } },
  { name: "JEWELRY_2", ghost: { column: 0, row: 11 } },
];

export function equipmentSlots(equipped: readonly InventoryItem[]): EquipmentSlot[] {
  return EQUIPMENT_SLOTS.map(({ name, ghost }) => ({
    key: name,
    label: slotLabel(name),
    ghost,
    item: equipped.find((item) =>
      item.equippedSlots?.some((slot) => slot.name === name),
    ),
  }));
}
