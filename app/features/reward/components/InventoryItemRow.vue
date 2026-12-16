<script setup lang="ts">
/**
 * One inventory line and its actions (US-INV-05 to 08). Presentation only: it
 * emits intents, the composable talks to the Reward service.
 */
import { computed, ref, watch } from "vue";
import {
  availableActions,
  defaultSlot,
  itemStateLabel,
  rarityTone,
  slotLabel,
  statLabel,
} from "../inventoryRules";
import { InventoryAction, type InventoryItem } from "../types";
import UiBadge from "~/shared/ui/UiBadge.vue";
import UiButton from "~/shared/ui/UiButton.vue";
import UiSelect from "~/shared/ui/UiSelect.vue";
import { BadgeSize, BadgeTone, ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{
  item: InventoryItem;
  isConsumable: boolean;
  /** Every item of the hero, to propose a free slot first. */
  allItems: readonly InventoryItem[];
  /** This item's action is in flight. */
  busy: boolean;
  /** Another item's action is in flight. */
  locked: boolean;
}>();

const emit = defineEmits<{
  equip: [slotId: string];
  unequip: [];
  remove: [];
  consume: [];
}>();

const actions = computed(() => availableActions(props.item, props.isConsumable));
const has = (action: InventoryAction) => actions.value.includes(action);

const slotOptions = computed(() =>
  (props.item.compatibleSlots ?? []).map((slot) => ({
    label: slotLabel(slot.name),
    value: slot.id,
  })),
);
const selectedSlotId = ref<string | undefined>(
  defaultSlot(props.item, props.allItems)?.id,
);
watch(
  () => [props.item, props.allItems] as const,
  () => {
    const stillCompatible = slotOptions.value.some(
      (option) => option.value === selectedSlotId.value,
    );
    if (!stillCompatible)
      selectedSlotId.value = defaultSlot(props.item, props.allItems)?.id;
  },
);

/** Removal is destructive: it asks for a second, explicit click. */
const confirmingRemoval = ref(false);
const disabled = computed(() => props.busy || props.locked);

const equippedIn = computed(() =>
  (props.item.equippedSlots ?? []).map((slot) => slotLabel(slot.name)).join(" + "),
);

function onEquip() {
  if (selectedSlotId.value) emit("equip", selectedSlotId.value);
}

function onConfirmRemoval() {
  confirmingRemoval.value = false;
  emit("remove");
}
</script>

<template>
  <li
    class="inventory-item"
    :class="[
      `inventory-item--${rarityTone(item.rarity)}`,
      { 'inventory-item--busy': busy },
    ]"
    :aria-busy="busy"
  >
    <div class="inventory-item__identity">
      <strong class="inventory-item__name">{{ item.name }}</strong>
      <span class="inventory-item__meta">
        <span class="inventory-item__rarity">{{ item.rarity }}</span>
        · {{ item.type.toLowerCase().replaceAll("_", " ") }}
        <template v-if="isConsumable"> · ×{{ item.quantity }}</template>
      </span>
      <ul
        v-if="item.stats?.length"
        class="inventory-item__stats"
        :aria-label="`Stats of ${item.name}`"
      >
        <li v-for="stat in item.stats" :key="stat.stat + stat.type">
          {{ statLabel(stat) }}
        </li>
      </ul>
    </div>

    <div class="inventory-item__state">
      <UiBadge
        :size="BadgeSize.SM"
        :tone="
          item.isReserved
            ? BadgeTone.ARCANE
            : item.isEquipped
              ? BadgeTone.SUCCESS
              : BadgeTone.NEUTRAL
        "
        outlined
        >{{ itemStateLabel(item) }}</UiBadge
      >
      <small v-if="equippedIn" class="inventory-item__slot">{{ equippedIn }}</small>
      <small v-if="item.isReserved" class="inventory-item__slot"
        >Locked by a trade or a sale</small
      >
    </div>

    <div v-if="actions.length > 0" class="inventory-item__actions">
      <template v-if="has(InventoryAction.EQUIP)">
        <UiSelect
          v-if="slotOptions.length > 1"
          v-model="selectedSlotId"
          class="inventory-item__slot-picker"
          :options="slotOptions"
          :label="`Slot for ${item.name}`"
          :disabled="disabled"
        />
        <UiButton
          :size="ButtonSize.SM"
          :busy="busy"
          :disabled="disabled || !selectedSlotId"
          @click="onEquip"
          >Equip</UiButton
        >
      </template>
      <UiButton
        v-if="has(InventoryAction.UNEQUIP)"
        :size="ButtonSize.SM"
        :variant="ButtonVariant.SECONDARY"
        :busy="busy"
        :disabled="disabled"
        @click="emit('unequip')"
        >Unequip</UiButton
      >
      <UiButton
        v-if="has(InventoryAction.CONSUME)"
        :size="ButtonSize.SM"
        :variant="ButtonVariant.SUCCESS"
        :busy="busy"
        :disabled="disabled"
        @click="emit('consume')"
        >Use</UiButton
      >
      <template v-if="has(InventoryAction.REMOVE)">
        <template v-if="confirmingRemoval">
          <UiButton
            :size="ButtonSize.SM"
            :variant="ButtonVariant.DANGER"
            :disabled="disabled"
            @click="onConfirmRemoval"
            >Confirm removal</UiButton
          >
          <UiButton
            :size="ButtonSize.SM"
            :variant="ButtonVariant.GHOST"
            @click="confirmingRemoval = false"
            >Cancel</UiButton
          >
        </template>
        <UiButton
          v-else
          :size="ButtonSize.SM"
          :variant="ButtonVariant.GHOST"
          :busy="busy"
          :disabled="disabled"
          @click="confirmingRemoval = true"
          >Remove</UiButton
        >
      </template>
    </div>
  </li>
</template>

<style scoped lang="scss">
.inventory-item {
  --rarity-color: var(--color-rarity-common);

  display: grid;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-subtle);
  border-left: 3px solid var(--rarity-color);
  border-radius: var(--radius-sm);
  background: var(--color-surface-overlay);

  @include bp.from("md") {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto;
    align-items: center;
  }

  &--magic {
    --rarity-color: var(--color-rarity-magic);
  }

  &--rare {
    --rarity-color: var(--color-rarity-rare);
  }

  &--legendary {
    --rarity-color: var(--color-rarity-legendary);
  }

  &--mythic {
    --rarity-color: var(--color-rarity-mythic);
  }

  &--busy {
    opacity: 0.7;
  }

  &__identity,
  &__state {
    display: grid;
    gap: var(--space-1);
    justify-items: start;
  }

  &__meta,
  &__slot {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__rarity {
    color: var(--rarity-color);
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--color-success);
    font-size: var(--font-size-sm);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-2);
  }

  &__slot-picker {
    min-width: 9rem;
  }
}
</style>
