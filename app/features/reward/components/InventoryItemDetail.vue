<script setup lang="ts">
/**
 * The item picked in the bag: what it is, what it gives and what can be done with it
 * (US-INV-05 to 08). Presentation only: it emits intents, the composable talks to the
 * Reward service.
 */
import { computed, ref, useId, useTemplateRef, watch } from "vue";
import {
  availableActions,
  defaultSlot,
  effectLabel,
  equipmentComparison,
  rarityTone,
  slotLabel,
  statLabel,
  worksOutOfFight,
} from "../inventoryRules";
import type { HeroSheet } from "~/features/player/types";
import EquipmentSetDetails from "./EquipmentSetDetails.vue";
import { compareSets, previewEquipment } from "../equipmentSets";
import { compareGear } from "../equipmentStats";
import { itemIcon } from "../itemLooks";
import EquipmentProperties from "./EquipmentProperties.vue";
import EquipmentBonusChanges from "./EquipmentBonusChanges.vue";
import ItemIcon from "./ItemIcon.vue";
import { InventoryAction, type InventoryItem, type InventorySlot } from "../types";
import UiButton from "~/shared/ui/UiButton.vue";
import UiIconButton, { IconButtonSize } from "~/shared/ui/UiIconButton.vue";
import UiSelect from "~/shared/ui/UiSelect.vue";
import { ButtonSize, ButtonVariant } from "~/shared/ui/ui.types";

