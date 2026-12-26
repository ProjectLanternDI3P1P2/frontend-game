import { onMounted, shallowRef, watch } from "vue";
import { GatewayError } from "~/shared/utils/gateway";
import { useInventoryApi } from "../api/inventoryApi";
import type { InventoryItem } from "../types";

/** Reads the same equipped items as the inventory for the signed-in player's portraits. */
export function useHeroEquipment(heroIds: () => readonly string[]) {
  const api = useInventoryApi();
  const equipped = shallowRef<Record<string, InventoryItem[]>>({});

  onMounted(() => {
    watch(
      () => heroIds().join(","),
      (ids, _, onCleanup) => {
        const controller = new AbortController();
        onCleanup(() => controller.abort());
        equipped.value = {};

        for (const id of ids.split(",").filter(Boolean)) {
          void api.getInventory(id, controller.signal).then(
            (inventory) => {
              if (!controller.signal.aborted && inventory.heroId === id) {
                equipped.value = {
                  ...equipped.value,
                  [id]: inventory.items.filter(({ isEquipped }) => isEquipped),
                };
              }
            },
            (error: unknown) => {
              if (controller.signal.aborted) return;
              if (
                error instanceof GatewayError &&
                error.status === 404 &&
                error.code === "INVENTORY_NOT_CREATED"
              ) {
                equipped.value = { ...equipped.value, [id]: [] };
              }
            },
          );
        }
      },
      { immediate: true },
    );
  });

  return equipped;
}
