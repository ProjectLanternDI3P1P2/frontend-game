<script setup lang="ts">
/** One square of the bag or of the hero's equipment. Empty, it is only drawn. */
import { computed } from "vue";
import { rarityTone, statLabel } from "../inventoryRules";
import { itemIcon, type IconCell } from "../itemLooks";
import type { InventoryItem } from "../types";
import ItemIcon from "./ItemIcon.vue";

const props = defineProps<{
  item?: InventoryItem | null;
  selected?: boolean;
  busy?: boolean;
  readOnly?: boolean;
  /** Faint drawing in an empty square: what it expects, or what keeps it taken. */
  ghost?: IconCell | null;
  /** Why the item cannot be used now when it is not its equipment block (a full gauge). */
  blockReason?: string | null;
  /** The charges of a flask: its count reads `x/y`. */
  maxQuantity?: number | null;
}>();

const blocked = computed(() => props.item?.equipBlockReason ?? props.blockReason);

defineEmits<{ select: [event: MouseEvent]; act: [] }>();

const label = computed(() => {
  if (!props.item) return "";
  const { name, rarity, quantity, isEquipped, isReserved } = props.item;
  return [
    name,
    rarity,
    props.maxQuantity
      ? `${quantity} of ${props.maxQuantity} uses`
      : quantity > 1 && `quantity ${quantity}`,
    isEquipped && "equipped",
    isReserved && "reserved",
    blocked.value,
    props.item.equipmentSet?.name,
    props.item.power?.name,
    props.item.power?.description,
    props.readOnly && props.item.stats?.map(statLabel).join(", "),
  ]
    .filter(Boolean)
    .join(", ");
});
</script>

<template>
  <component
    :is="readOnly ? 'span' : 'button'"
    v-if="item"
    :type="readOnly ? undefined : 'button'"
    :role="readOnly ? 'img' : undefined"
    class="item-slot item-slot--filled"
    :class="[
      `item-slot--${rarityTone(item.rarity)}`,
      {
        'item-slot--reserved': item.isReserved,
        'item-slot--busy': busy,
        'item-slot--blocked': blocked,
      },
    ]"
    :aria-label="label"
    :aria-pressed="readOnly ? undefined : selected"
    :data-inventory-item-id="item.id"
    :title="readOnly ? label : blocked ? `${item.name}: ${blocked}` : item.name"
    @click="!readOnly && $emit('select', $event)"
    @dblclick="!readOnly && $emit('act')"
  >
    <ItemIcon class="item-slot__icon" :icon="itemIcon(item)" :scale="3" />
    <span
      v-if="item.equipmentSet"
      class="item-slot__set"
      :title="item.equipmentSet.name"
      aria-hidden="true"
      >S</span
    >
    <!-- 0 shows too: an empty flask stays in the bag until the next entry. -->
    <span v-if="maxQuantity" class="item-slot__quantity"
      >{{ item.quantity }}/{{ maxQuantity }}</span
    >
    <span v-else-if="item.quantity !== 1" class="item-slot__quantity">{{
      item.quantity
    }}</span>
  </component>
  <span v-else class="item-slot" aria-hidden="true">
    <ItemIcon
      v-if="ghost"
      class="item-slot__icon item-slot__icon--ghost"
      :icon="ghost"
      :scale="3"
    />
  </span>
</template>

<style scoped lang="scss">
// A hollow in the stone: dark above and on the left, lit below and on the right.
.item-slot {
  --slot-tint: transparent;
  &__set {
    position: absolute;
    inset: var(--pixel) auto auto var(--pixel);
    color: var(--color-success);
    background: var(--color-surface-sunken);
    font-family: var(--font-family-display);
    line-height: 1;
    font-size: 0.75rem;
    padding: 0.1rem;
  }

  container: item-slot / inline-size;
  position: relative;
  display: grid;
  inline-size: 100%;
  aspect-ratio: 1;
  place-items: center;
  border: 0;
  padding: 0;
  background: linear-gradient(var(--slot-tint) 0 0), var(--color-surface-overlay);
  box-shadow:
    inset var(--pixel) var(--pixel) rgb(16 13 20 / 55%),
    inset calc(-1 * var(--pixel)) calc(-1 * var(--pixel)) rgb(255 255 255 / 10%);

  &--filled:where(button) {
    cursor: pointer;

    &:hover {
      background-color: var(--color-border-subtle);
    }

    &[aria-pressed="true"] {
      z-index: var(--z-content);
      box-shadow:
        inset var(--pixel) var(--pixel) rgb(16 13 20 / 55%),
        inset calc(-1 * var(--pixel)) calc(-1 * var(--pixel)) rgb(255 255 255 / 10%),
        var(--frame-accent);
    }

    &:focus-visible {
      z-index: var(--z-content);
      outline-offset: 4px;
    }
  }

  // Never the only cue: the rarity is written in the item's details and its label.
  &--common {
    --slot-tint: color-mix(in srgb, var(--color-rarity-common) 14%, transparent);
  }
  &--uncommon {
    --slot-tint: color-mix(in srgb, var(--color-rarity-uncommon) 24%, transparent);
  }
  &--rare {
    --slot-tint: color-mix(in srgb, var(--color-rarity-rare) 24%, transparent);
  }
  &--legendary {
    --slot-tint: color-mix(in srgb, var(--color-rarity-legendary) 34%, transparent);
  }
  &--epic {
    --slot-tint: color-mix(in srgb, var(--color-rarity-epic) 34%, transparent);
  }

  &--reserved,
  &--busy {
    opacity: 0.5;
  }

  // Cannot be equipped or drunk now: greyed out under a red cross, as in the fight panel.
  // The reason is written in the label, the tooltip and the item's details.
  &--blocked {
    --cross: var(--color-danger-strong) 44% 56%;

    .item-slot__icon {
      filter: grayscale(1);
      opacity: 0.5;
    }

    &::after {
      position: absolute;
      inset: var(--space-2);
      background:
        linear-gradient(45deg, transparent 44%, var(--cross), transparent 56%),
        linear-gradient(-45deg, transparent 44%, var(--cross), transparent 56%);
      content: "";
    }
  }

  // The entire 24px cell must fit, including long weapon grips and tips.
  &__icon {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 50%;
    translate: -50% -50%;

    &--ghost {
      filter: grayscale(1);
      opacity: 0.22;
    }
  }

  // Above the red cross of a blocked item: how many are left still shows.
  &__quantity {
    position: absolute;
    z-index: 1;
    inset-block-end: var(--space-1);
    inset-inline-end: var(--space-2);
    color: var(--color-text-primary);
    font-family: var(--font-family-display);
    font-size: 1.25rem;
    line-height: 1;
    text-shadow: 2px 2px var(--color-surface-sunken);
  }
}

@container item-slot (width < 72px) {
  .item-slot__icon {
    --icon-max-scale: 2;
  }
}

@container item-slot (width < 48px) {
  .item-slot__icon {
    --icon-max-scale: 1;
  }
}
</style>
