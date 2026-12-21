<script setup lang="ts">
/**
 * The item picked in the bag: what it is, what it gives and what can be done with it
 * (US-INV-05 to 08). Presentation only: it emits intents, the composable talks to the
 * Reward service.
 */
import { computed, ref, watch } from "vue";
import {
  availableActions,
  defaultSlot,
  effectLabel,
  itemStateLabel,
  rarityTone,
  slotLabel,
  statLabel,
  worksOutOfFight,
} from "../inventoryRules";
import { itemIcon } from "../itemLooks";
import ItemIcon from "./ItemIcon.vue";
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
  /** The bag is open during a run, between two fights: potions can be drunk. */
  inRun?: boolean;
  /** Why this potion would do nothing now (a full gauge), or null. */
  drinkBlockReason?: string | null;
}>();

const emit = defineEmits<{
  equip: [slotId: string];
  unequip: [];
  remove: [];
  drink: [];
}>();

const actions = computed(() =>
  availableActions(props.item, props.isConsumable, props.inRun),
);
const blockReason = computed(
  () => props.item.equipBlockReason ?? props.drinkBlockReason,
);
const has = (action: InventoryAction) => actions.value.includes(action);
/** Not written twice: a level block already says which level. */
const showsLevel = computed(() => {
  const level = props.item.levelRequired ?? 1;
  return level > 1 && props.item.equipBlockReason !== `Requires level ${level}`;
});
const effects = computed(() =>
  (props.item.effects ?? []).flatMap((effect) => effectLabel(effect) ?? []),
);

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
  <section
    class="inventory-item"
    :aria-label="item.name"
    :class="[
      `inventory-item--${rarityTone(item.rarity)}`,
      {
        'inventory-item--busy': busy,
        'inventory-item--blocked': blockReason,
      },
    ]"
    :aria-busy="busy"
  >
    <ItemIcon class="inventory-item__icon" :icon="itemIcon(item)" :scale="3" />
    <div class="inventory-item__identity">
      <strong class="inventory-item__name">{{ item.name }}</strong>
      <span class="inventory-item__meta">
        <span class="inventory-item__rarity">{{ item.rarity }}</span>
        · {{ item.type.toLowerCase().replaceAll("_", " ") }}
        <template v-if="isConsumable"> · ×{{ item.quantity }}</template>
      </span>
      <p v-if="item.description" class="inventory-item__description">
        {{ item.description }}
      </p>
      <span v-if="showsLevel" class="inventory-item__meta"
        >Level {{ item.levelRequired }} required</span
      >
      <ul
        v-if="item.stats?.length"
        class="inventory-item__stats"
        :aria-label="`Stats of ${item.name}`"
      >
        <li v-for="stat in item.stats" :key="stat.stat + stat.type">
          {{ statLabel(stat) }}
        </li>
      </ul>
      <ul
        v-if="effects.length"
        class="inventory-item__stats"
        :aria-label="`Effects of ${item.name}`"
      >
        <li v-for="(effect, index) in effects" :key="index">{{ effect }}</li>
      </ul>
      <p v-if="blockReason" class="inventory-item__blocked">
        {{ blockReason }}
      </p>
      <p
        v-if="inRun && isConsumable && !worksOutOfFight(item)"
        class="inventory-item__meta"
      >
        Only works in a fight.
      </p>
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
        v-if="has(InventoryAction.DRINK)"
        :size="ButtonSize.SM"
        :busy="busy"
        :disabled="disabled || Boolean(drinkBlockReason)"
        @click="emit('drink')"
        >Drink</UiButton
      >
      <UiButton
        v-if="has(InventoryAction.UNEQUIP)"
        :size="ButtonSize.SM"
        :variant="ButtonVariant.SECONDARY"
        :busy="busy"
        :disabled="disabled"
        @click="emit('unequip')"
        >Unequip</UiButton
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
  </section>
</template>

<style scoped lang="scss">
.inventory-item {
  --rarity-color: var(--color-rarity-common);

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: var(--space-3) var(--space-4);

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

  &__identity {
    display: grid;
    gap: var(--space-1);
    justify-items: start;
  }

  &__name {
    color: var(--rarity-color);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-regular);
    line-height: 1.05;
    overflow-wrap: anywhere;
  }

  &__meta,
  &__slot {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__rarity {
    color: var(--rarity-color);
  }

  &__description {
    max-inline-size: 40ch;
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin: 0;
    padding: 0;
    color: var(--color-success);
    font-weight: var(--font-weight-medium);
    list-style: none;
  }

  // Same look as the blocked items of the fight panel: a red cross, the reason in words.
  &__blocked {
    --cross: var(--color-danger-strong) 44% 56%;

    padding-inline-start: calc(var(--space-4) + var(--space-2));
    background:
      linear-gradient(45deg, transparent 44%, var(--cross), transparent 56%),
      linear-gradient(-45deg, transparent 44%, var(--cross), transparent 56%);
    background-position: left center;
    background-repeat: no-repeat;
    background-size: var(--space-4) var(--space-4);
    font-size: var(--font-size-sm);
  }

  &--blocked &__icon {
    filter: grayscale(1);
    opacity: 0.5;
  }

  &__state {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    align-items: end;
    gap: var(--space-2);
  }

  &__slot-picker {
    min-width: 9rem;
  }
}
</style>
