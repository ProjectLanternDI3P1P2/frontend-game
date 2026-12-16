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
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  type MaybeRefOrGetter,
} from "vue";
import { useInventoryApi, type InventoryApi } from "../api/inventoryApi";
import {
  describeActionError,
  describeLoadError,
  successFeedback,
} from "../inventoryRules";
import {
  InventoryAction,
  InventoryLoadStatus,
  type HeroInventory,
  type InventoryFeedback,
  type InventoryItem,
} from "../types";
import { GatewayError } from "~/shared/utils/gateway";
import { createIdempotencyKey } from "~/shared/utils/idempotency";

export interface HeroInventoryOptions {
  api?: InventoryApi;
  /** Injected for tests; defaults to createIdempotencyKey. */
  newIdempotencyKey?: () => string;
  immediate?: boolean;
}

export function useHeroInventory(
  heroId: MaybeRefOrGetter<string>,
  options: HeroInventoryOptions = {},
) {
  const api = options.api ?? useInventoryApi();
  const newIdempotencyKey = options.newIdempotencyKey ?? createIdempotencyKey;

  const status = ref<InventoryLoadStatus>(InventoryLoadStatus.LOADING);
  const inventory = ref<HeroInventory | null>(null);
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
    action: InventoryAction,
    item: InventoryItem,
    call: () => Promise<unknown>,
  ): Promise<void> {
    if (
      pendingItemId.value ||
      stale.value ||
      status.value === InventoryLoadStatus.ERROR
    )
      return;
    pendingItemId.value = item.id;
    feedback.value = null;
    try {
      await call();
      feedback.value = successFeedback(action, item.name);
    } catch (cause) {
      feedback.value = describeActionError(cause);
    } finally {
      // Success, refusal or uncertain outcome: the service state is re-read.
      await load(true);
      pendingItemId.value = null;
    }
  }

  const equip = (item: InventoryItem, slotId: string) =>
    run(InventoryAction.EQUIP, item, () =>
      api.equipItem(toValue(heroId), item.id, slotId),
    );

  const unequip = (item: InventoryItem) =>
    run(InventoryAction.UNEQUIP, item, () => api.unequipItem(toValue(heroId), item.id));

  const remove = (item: InventoryItem) =>
    run(InventoryAction.REMOVE, item, () => api.removeItem(toValue(heroId), item.id));

  const consume = (item: InventoryItem) => {
    const idempotencyKey = newIdempotencyKey();
    return run(InventoryAction.CONSUME, item, () =>
      api.consumeItem(toValue(heroId), item.id, idempotencyKey),
    );
  };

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
    errorMessage,
    pendingItemId,
    feedback,
    load,
    retry: () => load(),
    equip,
    unequip,
    remove,
    consume,
    dismissFeedback,
  };
}