const props = defineProps<{
  item: InventoryItem;
  hero?: Partial<HeroSheet> | null;
  isConsumable: boolean;
  /** Every item of the hero, to propose a free slot first. */
  allItems: readonly InventoryItem[];
  /** Compatible jewelry destinations, in display order. */
  jewelrySlots?: readonly InventorySlot[];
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
  pickSlot: [];
  unequip: [];
  remove: [];
  drink: [];
  close: [];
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

const duplicatePassive = computed(() => {
  const code = props.item.power?.catalogueCode;
  return (
    !!code &&
    props.allItems.some(
      (other) =>
        other.id !== props.item.id &&
        other.isEquipped &&
        other.power?.catalogueCode === code,
    )
  );
});

const slotOptions = computed(() =>
  (props.item.compatibleSlots ?? []).map((slot) => ({
    label: slotLabel(slot.name),
    value: slot.id,
  })),
);
const selectedSlotId = ref<string | undefined>(
  (props.item.isEquipped ? props.item.equippedSlots?.[0]?.id : undefined) ??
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
const descriptionOpen = ref(false);
const descriptionId = useId();
const itemDetail = useTemplateRef<HTMLDivElement>("itemDetail");
const itemInfo = useTemplateRef<HTMLDivElement>("itemInfo");

function dismissDescription(event: MouseEvent) {
  if (event.target instanceof Node && !itemInfo.value?.contains(event.target)) {
    descriptionOpen.value = false;
  }
}

watch(descriptionOpen, (open, _, onCleanup) => {
  const detail = itemDetail.value;
  if (!open || !detail) return;

  detail.addEventListener("click", dismissDescription, true);
  onCleanup(() => detail.removeEventListener("click", dismissDescription, true));
});
const disabled = computed(() => props.busy || props.locked);

const picksJewelrySlot = computed(() => Boolean(props.jewelrySlots?.length));
const worn = computed(() => props.allItems.filter((other) => other.isEquipped));
const comparisons = computed(() => {
  if (!has(InventoryAction.EQUIP)) return [];
  const slotIds = props.jewelrySlots?.length
    ? props.jewelrySlots.map(({ id }) => id)
    : [selectedSlotId.value];
  const equipped = worn.value;
  return slotIds.flatMap((id) => {
    const comparison = equipmentComparison(props.item, id, props.allItems);
    if (!comparison) return [];
    const label = comparison.slots.map(({ name }) => slotLabel(name)).join(" + ");
    const changes =
      props.hero &&
      comparison.differences &&
      equipped.every((other) => other.stats != null)
        ? compareGear(
            props.hero,
            equipped,
            props.item,
            comparison.replaced,
            comparison.slots,
          )
        : [];
    const sets = compareSets(
      equipped,
      previewEquipment(equipped, props.item, comparison.replaced, comparison.slots),
    );
    return [{ ...comparison, label, changes, sets }];
  });
});
const singleComparison = computed(() =>
  picksJewelrySlot.value ? undefined : comparisons.value[0],
);

function onEquip() {
  if (picksJewelrySlot.value) emit("pickSlot");
  else if (selectedSlotId.value) emit("equip", selectedSlotId.value);
}

function onConfirmRemoval() {
  confirmingRemoval.value = false;
  emit("remove");
}
</script>

<template>
  <div
    ref="itemDetail"
    class="inventory-item-detail"
    :class="{
      'inventory-item-detail--compare': comparisons.length,
      'inventory-item-detail--multiple':
        comparisons.length > 1 || (singleComparison?.replaced.length ?? 0) > 1,
    }"
  >
    <section
      class="inventory-item inventory-item--card"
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
      <div class="inventory-item__art">
        <ItemIcon class="inventory-item__icon" :icon="itemIcon(item)" :scale="2" />
      </div>
      <UiIconButton
        class="inventory-item__close"
        label="Close item details"
        :size="IconButtonSize.SM"
        @click="emit('close')"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </UiIconButton>
      <div class="inventory-item__identity">
        <div class="inventory-item__heading">
          <strong class="inventory-item__name">{{ item.name }}</strong>
          <span class="inventory-item__meta">
            <span class="inventory-item__rarity">{{ item.rarity }}</span>
            ({{ item.type.toLowerCase().replaceAll("_", " ") }})
            <template v-if="isConsumable"> ×{{ item.quantity }}</template>
          </span>
        </div>
        <EquipmentProperties :item="item" :duplicate-passive="duplicatePassive" />
        <EquipmentSetDetails
          v-if="item.equipmentSet"
          :set="item.equipmentSet"
          :equipped="worn"
          :inventory="allItems"
        />
        <EquipmentBonusChanges
          v-if="singleComparison?.differences"
          class="inventory-item__comparison"
          :changes="singleComparison.differences"
        />
        <span v-if="showsLevel" class="inventory-item__meta inventory-item__requirement"
          >Level {{ item.levelRequired }} required</span
        >
        <ul
          v-if="effects.length"
          class="inventory-item__stats"
          :aria-label="`Effects of ${item.name}`"
        >
          <li v-for="(effect, index) in effects" :key="index">{{ effect }}</li>
        </ul>
        <p
          v-if="blockReason"
          class="inventory-item__blocked"
          :class="{
            'inventory-item__requirement':
              item.equipBlockReason?.startsWith('Requires level '),
          }"
        >
          {{ blockReason }}
        </p>
        <p
          v-if="inRun && isConsumable && !worksOutOfFight(item)"
          class="inventory-item__meta"
        >
          Only works in a fight.
        </p>
      </div>

      <small
        v-if="item.isReserved"
        class="inventory-item__reservation inventory-item__meta"
      >
        Locked by a trade or a sale
      </small>

      <div
        v-if="actions.length > 0 || item.description"
        class="inventory-item__actions"
      >
        <template v-if="has(InventoryAction.EQUIP)">
          <UiSelect
            v-if="
              !picksJewelrySlot &&
              slotOptions.length > 1 &&
              (!singleComparison || singleComparison.slots.length === 1)
            "
            v-model="selectedSlotId"
            class="inventory-item__slot-picker"
            :options="slotOptions"
            label="Equipment slot"
            :disabled="disabled"
          />
          <UiButton
            :size="ButtonSize.SM"
            :busy="busy"
            :disabled="disabled || (!picksJewelrySlot && !selectedSlotId)"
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
        <div v-if="item.description" ref="itemInfo" class="inventory-item__info">
          <UiIconButton
            label="Item description"
            :size="IconButtonSize.SM"
            :aria-expanded="descriptionOpen"
            :aria-controls="descriptionId"
            @click="descriptionOpen = !descriptionOpen"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" />
            </svg>
          </UiIconButton>
          <p
            :id="descriptionId"
            :hidden="!descriptionOpen"
            class="inventory-item__description inventory-item__description--bubble"
          >
            {{ item.description }}
          </p>
        </div>
      </div>
    </section>
    <section
      v-if="comparisons.length"
      class="inventory-item-references"
      aria-label="Currently equipped"
    >
      <section
        v-for="comparison in comparisons"
        :key="comparison.label"
        class="inventory-item-reference"
        :class="{ 'inventory-item-reference--jewelry': picksJewelrySlot }"
        :aria-label="comparison.label"
      >
        <div class="inventory-item-reference__heading">
          <h3 v-if="picksJewelrySlot">{{ comparison.label }}</h3>
          <template v-else>
            <h3>Currently equipped</h3>
            <p>{{ comparison.label }}</p>
          </template>
        </div>
        <div
          v-for="current in comparison.replaced"
          :key="current.id"
          class="inventory-item-reference__item"
          :class="`inventory-item--${rarityTone(current.rarity)}`"
        >
          <ItemIcon :icon="itemIcon(current)" :scale="picksJewelrySlot ? 1 : 2" />
          <div>
            <h4 class="inventory-item__name">{{ current.name }}</h4>
            <p class="inventory-item__meta">
              <span class="inventory-item__rarity">{{ current.rarity }}</span>
            </p>
          </div>
          <EquipmentProperties :item="current" />
          <EquipmentSetDetails
            v-if="current.equipmentSet"
            :set="current.equipmentSet"
            :equipped="worn"
            :inventory="allItems"
          />
        </div>
        <p
          v-for="slot in comparison.emptySlots"
          :key="slot.id"
          class="inventory-item-reference__empty"
        >
          {{ picksJewelrySlot ? "Empty slot" : `${slotLabel(slot.name)} is empty.` }}
        </p>
        <EquipmentBonusChanges
          v-if="picksJewelrySlot && comparison.differences"
          :changes="comparison.differences"
        />
        <div v-if="comparison.sets.length" class="inventory-item-reference__changes">
          <h4>Set changes</h4>
          <div v-for="delta in comparison.sets" :key="delta.set.code">
            <strong>{{ delta.set.name }} {{ delta.from }} → {{ delta.to }}</strong>
            <div :class="delta.to > delta.from ? 'gain' : 'loss'">
              <p v-if="delta.stats">
                {{ delta.to >= 2 ? "Gain" : "Lose" }}
                {{ delta.set.bonuses.map(statLabel).join(", ") }}
              </p>
              <p v-if="delta.power">
                {{ delta.to >= 3 ? "Gain" : "Lose" }} {{ delta.set.power.name }}
              </p>
            </div>
          </div>
        </div>
        <div v-if="comparison.changes.length" class="inventory-item-reference__changes">
          <h4>Hero stats after equipping</h4>
          <ul aria-label="After equipping">
            <li v-for="delta in comparison.changes" :key="delta.name">
              <span>{{ delta.name }}</span>
              <span
                >{{ delta.from }}{{ delta.unit }} →
                <strong :class="delta.to > delta.from ? 'gain' : 'loss'"
                  >{{ delta.to }}{{ delta.unit }}</strong
                ></span
              >
            </li>
          </ul>
        </div>
      </section>
    </section>
  </div>
