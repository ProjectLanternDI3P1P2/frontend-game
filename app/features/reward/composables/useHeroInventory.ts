/**
 * Hero inventory screen state (US-INV-01, 05 to 09).
 *
 * - The Reward service is the source of truth (ADR-FE-008): after every action,
 *   successful or uncertain, the inventory is re-read instead of being patched
 *   locally. No client cache: every visit re-reads.
 * - One action at a time: while an action is pending the screen disables the
 *   others, so a double click cannot submit twice.
 */
import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  type MaybeRefOrGetter,
} from "vue";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import { describeActionError, describeLoadError } from "../inventoryRules";
import {
  InventoryLoadStatus,
  type DrinkPotion,
  type HeroInventory,
  type InventoryFeedback,
  type InventoryItem,
} from "../types";
import { GatewayError } from "~/shared/utils/gateway";

export interface HeroInventoryOptions {
  api?: InventoryApi;
  immediate?: boolean;
}

export function useHeroInventory(
  heroId: MaybeRefOrGetter<string>,
  options: HeroInventoryOptions = {},
) {
  const api = options.api ?? useInventoryApi();

  const status = ref<InventoryLoadStatus>(InventoryLoadStatus.LOADING);
  const inventory = ref<HeroInventory | null>(null);
  const equipped = computed(() => {
    if (
      status.value !== InventoryLoadStatus.READY &&
      status.value !== InventoryLoadStatus.EMPTY
    )
      return;
    return inventory.value?.items.filter((item) => item.isEquipped) ?? [];
  });
  const weaponBaseDamage = computed(() => {
    const items = equipped.value;
    if (!items) return;
    return items.length ? inventory.value?.activeWeaponBaseDamage : 0;
  });
  const errorMessage = ref("");
  const stale = ref(false);
  const pendingItemId = ref<string | null>(null);
  const feedback = ref<InventoryFeedback | null>(null);
  let controller: AbortController | null = null;

  /** Reads the inventory. `silent` keeps the current list on screen while refreshing. */
  async function load(silent = false): Promise<void> {
    controller?.abort();
    const current = new AbortController();
    controller = current;
    stale.value = false;
    if (!silent) {
      status.value = InventoryLoadStatus.LOADING;
      errorMessage.value = "";
    }

    try {
      const response = await api.getInventory(toValue(heroId), current.signal);
      if (controller !== current) return;
      inventory.value = response;
      status.value = InventoryLoadStatus.READY;
    } catch (cause) {
      if (controller !== current) return;
      if (
        cause instanceof GatewayError &&
        cause.status === 404 &&
        cause.code === "INVENTORY_NOT_CREATED"
      ) {
        inventory.value = null;
        status.value = InventoryLoadStatus.EMPTY;
        return;
      }
      // Keep old quantities visible only on a transient failure. The player
      // must refresh before sending a second command against stale data.
      if (
        silent &&
        inventory.value &&
        cause instanceof GatewayError &&
        cause.isOutcomeUncertain
      ) {
        stale.value = true;
        return;
      }
      inventory.value = null;
      errorMessage.value = describeLoadError(cause);
      status.value = InventoryLoadStatus.ERROR;
    }
  }

  async function run(
    item: InventoryItem,
    call: () => Promise<InventoryFeedback | undefined>,
  ): Promise<boolean> {
    if (
      pendingItemId.value ||
      stale.value ||
      status.value === InventoryLoadStatus.ERROR
    )
      return false;
    pendingItemId.value = item.id;
    feedback.value = null;
    try {
      feedback.value = (await call()) ?? null;
      return true;
    } catch (cause) {
      feedback.value = describeActionError(cause);
      return false;
    } finally {
      // Success, refusal or uncertain outcome: the service state is re-read.
      await load(true);
      pendingItemId.value = null;
    }
  }

  const equip = (item: InventoryItem, slotId: string) =>
    run(item, () => api.equipItem(toValue(heroId), item.id, slotId));

  const unequip = (item: InventoryItem) =>
    run(item, () => api.unequipItem(toValue(heroId), item.id));

  const remove = (item: InventoryItem) =>
    run(item, () => api.removeItem(toValue(heroId), item.id));

  /** The run owns the potion's effect: it drinks, the bag is only read again. */
  const drink = (item: InventoryItem, drinkPotion: DrinkPotion) =>
    run(item, () => drinkPotion(item));

  const dismissFeedback = () => {
    feedback.value = null;
  };

  if (getCurrentInstance() && options.immediate !== false) {
    onMounted(() => load());
    onBeforeUnmount(() => {
      controller?.abort();
      controller = null;
    });
  }

  return {
    status,
    stale,
    inventory,
    equipped,
    weaponBaseDamage,
    errorMessage,
    pendingItemId,
    feedback,
    load,
    retry: () => load(),
    equip,
    unequip,
    remove,
    drink,
    dismissFeedback,
  };
}