</template>

<style scoped lang="scss">
.gain {
  color: var(--color-success);
}
.loss {
  color: var(--color-danger);
}
.inventory-item-detail {
  display: contents;
}

.inventory-item-detail--compare {
  display: grid;
  align-items: start;
  gap: var(--space-3);

  @container (width >= 30rem) {
    grid-template: "equipped inspected" auto / minmax(0, 0.9fr) minmax(0, 1.1fr);

    .inventory-item {
      grid-area: inspected;
    }

    .inventory-item-references {
      grid-area: equipped;
    }
  }

  // Show both jewelry choices or both displaced hands side by side when they fit.
  @container (width >= 50rem) {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1.1fr);

    .inventory-item-references:has(.inventory-item-reference--jewelry),
    .inventory-item-reference:not(.inventory-item-reference--jewelry),
    .inventory-item-reference:not(.inventory-item-reference--jewelry)
      .inventory-item-reference__changes
      ul {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      column-gap: var(--space-4);
    }

    .inventory-item-reference__heading,
    .inventory-item-reference__changes {
      grid-column: 1 / -1;
    }
  }
}

.inventory-item {
  --rarity-color: var(--color-rarity-common);

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: var(--space-3) var(--space-4);

  &--uncommon {
    --rarity-color: var(--color-rarity-uncommon);
  }

  &--rare {
    --rarity-color: var(--color-rarity-rare);
  }

  &--legendary {
    --rarity-color: var(--color-rarity-legendary);
  }

  &--epic {
    --rarity-color: var(--color-rarity-epic);
  }

  &__identity,
  &__heading {
    display: grid;
    gap: var(--space-1);
    justify-items: start;
  }

  &__art {
    display: contents;
  }

  &--card {
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-content: start;
    gap: var(--space-2);
    padding: var(--space-2);
    background: var(--color-surface-raised);
    box-shadow: var(--frame-strong);
  }

  &--card &__art {
    display: grid;
    grid-area: 1 / 1;
    order: -5;
    min-inline-size: 0;
    place-items: center;
    overflow: hidden;
    background: radial-gradient(
      ellipse at center,
      var(--color-surface-overlay),
      var(--color-surface-sunken)
    );
    box-shadow: var(--frame-subtle);
  }

  &--card &__identity {
    display: contents;

    > :not(.inventory-item__heading) {
      grid-column: 1 / -1;
    }
  }

  &--card &__heading {
    grid-area: 1 / 2;
    order: -4;
  }

  &--card &__requirement {
    order: 1;
  }

  &--card &__actions {
    order: 2;
  }

  &__close {
    grid-area: 1 / 3;
    inline-size: 1.75rem;
    block-size: 1.75rem;
  }

  &__info {
    position: relative;
    margin-inline-start: auto;
  }

  &--card &__slot-picker {
    min-width: min(100%, 7rem);
  }

  &--card &__actions:has(&__info) &__slot-picker {
    flex-basis: 100%;
  }

  &--card &__stats {
    color: var(--color-text-primary);
    font-size: var(--font-size-sm);
  }

  &__name {
    color: var(--rarity-color);
    font-family: var(--font-family-display);
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-regular);
    line-height: 1.05;
    overflow-wrap: anywhere;
  }

  &__meta {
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
    overflow-wrap: anywhere;

    &--bubble {
      position: absolute;
      z-index: 1;
      inset-block-end: calc(100% + var(--space-2));
      inset-inline-end: 0;
      inline-size: max-content;
      max-inline-size: min(18rem, 85cqi);
      margin: 0;
      padding: var(--space-2) var(--space-3);
      background: var(--color-surface-sunken);
      box-shadow: var(--frame-strong), var(--shadow-md);
      color: var(--color-text-primary);

      &::after {
        position: absolute;
        inset-block-start: 100%;
        inset-inline-end: 0.875rem;
        inline-size: 0.5rem;
        block-size: 0.375rem;
        background: var(--color-border-strong);
        clip-path: polygon(0 0, 100% 0, 50% 100%);
        content: "";
      }
    }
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

  &__reservation {
    grid-column: 1 / -1;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    align-items: end;
    gap: var(--space-2);
  }

  &__slot-picker {
    min-width: min(100%, 9rem);
  }
}

.inventory-item-references {
  display: grid;
  min-inline-size: 0;
  gap: var(--space-2);
}

.inventory-item-reference {
  --rarity-color: var(--color-rarity-common);

  display: grid;
  gap: var(--space-2);
  min-inline-size: 0;
  padding: var(--space-2);
  background: var(--color-surface-sunken);
  box-shadow: var(--frame-subtle);

  &__heading,
  &__empty {
    color: var(--color-text-muted);
    font-size: var(--font-size-sm);
  }

  &__heading {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    column-gap: var(--space-2);
  }

  &__heading h3 {
    font-size: var(--font-size-lg);
  }

  &__item {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: var(--space-2);
  }

  &__item .inventory-item__name {
    font-size: 1.125rem;
  }

  &__item > .equipment-properties {
    grid-column: 1 / -1;
  }

  &__changes {
    border-block-start: var(--pixel) solid var(--color-border-subtle);
    padding-block-start: var(--space-2);
    font-size: var(--font-size-sm);
    line-height: 1.35;

    h4 {
      margin-block-end: var(--space-1);
      font-weight: var(--font-weight-medium);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      column-gap: var(--space-2);
      color: var(--color-text-muted);
    }

    li span:last-child {
      margin-inline-start: auto;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  }
}

@container (width < 22rem) {
  .inventory-item--card {
    .inventory-item__name {
      font-size: var(--font-size-md);
    }

    .inventory-item__actions :deep(.ui-button) {
      padding-inline: var(--space-1);
    }
  }
}
</style>
